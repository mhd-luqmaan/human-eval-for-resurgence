import ExcelJS from "exceljs";
import JSZip from "jszip";
import { CSV_HEADERS } from "./constants";
import type { AdminEvaluatorSummary, EvaluationItemDTO, EvaluationResponseDTO } from "./types";

/**
 * Prevent CSV / Excel formula injection (OWASP recommendation).
 * Any string beginning with =, +, -, @, tab, or carriage return is prefixed with a single quote.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.length === 0) return "";
  const first = str[0];
  if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") {
    return `'${str}`;
  }
  return str;
}

/**
 * RFC-4180 compliant CSV cell escaping with formula-injection protection.
 */
export function escapeCsvCell(value: unknown, sanitizeFormula = false): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const str = sanitizeFormula ? sanitizeSpreadsheetCell(raw) : raw;
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface ExportRow {
  item_id: string;
  panel_file: string;
  rater_id: string;
  A_vg_style_0_3: number | string;
  B_vg_style_0_3: number | string;
  C_vg_style_0_3: number | string;
  D_vg_style_0_3: number | string;
  A_subject_0_3: number | string;
  B_subject_0_3: number | string;
  C_subject_0_3: number | string;
  D_subject_0_3: number | string;
  A_artifacts_0_3: number | string;
  B_artifacts_0_3: number | string;
  C_artifacts_0_3: number | string;
  D_artifacts_0_3: number | string;
  most_vg_panel: string;
  notes: string;
}

function scoreOrBlank(val: number | null | undefined): number | string {
  return typeof val === "number" && val >= 0 && val <= 3 ? val : "";
}

/**
 * Build ordered export rows for a single evaluator, preserving EXACT rating_sheet.csv ordering
 * across all 60 items (even if some items are not yet rated).
 */
export function buildEvaluatorExportRows(
  items: EvaluationItemDTO[],
  raterId: string,
  responsesByItemId: Map<string, EvaluationResponseDTO>
): ExportRow[] {
  const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order);
  return ordered.map((item) => {
    const r = responsesByItemId.get(item.item_id);
    return {
      item_id: item.item_id,
      panel_file: item.panel_file,
      rater_id: raterId,
      A_vg_style_0_3: scoreOrBlank(r?.a_vg_style_0_3),
      B_vg_style_0_3: scoreOrBlank(r?.b_vg_style_0_3),
      C_vg_style_0_3: scoreOrBlank(r?.c_vg_style_0_3),
      D_vg_style_0_3: scoreOrBlank(r?.d_vg_style_0_3),
      A_subject_0_3: scoreOrBlank(r?.a_subject_0_3),
      B_subject_0_3: scoreOrBlank(r?.b_subject_0_3),
      C_subject_0_3: scoreOrBlank(r?.c_subject_0_3),
      D_subject_0_3: scoreOrBlank(r?.d_subject_0_3),
      A_artifacts_0_3: scoreOrBlank(r?.a_artifacts_0_3),
      B_artifacts_0_3: scoreOrBlank(r?.b_artifacts_0_3),
      C_artifacts_0_3: scoreOrBlank(r?.c_artifacts_0_3),
      D_artifacts_0_3: scoreOrBlank(r?.d_artifacts_0_3),
      most_vg_panel: r?.most_vg_panel ?? "",
      notes: (r?.notes ?? "").replace(/\r?\n/g, " ").trim(),
    };
  });
}

/**
 * Serialize export rows into exact rating_sheet.csv format (UTF-8, exact 17-column header).
 * Compatible with scripts/validate_human_ratings.py!
 */
export function serializeRowsToCsv(rows: ExportRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];
  for (const row of rows) {
    const cells = CSV_HEADERS.map((col) => {
      const sanitize = col === "notes" || col === "rater_id";
      return escapeCsvCell(row[col], sanitize);
    });
    lines.push(cells.join(","));
  }
  return lines.join("\n") + "\n";
}

/**
 * Build a multi-sheet Excel XLSX workbook buffer with formula-injection protection.
 *   Sheet 1: Ratings (exact 17-column rating_sheet.csv schema)
 *   Sheet 2: Evaluator Summary (administrative metadata)
 *   Sheet 3: Evaluation Items (approved blinded metadata)
 */
export async function buildExcelWorkbookBuffer(params: {
  rows: ExportRow[];
  evaluators: AdminEvaluatorSummary[];
  items: EvaluationItemDTO[];
  exportedBy: string;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Human Evaluation Portal";
  wb.created = new Date();

  // Sheet 1: Ratings
  const wsRatings = wb.addWorksheet("Ratings", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsRatings.columns = CSV_HEADERS.map((header) => ({
    header,
    key: header,
    width:
      header === "panel_file"
        ? 26
        : header === "notes"
          ? 34
          : header === "rater_id" || header === "item_id"
            ? 20
            : 16,
  }));

  wsRatings.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  wsRatings.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF13223A" },
  };

  for (const row of params.rows) {
    wsRatings.addRow({
      ...row,
      rater_id: sanitizeSpreadsheetCell(row.rater_id),
      notes: sanitizeSpreadsheetCell(row.notes),
    });
  }
  wsRatings.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, params.rows.length + 1), column: CSV_HEADERS.length },
  };

  // Sheet 2: Evaluator Summary (Admin Metadata)
  const wsMeta = wb.addWorksheet("Evaluator Summary", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsMeta.columns = [
    { header: "full_name", key: "full_name", width: 24 },
    { header: "user_id", key: "user_id", width: 22 },
    { header: "rater_id", key: "rater_id", width: 22 },
    { header: "is_active", key: "is_active", width: 12 },
    { header: "is_submitted", key: "is_submitted", width: 14 },
    { header: "completed_quartets", key: "completed_quartets", width: 18 },
    { header: "total_quartets", key: "total_quartets", width: 15 },
    { header: "completion_pct", key: "completion_pct", width: 15 },
    { header: "submitted_at", key: "submitted_at", width: 24 },
    { header: "last_activity_at", key: "last_activity_at", width: 24 },
    { header: "exported_by", key: "exported_by", width: 20 },
    { header: "exported_at", key: "exported_at", width: 24 },
  ];
  wsMeta.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  wsMeta.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1D4ED8" },
  };
  const nowIso = new Date().toISOString();
  for (const ev of params.evaluators) {
    wsMeta.addRow({
      full_name: sanitizeSpreadsheetCell(ev.full_name),
      user_id: sanitizeSpreadsheetCell(ev.user_id),
      rater_id: sanitizeSpreadsheetCell(ev.rater_id),
      is_active: ev.is_active ? "Yes" : "No",
      is_submitted: ev.is_submitted ? "Submitted" : "In Progress",
      completed_quartets: ev.completed_quartets,
      total_quartets: ev.total_quartets,
      completion_pct: ev.completion_pct,
      submitted_at: ev.submitted_at || "",
      last_activity_at: ev.last_activity_at || "",
      exported_by: sanitizeSpreadsheetCell(params.exportedBy),
      exported_at: nowIso,
    });
  }

  // Sheet 3: Approved Blinded Items
  const wsItems = wb.addWorksheet("Item Metadata", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  wsItems.columns = [
    { header: "sort_order", key: "sort_order", width: 12 },
    { header: "item_id", key: "item_id", width: 18 },
    { header: "panel_file", key: "panel_file", width: 26 },
    { header: "task_type", key: "task_type", width: 22 },
    { header: "subject_text", key: "subject_text", width: 42 },
    { header: "prompt_text", key: "prompt_text", width: 48 },
  ];
  wsItems.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  wsItems.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF355580" },
  };
  for (const item of [...itemsSorted(params.items)]) {
    wsItems.addRow({
      sort_order: item.sort_order,
      item_id: item.item_id,
      panel_file: item.panel_file,
      task_type: sanitizeSpreadsheetCell(item.task_type),
      subject_text: sanitizeSpreadsheetCell(item.subject_text),
      prompt_text: sanitizeSpreadsheetCell(item.prompt_text),
    });
  }

  const arrayBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuf);
}

function itemsSorted(items: EvaluationItemDTO[]): EvaluationItemDTO[] {
  return [...items].sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Create a ZIP archive containing one validator-ready CSV per evaluator.
 */
export async function buildPerEvaluatorCsvZip(
  files: Array<{ filename: string; content: string }>
): Promise<Buffer> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.filename, f.content);
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
