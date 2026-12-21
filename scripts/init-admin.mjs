#!/usr/bin/env node
/**
 * Bootstrap or reset the Administrator account in Supabase PostgreSQL.
 *
 * Reads credentials strictly from environment variables (never hardcoded!):
 *   - NEXT_PUBLIC_SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 *   - ADMIN_USER_ID      (e.g. admin_researcher)
 *   - ADMIN_FULL_NAME    (e.g. Principal Investigator)
 *   - ADMIN_PASSWORD     (minimum 12 characters recommended)
 *
 * Usage:
 *   node scripts/init-admin.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const appDir = path.resolve(import.meta.dirname, "..");

function loadEnvLocal() {
  const envPath = path.join(appDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt:16384:8:1:${salt}:${derived}`;
}

async function main() {
  loadEnvLocal();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminUserId = (process.env.ADMIN_USER_ID || "").trim().toLowerCase();
  const adminFullName = (process.env.ADMIN_FULL_NAME || "Principal Investigator").trim();
  const adminPassword = process.env.ADMIN_PASSWORD || "";

  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }
  if (!/^[a-z0-9_.-]{3,60}$/.test(adminUserId)) {
    throw new Error("ADMIN_USER_ID must be 3-60 characters (lowercase letters, numbers, _, ., -).");
  }
  if (adminPassword.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters long.");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const passwordHash = hashPassword(adminPassword);

  const { data, error } = await supabase
    .from("users")
    .upsert(
      {
        role: "admin",
        user_id: adminUserId,
        full_name: adminFullName,
        password_hash: passwordHash,
        is_active: true,
        must_change_password: false,
      },
      { onConflict: "user_id" }
    )
    .select("id, user_id, full_name, role")
    .single();

  if (error) {
    throw new Error(`Failed to create/update admin account: ${error.message}`);
  }

  await supabase.from("admin_audit_logs").insert({
    actor_user_pk: data.id,
    actor_user_id: data.user_id,
    action: "admin_bootstrap",
    target_type: "user",
    target_id: data.id,
    metadata: { note: "Initialized via scripts/init-admin.mjs" },
  });

  console.log(`SUCCESS: Admin account ready -> user_id='${data.user_id}', name='${data.full_name}'.`);
  console.log("IMPORTANT: Remove ADMIN_PASSWORD from your production runtime env vars after bootstrapping.");
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
