import { NextResponse } from "next/server";
import { attachSessionCookie, createSession, getClientIp } from "@/lib/auth";
import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/rate-limit";
import { verifyPassword } from "@/lib/security";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-admin";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database service is not configured yet. Please complete Supabase setup." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid User ID and password." }, { status: 400 });
  }

  const userId = parsed.data.user_id.trim().toLowerCase();
  const password = parsed.data.password;
  const ip = await getClientIp();
  const userAgent = req.headers.get("user-agent") || "";

  const rate = await checkLoginRateLimit(ip, userId, "evaluator");
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many failed login attempts. Please wait 15 minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: user, error } = await supabase
    .from("users")
    .select("id, user_id, full_name, role, password_hash, is_active")
    .eq("user_id", userId)
    .maybeSingle();

  // Always run uniform error response to avoid user enumeration
  if (error || !user || user.role !== "evaluator" || !verifyPassword(password, user.password_hash)) {
    await recordLoginAttempt(ip, userId, "evaluator", false);
    return NextResponse.json({ error: "Invalid User ID or password." }, { status: 401 });
  }

  if (!user.is_active) {
    await recordLoginAttempt(ip, userId, "evaluator", false);
    return NextResponse.json(
      { error: "This evaluator account is currently deactivated. Please contact the administrator." },
      { status: 403 }
    );
  }

  const nowIso = new Date().toISOString();
  await recordLoginAttempt(ip, userId, "evaluator", true);

  const [{ rawToken, expiresAt }] = await Promise.all([
    createSession({ userPk: user.id, role: "evaluator", ipAddress: ip, userAgent }),
    supabase.from("users").update({ last_login_at: nowIso }).eq("id", user.id),
    supabase.from("evaluator_profiles").update({ last_activity_at: nowIso }).eq("user_pk", user.id),
  ]);

  const res = NextResponse.json({
    ok: true,
    user: {
      user_id: user.user_id,
      full_name: user.full_name,
      role: user.role,
    },
  });
  attachSessionCookie(res, rawToken, expiresAt);
  return res;
}
