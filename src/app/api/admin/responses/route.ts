import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { requireApiAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { bulkDeleteResponsesSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const evaluatorId = (searchParams.get("evaluator_id") || "").trim();
    const itemId = (searchParams.get("item_id") || "").trim();
    const status = searchParams.get("status") || "active"; // active | deleted | all

    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("evaluation_responses")
      .select(
        "id, evaluator_id, item_id, a_vg_style_0_3, b_vg_style_0_3, c_vg_style_0_3, d_vg_style_0_3, a_subject_0_3, b_subject_0_3, c_subject_0_3, d_subject_0_3, a_artifacts_0_3, b_artifacts_0_3, c_artifacts_0_3, d_artifacts_0_3, most_vg_panel, notes, is_complete, deleted_at, updated_at, evaluator_profiles!inner(id, rater_id, users!evaluator_profiles_user_pk_fkey!inner(full_name, user_id))"
      )
      .order("updated_at", { ascending: false })
      .limit(500);

    if (evaluatorId) query = query.eq("evaluator_id", evaluatorId);
    if (itemId) query = query.eq("item_id", itemId);
    if (status === "active") query = query.is("deleted_at", null);
    else if (status === "deleted") query = query.not("deleted_at", "is", null);

    const [respRes, evalRes, itemsRes] = await Promise.all([
      query,
      supabase
        .from("evaluator_profiles")
        .select("id, rater_id, users!evaluator_profiles_user_pk_fkey!inner(full_name, user_id)")
        .order("created_at", { ascending: false }),
      supabase.from("evaluation_items").select("sort_order, item_id").order("sort_order", { ascending: true }),
    ]);

    if (respRes.error) throw new Error(respRes.error.message);

    const responses = (respRes.data || []).map((row) => {
      const prof = (Array.isArray(row.evaluator_profiles) ? row.evaluator_profiles[0] : row.evaluator_profiles) as {
        id: string;
        rater_id: string;
        users: { full_name: string; user_id: string } | Array<{ full_name: string; user_id: string }>;
      };
      const usr = Array.isArray(prof.users) ? prof.users[0] : prof.users;
      return {
        ...row,
        evaluator_name: usr?.full_name || "",
        evaluator_user_id: usr?.user_id || prof?.rater_id || "",
        evaluator_profiles: undefined,
      };
    });

    const evaluators = (evalRes.data || []).map((p) => {
      const usr = (Array.isArray(p.users) ? p.users[0] : p.users) as { full_name: string; user_id: string };
      return { profile_id: p.id, full_name: usr.full_name, user_id: usr.user_id };
    });

    return NextResponse.json({
      responses,
      evaluators,
      items: itemsRes.data || [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load responses." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = bulkDeleteResponsesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk response request." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { evaluator_id, action } = parsed.data;

  if (action === "delete_all") {
    const nowIso = new Date().toISOString();
    const [{ count }, { error }] = await Promise.all([
      supabase
        .from("evaluation_responses")
        .select("id", { count: "exact", head: true })
        .eq("evaluator_id", evaluator_id)
        .is("deleted_at", null),
      supabase
        .from("evaluation_responses")
        .update({ deleted_at: nowIso, deleted_by: auth.session.userPk })
        .eq("evaluator_id", evaluator_id)
        .is("deleted_at", null),
    ]);

    if (error) {
      return NextResponse.json({ error: `Failed to delete responses: ${error.message}` }, { status: 500 });
    }

    // Reopen evaluation if it was locked
    await supabase
      .from("evaluator_profiles")
      .update({ is_submitted: false, reopened_at: nowIso })
      .eq("id", evaluator_id);

    await writeAuditLog({
      actorUserPk: auth.session.userPk,
      actorUserId: auth.session.userId,
      action: "bulk_delete_evaluator_responses",
      targetType: "evaluator",
      targetId: evaluator_id,
      metadata: { count: count ?? 0 },
    });

    return NextResponse.json({ ok: true, affected: count ?? 0 });
  }

  if (action === "restore_all") {
    // Only restore items where there isn't already an active replacement row
    const [{ data: activeRows }, { data: deletedRows }] = await Promise.all([
      supabase
        .from("evaluation_responses")
        .select("item_id")
        .eq("evaluator_id", evaluator_id)
        .is("deleted_at", null),
      supabase
        .from("evaluation_responses")
        .select("id, item_id, deleted_at")
        .eq("evaluator_id", evaluator_id)
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false }),
    ]);

    const takenItems = new Set((activeRows || []).map((r) => r.item_id));
    const idsToRestore: string[] = [];
    for (const row of deletedRows || []) {
      if (!takenItems.has(row.item_id)) {
        takenItems.add(row.item_id);
        idsToRestore.push(row.id);
      }
    }

    if (idsToRestore.length > 0) {
      const { error } = await supabase
        .from("evaluation_responses")
        .update({ deleted_at: null, deleted_by: null })
        .in("id", idsToRestore);
      if (error) {
        return NextResponse.json({ error: `Failed to restore responses: ${error.message}` }, { status: 500 });
      }
    }

    await writeAuditLog({
      actorUserPk: auth.session.userPk,
      actorUserId: auth.session.userId,
      action: "bulk_restore_evaluator_responses",
      targetType: "evaluator",
      targetId: evaluator_id,
      metadata: { count: idsToRestore.length },
    });

    return NextResponse.json({ ok: true, affected: idsToRestore.length });
  }

  return NextResponse.json({ error: "Unsupported bulk action." }, { status: 400 });
}
