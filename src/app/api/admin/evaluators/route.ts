import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { requireApiAdmin } from "@/lib/auth";
import { getAdminEvaluatorSummaries } from "@/lib/data-access";
import { generateTemporaryPassword, generateUniqueUserId, hashPassword } from "@/lib/security";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createEvaluatorSchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("q") || "").trim().toLowerCase();
    const evaluators = await getAdminEvaluatorSummaries();

    const filtered = query
      ? evaluators.filter(
          (e) =>
            e.full_name.toLowerCase().includes(query) ||
            e.user_id.toLowerCase().includes(query) ||
            e.rater_id.toLowerCase().includes(query)
        )
      : evaluators;

    return NextResponse.json({ evaluators: filtered });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list evaluators." },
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

  const parsed = createEvaluatorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid evaluator details." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: existingUsers } = await supabase.from("users").select("user_id");
  const existingSet = new Set((existingUsers || []).map((u) => String(u.user_id).toLowerCase()));

  const userId = generateUniqueUserId(parsed.data.full_name, existingSet);
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = hashPassword(temporaryPassword);

  const { data: newUser, error: userErr } = await supabase
    .from("users")
    .insert({
      role: "evaluator",
      user_id: userId,
      full_name: parsed.data.full_name,
      password_hash: passwordHash,
      is_active: true,
      must_change_password: false,
    })
    .select("id, user_id, full_name, is_active, created_at")
    .single();

  if (userErr || !newUser) {
    return NextResponse.json(
      { error: `Failed to create evaluator user: ${userErr?.message || "Unknown error"}` },
      { status: 500 }
    );
  }

  const { data: profile, error: profErr } = await supabase
    .from("evaluator_profiles")
    .insert({
      user_pk: newUser.id,
      rater_id: userId,
      admin_notes: parsed.data.admin_notes || "",
      created_by: auth.session.userPk,
    })
    .select("id, rater_id")
    .single();

  if (profErr || !profile) {
    // Roll back user creation to avoid orphan user row
    await supabase.from("users").delete().eq("id", newUser.id);
    return NextResponse.json(
      { error: `Failed to create evaluator profile: ${profErr?.message || "Unknown error"}` },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorUserPk: auth.session.userPk,
    actorUserId: auth.session.userId,
    action: "create_evaluator",
    targetType: "evaluator",
    targetId: profile.id,
    metadata: { full_name: newUser.full_name, user_id: newUser.user_id },
  });

  // Return temporary password ONCE upon creation so admin can copy & share it securely
  return NextResponse.json(
    {
      ok: true,
      credentials: {
        profile_id: profile.id,
        full_name: newUser.full_name,
        user_id: newUser.user_id,
        temporary_password: temporaryPassword,
      },
    },
    { status: 201 }
  );
}
