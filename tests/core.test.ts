import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { CSV_HEADERS, TOTAL_QUARTETS } from "../src/lib/constants";
import {
  buildEvaluatorExportRows,
  buildExcelWorkbookBuffer,
  buildPerEvaluatorCsvZip,
  sanitizeSpreadsheetCell,
  serializeRowsToCsv,
} from "../src/lib/export-utils";
import {
  generateSessionToken,
  generateTemporaryPassword,
  generateUniqueUserId,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "../src/lib/security";
import type { AdminEvaluatorSummary, EvaluationItemDTO, EvaluationResponseDTO } from "../src/lib/types";
import { isResponseComplete, isResponseTouched, saveResponseSchema } from "../src/lib/validation";

const appDir = path.resolve(import.meta.dirname, "..");

describe("Security & Authentication Primitives", () => {
  it("hashes and verifies passwords in constant time", () => {
    const pw = "Str0ng-T3mp-P@ss!";
    const hash = hashPassword(pw);
    assert.ok(hash.startsWith("scrypt:16384:8:1:"));
    assert.equal(verifyPassword(pw, hash), true);
    assert.equal(verifyPassword("wrong-password", hash), false);
    assert.equal(verifyPassword("", hash), false);
  });

  it("generates unique user IDs from evaluator names", () => {
    const existing = new Set<string>();
    const ids = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const id = generateUniqueUserId("Rahul Kumar", existing);
      assert.match(id, /^rahul_kumar_\d{4}$/);
      assert.equal(ids.has(id), false);
      existing.add(id);
      ids.add(id);
    }
    assert.match(generateUniqueUserId("José María"), /^jose_maria_\d{4}$/);
  });

  it("generates strong, readable temporary passwords", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const pw = generateTemporaryPassword();
      assert.match(pw, /^[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}-[A-HJ-NP-Za-km-z2-9]{4}$/);
      assert.equal(seen.has(pw), false);
      seen.add(pw);
    }
  });

  it("generates unique session tokens and deterministic hashes", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    assert.notEqual(t1, t2);
    assert.ok(t1.length >= 40);
    assert.equal(hashSessionToken(t1).length, 64);
    assert.equal(hashSessionToken(t1), hashSessionToken(t1));
    assert.notEqual(hashSessionToken(t1), hashSessionToken(t2));
  });
});

describe("Rating Validation & Missing-Rating Guards", () => {
  const validComplete: EvaluationResponseDTO = {
    item_id: "item_81a0ba05",
    a_vg_style_0_3: 2,
    b_vg_style_0_3: 0,
    c_vg_style_0_3: 3,
    d_vg_style_0_3: 1,
    a_subject_0_3: 3,
    b_subject_0_3: 0,
    c_subject_0_3: 3,
    d_subject_0_3: 2,
    a_artifacts_0_3: 0,
    b_artifacts_0_3: 3,
    c_artifacts_0_3: 1,
    d_artifacts_0_3: 0,
    most_vg_panel: "C",
    notes: "black frame (Panel B)",
  };

  it("accepts valid complete ratings and rejects out-of-range scores", () => {
    assert.equal(saveResponseSchema.safeParse(validComplete).success, true);
    assert.equal(isResponseComplete(validComplete), true);
    assert.equal(isResponseTouched(validComplete), true);

    assert.equal(
      saveResponseSchema.safeParse({ ...validComplete, a_vg_style_0_3: 4 }).success,
      false
    );
    assert.equal(
      saveResponseSchema.safeParse({ ...validComplete, a_artifacts_0_3: -1 }).success,
      false
    );
    assert.equal(
      saveResponseSchema.safeParse({ ...validComplete, most_vg_panel: "Z" }).success,
      false
    );
  });

  it("detects incomplete ratings accurately", () => {
    const partial = { ...validComplete, most_vg_panel: null };
    assert.equal(isResponseComplete(partial), false);
    assert.equal(isResponseTouched(partial), true);

    const missingOneScore = { ...validComplete, d_subject_0_3: null };
    assert.equal(isResponseComplete(missingOneScore), false);
  });
});

describe("CSV / Excel / ZIP Exports & Formula Injection Protection", () => {
  const seed = JSON.parse(
    fs.readFileSync(path.join(appDir, "data", "evaluation_items.seed.json"), "utf8")
  ) as { csv_headers: string[]; items: EvaluationItemDTO[] };

  it("matches exact 17-column rating_sheet.csv schema and 60-item order", () => {
    assert.deepEqual([...CSV_HEADERS], seed.csv_headers);
    assert.equal(seed.items.length, TOTAL_QUARTETS);

    // Compare directly against original read-only master rating_sheet.csv if present
    const masterCsvPath = path.resolve(
      appDir,
      "..",
      "outputs",
      "phase4b_lora_coco",
      "blinded_eval_pack",
      "rating_sheet.csv"
    );
    if (fs.existsSync(masterCsvPath)) {
      const lines = fs
        .readFileSync(masterCsvPath, "utf8")
        .replace(/^\uFEFF/, "")
        .trim()
        .split(/\r?\n/);
      assert.deepEqual(lines[0].split(","), [...CSV_HEADERS]);
      assert.equal(lines.length - 1, 60);
      for (let i = 0; i < 60; i++) {
        const [itemId, panelFile] = lines[i + 1].split(",");
        assert.equal(seed.items[i].item_id, itemId);
        assert.equal(seed.items[i].panel_file, panelFile);
      }
    }
  });

  it("prevents spreadsheet formula injection in user-entered text", () => {
    assert.equal(sanitizeSpreadsheetCell("=SUM(A1:A5)"), "'=SUM(A1:A5)");
    assert.equal(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
    assert.equal(sanitizeSpreadsheetCell("-1+2"), "'-1+2");
    assert.equal(sanitizeSpreadsheetCell("@SUM(1,2)"), "'@SUM(1,2)");
    assert.equal(sanitizeSpreadsheetCell("normal note"), "normal note");
  });

  it("exports valid CSV, multi-sheet XLSX, and per-evaluator ZIP", async () => {
    const respMap = new Map<string, EvaluationResponseDTO>();
    for (const item of seed.items) {
      respMap.set(item.item_id, {
        item_id: item.item_id,
        a_vg_style_0_3: 1,
        b_vg_style_0_3: 2,
        c_vg_style_0_3: 0,
        d_vg_style_0_3: 3,
        a_subject_0_3: 3,
        b_subject_0_3: 2,
        c_subject_0_3: 3,
        d_subject_0_3: 3,
        a_artifacts_0_3: 0,
        b_artifacts_0_3: 1,
        c_artifacts_0_3: 0,
        d_artifacts_0_3: 0,
        most_vg_panel: "D",
        notes: item.sort_order === 1 ? "=MALICIOUS_TEST" : "",
      });
    }

    const rows = buildEvaluatorExportRows(seed.items, "synthetic_test_1", respMap);
    assert.equal(rows.length, 60);

    const csv = serializeRowsToCsv(rows);
    const csvLines = csv.trim().split("\n");
    assert.equal(csvLines.length, 61);
    assert.equal(csvLines[0], CSV_HEADERS.join(","));
    assert.ok(csvLines[1].endsWith("'=MALICIOUS_TEST"), "Formula injection must be escaped in CSV");

    const evaluators: AdminEvaluatorSummary[] = [
      {
        profile_id: "00000000-0000-0000-0000-000000000001",
        user_pk: "00000000-0000-0000-0000-000000000002",
        full_name: "Synthetic Tester",
        user_id: "synthetic_test_1",
        rater_id: "synthetic_test_1",
        is_active: true,
        is_submitted: true,
        submitted_at: new Date().toISOString(),
        reopened_at: null,
        last_activity_at: new Date().toISOString(),
        last_login_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        completed_quartets: 60,
        in_progress_quartets: 0,
        total_quartets: 60,
        completion_pct: 100,
      },
    ];

    const xlsxBuf = await buildExcelWorkbookBuffer({
      rows,
      evaluators,
      items: seed.items,
      exportedBy: "test_admin",
    });
    assert.ok(xlsxBuf.length > 5000);

    const zipBuf = await buildPerEvaluatorCsvZip([
      { filename: "rating_sheet_synthetic_test_1.csv", content: csv },
    ]);
    assert.ok(zipBuf.length > 500);
  });
});

describe("Strict Blinding & Secret Key Exclusion Audit", () => {
  it("contains zero secret key files or unblinded condition names in src/ and data/", () => {
    const forbiddenNames = /cond1_base|cond2_uce_no_lora|target_bearing|target_absent|lora_s1\.0|sd15/i;
    const filesToCheck: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        assert.ok(!/secret_key.*DO_NOT_OPEN/i.test(entry.name), `Forbidden file found: ${full}`);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|mjs|json|md)$/.test(entry.name)) filesToCheck.push(full);
      }
    }

    walk(path.join(appDir, "src"));
    walk(path.join(appDir, "data"));

    for (const file of filesToCheck) {
      const content = fs.readFileSync(file, "utf8");
      assert.equal(
        forbiddenNames.test(content),
        false,
        `Potential blinding leak in ${path.relative(appDir, file)}`
      );
    }
  });
});
