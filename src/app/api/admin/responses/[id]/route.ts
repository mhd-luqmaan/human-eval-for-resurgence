import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { requireApiAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { deleteResponseSchema } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid response ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = deleteResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: row } = await supabase
    .from("evaluation_responses")
    .select("id, evaluator_id, item_id, deleted_at")
    .eq("id", id)
    .maybeSingle();

  if (!row) {
    return NextResponse.json({ error: "Response not found." }, { status: 404 });
  }

  if (parsed.data.action === "delete") {
    const { error } = await supabase
      .from("evaluation_responses")
      .update({ deleted_at: new Date().toISOString(), deleted_by: auth.session.userPk })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: `Failed to delete response: ${error.message}` }, { status: 500 });
    }

    await writeAuditLog({
      actorUserPk: auth.session.userPk,
      actorUserId: auth.session.userId,
      action: "delete_response",
      targetType: "response",
      targetId: id,
      metadata: { evaluator_id: row.evaluator_id, item_id: row.item_id },
    });

    return NextResponse.json({ ok: true, action: "delete" });
  }

  // Restore: ensure no active conflict on (evaluator_id, item_id)
  const { data: conflict } = await supabase
    .from("evaluation_responses")
    .select("id")
    .eq("evaluator_id", row.evaluator_id)
    .eq("item_id", row.item_id)
    .is("deleted_at", null)
    .maybeSingle();

  if (conflict && conflict.id !== id) {
    return NextResponse.json(
      { error: "Cannot restore: an active response already exists for this evaluator and quartet." },
      { status: 409 }
    );
  }

  const { error } = await supabase
    .from("evaluation_responses")
    .update({ deleted_at: null, deleted_by: null })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: `Failed to restore response: ${error.message}` }, { status: 500 });
  }

  await writeAuditLog({
    actorUserPk: auth.session.userPk,
    actorUserId: auth.session.userId,
    action: "restore_response",
    targetType: "response",
    targetId: id,
    metadata: { evaluator_id: row.evaluator_id, item_id: row.item_id },
  });

  return NextResponse.json({ ok: true, action: "restore" });
}
