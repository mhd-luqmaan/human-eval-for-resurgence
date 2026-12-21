import "server-only";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "./constants";
import { generateSessionToken, hashSessionToken } from "./security";
import { getSupabaseAdmin } from "./supabase-admin";
import type { SessionUser, UserRole } from "./types";

function getSessionTtlMs(): number {
  const hours = Number(process.env.SESSION_TTL_HOURS || "24");
  const safeHours = Number.isFinite(hours) && hours >= 1 && hours <= 168 ? hours : 24;
  return safeHours * 60 * 60 * 1000;
}

export function shouldUseSecureCookies(): boolean {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return process.env.NODE_ENV === "production";
}

export async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return hdrs.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

export async function createSession(params: {
  userPk: string;
  role: UserRole;
  ipAddress: string;
  userAgent: string;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const supabase = getSupabaseAdmin();
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + getSessionTtlMs());

  const { error } = await supabase.from("evaluation_sessions").insert({
    user_pk: params.userPk,
    token_hash: tokenHash,
    role: params.role,
    ip_address: params.ipAddress.slice(0, 64),
    user_agent: params.userAgent.slice(0, 255),
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to create session: ${error.message}`);
  }

  return { rawToken, expiresAt };
}

export function attachSessionCookie(res: NextResponse, rawToken: string, expiresAt: Date): void {
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookies(),
    path: "/",
    maxAge: 0,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return;
    const supabase = getSupabaseAdmin();
    await supabase
      .from("evaluation_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("token_hash", hashSessionToken(rawToken));
  } catch {
    // Ignore revoke errors during logout
  }
}

export async function revokeAllUserSessions(userPk: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase
    .from("evaluation_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_pk", userPk)
    .is("revoked_at", null);
}

/**
 * Resolve the currently authenticated user from the HttpOnly session cookie.
 * Returns null if unauthenticated, expired, revoked, or account deactivated.
 */
export async function getCurrentSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken || rawToken.length < 20) return null;

    const supabase = getSupabaseAdmin();
    const tokenHash = hashSessionToken(rawToken);
    const nowIso = new Date().toISOString();

    const { data: sessionRow, error: sessErr } = await supabase
      .from("evaluation_sessions")
      .select("id, user_pk, role, expires_at, revoked_at, last_seen_at")
      .eq("token_hash", tokenHash)
      .is("revoked_at", null)
      .gt("expires_at", nowIso)
      .maybeSingle();

    if (sessErr || !sessionRow) return null;

    const { data: userRow, error: userErr } = await supabase
      .from("users")
      .select("id, user_id, full_name, role, is_active")
      .eq("id", sessionRow.user_pk)
      .maybeSingle();

    if (userErr || !userRow || !userRow.is_active) return null;

    let evaluatorProfileId: string | null = null;
    let raterId: string | null = null;
    let isSubmitted = false;
    let submittedAt: string | null = null;

    if (userRow.role === "evaluator") {
      const { data: profile } = await supabase
        .from("evaluator_profiles")
        .select("id, rater_id, is_submitted, submitted_at")
        .eq("user_pk", userRow.id)
        .maybeSingle();
      if (!profile) return null;
      evaluatorProfileId = profile.id;
      raterId = profile.rater_id;
      isSubmitted = Boolean(profile.is_submitted);
      submittedAt = profile.submitted_at;
    }

    // Best-effort throttle of last_seen_at update (every 2 minutes)
    const lastSeenMs = new Date(sessionRow.last_seen_at).getTime();
    if (Date.now() - lastSeenMs > 2 * 60 * 1000) {
      supabase
        .from("evaluation_sessions")
        .update({ last_seen_at: nowIso })
        .eq("id", sessionRow.id)
        .then(() => undefined);
    }

    return {
      userPk: userRow.id,
      userId: userRow.user_id,
      fullName: userRow.full_name,
      role: userRow.role as UserRole,
      isActive: Boolean(userRow.is_active),
      evaluatorProfileId,
      raterId,
      isSubmitted,
      submittedAt,
    };
  } catch {
    return null;
  }
}

export async function requireApiAuth(): Promise<
  { session: SessionUser; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  return { session, errorResponse: null };
}

export async function requireApiEvaluator(): Promise<
  { session: SessionUser; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  const result = await requireApiAuth();
  if (result.errorResponse) return result;
  if (result.session.role !== "evaluator" || !result.session.evaluatorProfileId) {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Evaluator access required." }, { status: 403 }),
    };
  }
  return result;
}

export async function requireApiAdmin(): Promise<
  { session: SessionUser; errorResponse: null } | { session: null; errorResponse: NextResponse }
> {
  const result = await requireApiAuth();
  if (result.errorResponse) return result;
  if (result.session.role !== "admin") {
    return {
      session: null,
      errorResponse: NextResponse.json({ error: "Administrator access required." }, { status: 403 }),
    };
  }
  return result;
}
