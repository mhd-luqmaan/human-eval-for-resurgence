import "server-only";
import crypto from "node:crypto";
import { getSupabaseAdmin } from "./supabase-admin";

const WINDOW_MINUTES = 15;
const MAX_FAILED_ATTEMPTS = 8;

function buildBucketKey(ip: string, userId: string): string {
  return crypto
    .createHash("sha256")
    .update(`${ip.toLowerCase().trim()}:${userId.toLowerCase().trim()}`)
    .digest("hex");
}

export async function checkLoginRateLimit(
  ip: string,
  userId: string,
  portal: "evaluator" | "admin"
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  try {
    const supabase = getSupabaseAdmin();
    const bucketKey = buildBucketKey(ip, userId);
    const ipOnlyBucket = buildBucketKey(ip, "*");
    const sinceIso = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();

    const [{ count: pairCount }, { count: ipCount }] = await Promise.all([
      supabase
        .from("login_attempts")
        .select("id", { count: "exact", head: true })
        .eq("bucket_key", bucketKey)
        .eq("portal", portal)
        .eq("succeeded", false)
        .gte("created_at", sinceIso),
      supabase
        .from("login_attempts")
        .select("id", { count: "exact", head: true })
        .eq("bucket_key", ipOnlyBucket)
        .eq("portal", portal)
        .eq("succeeded", false)
        .gte("created_at", sinceIso),
    ]);

    if ((pairCount ?? 0) >= MAX_FAILED_ATTEMPTS || (ipCount ?? 0) >= MAX_FAILED_ATTEMPTS * 3) {
      return { allowed: false, retryAfterSeconds: WINDOW_MINUTES * 60 };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    // Fail open only if rate limit table query temporarily errors
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

export async function recordLoginAttempt(
  ip: string,
  userId: string,
  portal: "evaluator" | "admin",
  succeeded: boolean
): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from("login_attempts").insert([
      {
        bucket_key: buildBucketKey(ip, userId),
        portal,
        succeeded,
      },
      ...(succeeded
        ? []
        : [
            {
              bucket_key: buildBucketKey(ip, "*"),
              portal,
              succeeded: false,
            },
          ]),
    ]);
  } catch {
    // Non-fatal
  }
}
