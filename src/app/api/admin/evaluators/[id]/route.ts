import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { requireApiAdmin, revokeAllUserSessions } from "@/lib/auth";
import { generateTemporaryPassword, hashPassword } from "@/lib/security";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { updateEvaluatorSchema } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid evaluator ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = updateEvaluatorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid evaluator action." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: profile, error: profErr } = await supabase
    .from("evaluator_profiles")
    .select("id, user_pk, rater_id, is_submitted, users!evaluator_profiles_user_pk_fkey!inner(id, user_id, full_name, role)")
    .eq("id", id)
    .maybeSingle();

  if (profErr || !profile) {
    return NextResponse.json({ error: "Evaluator account not found." }, { status: 404 });
  }

  const u = (Array.isArray(profile.users) ? profile.users[0] : profile.users) as {
    id: string;
    user_id: string;
    full_name: string;
    role: string;
  };

  if (u.role !== "evaluator") {
    return NextResponse.json({ error: "Refusing to modify non-evaluator account here." }, { status: 403 });
  }

  const { action } = parsed.data;

  if (action === "deactivate") {
    await Promise.all([
      supabase.from("users").update({ is_active: false }).eq("id", profile.user_pk),
      revokeAllUserSessions(profile.user_pk),
      writeAuditLog({
        actorUserPk: auth.session.userPk,
        actorUserId: auth.session.userId,
        action: "deactivate_evaluator",
        targetType: "evaluator",
        targetId: profile.id,
        metadata: { user_id: u.user_id, full_name: u.full_name },
      }),
    ]);
    return NextResponse.json({ ok: true, action });
  }

  if (action === "activate") {
    await Promise.all([
      supabase.from("users").update({ is_active: true }).eq("id", profile.user_pk),
      writeAuditLog({
        actorUserPk: auth.session.userPk,
        actorUserId: auth.session.userId,
        action: "activate_evaluator",
        targetType: "evaluator",
        targetId: profile.id,
        metadata: { user_id: u.user_id, full_name: u.full_name },
      }),
    ]);
    return NextResponse.json({ ok: true, action });
  }

  if (action === "reset_password") {
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = hashPassword(temporaryPassword);
    await Promise.all([
      supabase.from("users").update({ password_hash: passwordHash }).eq("id", profile.user_pk),
      revokeAllUserSessions(profile.user_pk),
      writeAuditLog({
        actorUserPk: auth.session.userPk,
        actorUserId: auth.session.userId,
        action: "reset_evaluator_password",
        targetType: "evaluator",
        targetId: profile.id,
        metadata: { user_id: u.user_id, full_name: u.full_name },
      }),
    ]);
    return NextResponse.json({
      ok: true,
      action,
      credentials: {
        user_id: u.user_id,
        full_name: u.full_name,
        temporary_password: temporaryPassword,
      },
    });
  }

  if (action === "reopen") {
    await Promise.all([
      supabase
        .from("evaluator_profiles")
        .update({ is_submitted: false, reopened_at: new Date().toISOString() })
        .eq("id", profile.id),
      writeAuditLog({
        actorUserPk: auth.session.userPk,
        actorUserId: auth.session.userId,
        action: "reopen_evaluation",
        targetType: "evaluator",
        targetId: profile.id,
        metadata: { user_id: u.user_id, full_name: u.full_name },
      }),
    ]);
    return NextResponse.json({ ok: true, action });
  }

  if (action === "update_notes") {
    await supabase
      .from("evaluator_profiles")
      .update({ admin_notes: parsed.data.admin_notes ?? "" })
      .eq("id", profile.id);
    return NextResponse.json({ ok: true, action });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid evaluator ID." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: profile } = await supabase
    .from("evaluator_profiles")
    .select("id, user_pk, users!evaluator_profiles_user_pk_fkey!inner(user_id, full_name, role)")
    .eq("id", id)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: "Evaluator account not found." }, { status: 404 });
  }

  const u = (Array.isArray(profile.users) ? profile.users[0] : profile.users) as {
    user_id: string;
    full_name: string;
    role: string;
  };
  if (u.role !== "evaluator") {
    return NextResponse.json({ error: "Cannot delete administrator account here." }, { status: 403 });
  }

  // Deleting from users cascades to evaluator_profiles, evaluation_responses, and evaluation_sessions
  const { error } = await supabase.from("users").delete().eq("id", profile.user_pk);
  if (error) {
    return NextResponse.json({ error: `Failed to delete evaluator: ${error.message}` }, { status: 500 });
  }

  await writeAuditLog({
    actorUserPk: auth.session.userPk,
    actorUserId: auth.session.userId,
    action: "delete_evaluator",
    targetType: "evaluator",
    targetId: id,
    metadata: { user_id: u.user_id, full_name: u.full_name },
  });

  return NextResponse.json({ ok: true });
}
