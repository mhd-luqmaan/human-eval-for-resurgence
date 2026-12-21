import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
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
    return NextResponse.json({ error: "Please enter valid administrator credentials." }, { status: 400 });
  }

  const userId = parsed.data.user_id.trim().toLowerCase();
  const password = parsed.data.password;
  const ip = await getClientIp();
  const userAgent = req.headers.get("user-agent") || "";

  const rate = await checkLoginRateLimit(ip, userId, "admin");
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many failed admin login attempts. Please wait 15 minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: user, error } = await supabase
    .from("users")
    .select("id, user_id, full_name, role, password_hash, is_active")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !user || user.role !== "admin" || !user.is_active || !verifyPassword(password, user.password_hash)) {
    await recordLoginAttempt(ip, userId, "admin", false);
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  await recordLoginAttempt(ip, userId, "admin", true);

  const [{ rawToken, expiresAt }] = await Promise.all([
    createSession({ userPk: user.id, role: "admin", ipAddress: ip, userAgent }),
    supabase.from("users").update({ last_login_at: nowIso }).eq("id", user.id),
    writeAuditLog({
      actorUserPk: user.id,
      actorUserId: user.user_id,
      action: "admin_login",
      targetType: "session",
      metadata: { ip },
    }),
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
