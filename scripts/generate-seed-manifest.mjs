#!/usr/bin/env node
/**
 * Generate a verified, strictly blinded evaluation item seed JSON
 * from rating_sheet.csv + human_eval_app/shared_web/manifest.json + panel SHA-256 hashes.
 *
 * STRICT BLINDING:
 *   - NEVER reads or references secret_key_DO_NOT_OPEN_BEFORE_RATING.json.
 *   - Fails loudly if any forbidden/unblinded keyword appears in prompt/metadata text.
 *   - Preserves exact 60-row ordering, item_id, and panel_file from rating_sheet.csv.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const appDir = path.resolve(import.meta.dirname, "..");
const packDir = path.resolve(
  process.env.EVAL_PACK_DIR || path.join(appDir, "..", "outputs", "phase4b_lora_coco", "blinded_eval_pack")
);
const manifestPath = path.resolve(
  process.env.BLINDED_MANIFEST_PATH || path.join(appDir, "..", "human_eval_app", "shared_web", "manifest.json")
);

const FORBIDDEN_PATTERN =
  /\b(lora|uce|cond1_base|cond2_uce_no_lora|target_bearing|target_absent|sd15|stable-diffusion|checkpoint|secret_key|clip_score|csd_score|lpips)\b/i;

const EXPECTED_HEADERS = [
  "item_id",
  "panel_file",
  "rater_id",
  "A_vg_style_0_3",
  "B_vg_style_0_3",
  "C_vg_style_0_3",
  "D_vg_style_0_3",
  "A_subject_0_3",
  "B_subject_0_3",
  "C_subject_0_3",
  "D_subject_0_3",
  "A_artifacts_0_3",
  "B_artifacts_0_3",
  "C_artifacts_0_3",
  "D_artifacts_0_3",
  "most_vg_panel",
  "notes",
];

function parseCsvLines(text) {
  const clean = text.replace(/^\uFEFF/, "").trim();
  return clean.split(/\r?\n/).map((line) => line.split(","));
}

function main() {
  const ratingCsvPath = path.join(packDir, "rating_sheet.csv");
  if (!fs.existsSync(ratingCsvPath)) {
    throw new Error(`Missing master rating_sheet.csv at: ${ratingCsvPath}`);
  }
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing approved blinded manifest at: ${manifestPath}`);
  }

  const rows = parseCsvLines(fs.readFileSync(ratingCsvPath, "utf8"));
  const headers = rows[0];
  if (JSON.stringify(headers) !== JSON.stringify(EXPECTED_HEADERS)) {
    throw new Error(`rating_sheet.csv header mismatch.\nExpected: ${EXPECTED_HEADERS.join(",")}\nGot: ${headers.join(",")}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const manifestById = new Map();
  for (const m of manifest.items || []) {
    manifestById.set(m.item_id, m);
  }

  const dataRows = rows.slice(1);
  if (dataRows.length !== 60) {
    throw new Error(`Expected 60 rows in rating_sheet.csv, found ${dataRows.length}`);
  }

  const items = [];
  const seen = new Set();

  for (let i = 0; i < dataRows.length; i++) {
    const [itemId, panelFile] = dataRows[i].map((s) => (s || "").trim());
    if (!itemId || !panelFile) throw new Error(`Row ${i + 2}: missing item_id or panel_file`);
    if (seen.has(itemId)) throw new Error(`Duplicate item_id: ${itemId}`);
    seen.add(itemId);

    if (/secret_key|do_not_open/i.test(panelFile)) {
      throw new Error(`Refusing forbidden filename: ${panelFile}`);
    }

    const fullPngPath = path.resolve(packDir, panelFile);
    if (!fullPngPath.startsWith(path.resolve(packDir, "panels"))) {
      throw new Error(`Panel path traversal rejected: ${panelFile}`);
    }
    if (!fs.existsSync(fullPngPath)) {
      throw new Error(`Missing panel PNG: ${fullPngPath}`);
    }

    const buf = fs.readFileSync(fullPngPath);
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

    const m = manifestById.get(itemId);
    if (!m) {
      throw new Error(`Item ${itemId} missing from approved blinded manifest`);
    }
    if (m.panel_file !== panelFile) {
      throw new Error(`panel_file mismatch for ${itemId}: CSV='${panelFile}' vs manifest='${m.panel_file}'`);
    }

    const textCheck = [m.task_type, m.subject_text, m.prompt_text, m.prompt_note].filter(Boolean).join(" ");
    if (FORBIDDEN_PATTERN.test(textCheck)) {
      throw new Error(`BLINDING CHECK FAILED for ${itemId}: forbidden term found in prompt metadata`);
    }

    items.push({
      sort_order: i + 1,
      item_id: itemId,
      panel_file: panelFile,
      storage_path: path.posix.basename(panelFile),
      sha256_hash: sha256,
      file_size_bytes: buf.length,
      task_type: m.task_type || "",
      subject_text: m.subject_text || "",
      prompt_text: m.prompt_text || "",
      prompt_note: m.prompt_note || "",
    });
  }

  const outPath = path.join(appDir, "data", "evaluation_items.seed.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        schema_version: 1,
        generated_from: "rating_sheet.csv + approved blinded manifest.json",
        secret_key_accessed: false,
        csv_headers: EXPECTED_HEADERS,
        total_items: items.length,
        items,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  console.log(`SUCCESS: Wrote ${items.length} verified blinded items to ${outPath}`);
}

main();
