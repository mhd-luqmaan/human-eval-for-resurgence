#!/usr/bin/env node
/**
 * Upload the 60 original blinded quartet PNGs to a PRIVATE Supabase Storage bucket
 * and verify SHA-256 integrity for every single image before uploading.
 *
 * Usage:
 *   node scripts/import-panel-images.mjs --dry-run
 *   node scripts/import-panel-images.mjs
 *
 * NEVER uploads or reads secret_key_DO_NOT_OPEN_BEFORE_RATING.json.
 * NEVER modifies original panel files.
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

async function main() {
  loadEnvLocal();
  const dryRun = process.argv.includes("--dry-run");
  const packDir = path.resolve(
    process.env.EVAL_PACK_DIR || path.join(appDir, "..", "outputs", "phase4b_lora_coco", "blinded_eval_pack")
  );
  const bucket = process.env.SUPABASE_PANELS_BUCKET || "eval-panels";
  const seedPath = path.join(appDir, "data", "evaluation_items.seed.json");

  if (!fs.existsSync(seedPath)) {
    throw new Error(`Seed file not found at ${seedPath}. Run: node scripts/generate-seed-manifest.mjs`);
  }

  const seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  const items = seed.items;
  if (!Array.isArray(items) || items.length !== 60) {
    throw new Error(`Expected 60 items, got ${items?.length}`);
  }

  let totalBytes = 0;
  const verified = [];
  for (const item of items) {
    const fullPath = path.resolve(packDir, item.panel_file);
    if (!fullPath.startsWith(path.resolve(packDir, "panels"))) {
      throw new Error(`Rejected unsafe path: ${item.panel_file}`);
    }
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing PNG file: ${fullPath}`);
    }
    const buf = fs.readFileSync(fullPath);
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    if (sha256 !== item.sha256_hash) {
      throw new Error(`SHA-256 mismatch for ${item.item_id}: expected ${item.sha256_hash}, got ${sha256}`);
    }
    totalBytes += buf.length;
    verified.push({ item, buf });
  }

  console.log(
    `Verified ${verified.length}/60 PNGs via SHA-256 (${(totalBytes / (1024 * 1024)).toFixed(2)} MB total).`
  );

  if (dryRun) {
    console.log(`DRY RUN: Would upload 60 PNGs to private Supabase Storage bucket '${bucket}'.`);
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

  // Ensure bucket exists and is private
  const { data: bucketInfo, error: bucketErr } = await supabase.storage.getBucket(bucket);
  if (bucketErr || !bucketInfo) {
    const { error: createErr } = await supabase.storage.createBucket(bucket, {
      public: false,
      allowedMimeTypes: ["image/png"],
      fileSizeLimit: 10 * 1024 * 1024,
    });
    if (createErr) throw new Error(`Failed to create bucket '${bucket}': ${createErr.message}`);
  } else if (bucketInfo.public) {
    throw new Error(`Bucket '${bucket}' is PUBLIC! Set it to PRIVATE before uploading research panels.`);
  }

  let uploaded = 0;
  for (const { item, buf } of verified) {
    const { error } = await supabase.storage.from(bucket).upload(item.storage_path, buf, {
      contentType: "image/png",
      upsert: true,
      cacheControl: "3600",
    });
    if (error) {
      throw new Error(`Upload failed for ${item.storage_path}: ${error.message}`);
    }
    uploaded++;
    if (uploaded % 10 === 0 || uploaded === verified.length) {
      console.log(`Uploaded ${uploaded}/${verified.length} panels...`);
    }
  }

  console.log(`SUCCESS: Uploaded and integrity-verified all ${uploaded} panels in private bucket '${bucket}'.`);
}

main().catch((err) => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
