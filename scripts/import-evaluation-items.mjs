#!/usr/bin/env node
/**
 * Import the 60 blinded evaluation items into Supabase PostgreSQL `evaluation_items`.
 *
 * Usage:
 *   node scripts/import-evaluation-items.mjs --dry-run
 *   node scripts/import-evaluation-items.mjs
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment (or .env.local).
 * NEVER reads or references secret_key_DO_NOT_OPEN_BEFORE_RATING.json.
 */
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

async function main() {
  loadEnvLocal();
  const dryRun = process.argv.includes("--dry-run");
  const seedPath = path.join(appDir, "data", "evaluation_items.seed.json");
  if (!fs.existsSync(seedPath)) {
    throw new Error(`Seed file not found at ${seedPath}. Run: node scripts/generate-seed-manifest.mjs`);
  }

  const seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  if (!Array.isArray(seed.items) || seed.items.length !== 60) {
    throw new Error(`Expected exactly 60 items in seed JSON, got ${seed.items?.length}`);
  }

  // Re-verify uniqueness and ordering before importing
  const seenIds = new Set();
  const seenOrders = new Set();
  for (const item of seed.items) {
    if (seenIds.has(item.item_id)) throw new Error(`Duplicate item_id: ${item.item_id}`);
    if (seenOrders.has(item.sort_order)) throw new Error(`Duplicate sort_order: ${item.sort_order}`);
    if (!/^[a-f0-9]{64}$/i.test(item.sha256_hash)) throw new Error(`Invalid sha256_hash for ${item.item_id}`);
    seenIds.add(item.item_id);
    seenOrders.add(item.sort_order);
  }

  console.log(`Validated ${seed.items.length} evaluation items (orders 1..60, unique IDs & SHA-256 hashes).`);
  if (dryRun) {
    console.log("DRY RUN: No database writes performed.");
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.");
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const payload = seed.items.map((item) => ({
    sort_order: item.sort_order,
    item_id: item.item_id,
    panel_file: item.panel_file,
    storage_path: item.storage_path,
    sha256_hash: item.sha256_hash,
    file_size_bytes: item.file_size_bytes,
    task_type: item.task_type,
    subject_text: item.subject_text,
    prompt_text: item.prompt_text,
    prompt_note: item.prompt_note,
  }));

  const { data, error } = await supabase
    .from("evaluation_items")
    .upsert(payload, { onConflict: "item_id" })
    .select("item_id");

  if (error) throw new Error(`Supabase upsert failed: ${error.message}`);
  console.log(`SUCCESS: Upserted ${data?.length ?? payload.length} evaluation_items into Supabase.`);
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
