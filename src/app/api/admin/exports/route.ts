import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { requireApiAdmin } from "@/lib/auth";
import { getAdminEvaluatorSummaries, getAllEvaluationItems } from "@/lib/data-access";
import {
  buildEvaluatorExportRows,
  buildExcelWorkbookBuffer,
  buildPerEvaluatorCsvZip,
  serializeRowsToCsv,
  type ExportRow,
} from "@/lib/export-utils";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { EvaluationResponseDTO } from "@/lib/types";
import { exportQuerySchema } from "@/lib/validation";

export async function GET(req: Request) {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const parsed = exportQuerySchema.safeParse({
    format: searchParams.get("format") || "csv",
    scope: searchParams.get("scope") || "all",
    evaluator_id: searchParams.get("evaluator_id") || undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid export parameters." }, { status: 400 });
  }

  const { format, scope, evaluator_id: evaluatorId } = parsed.data;
  if (scope === "evaluator" && !evaluatorId) {
    return NextResponse.json({ error: "evaluator_id is required when scope=evaluator." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const [items, allEvaluators, responsesRes] = await Promise.all([
      getAllEvaluationItems(),
      getAdminEvaluatorSummaries(),
      supabase
        .from("evaluation_responses")
        .select(
          "id, evaluator_id, item_id, a_vg_style_0_3, b_vg_style_0_3, c_vg_style_0_3, d_vg_style_0_3, a_subject_0_3, b_subject_0_3, c_subject_0_3, d_subject_0_3, a_artifacts_0_3, b_artifacts_0_3, c_artifacts_0_3, d_artifacts_0_3, most_vg_panel, notes, is_complete, deleted_at, updated_at"
        )
        .is("deleted_at", null),
    ]);

    if (responsesRes.error) throw new Error(responsesRes.error.message);

    let selectedEvaluators = allEvaluators;
    if (scope === "evaluator") {
      selectedEvaluators = allEvaluators.filter((e) => e.profile_id === evaluatorId);
      if (selectedEvaluators.length === 0) {
        return NextResponse.json({ error: "Evaluator not found." }, { status: 404 });
      }
    } else if (scope === "completed") {
      selectedEvaluators = allEvaluators.filter((e) => e.is_submitted || e.completed_quartets === e.total_quartets);
    } else if (scope === "incomplete") {
      selectedEvaluators = allEvaluators.filter((e) => !e.is_submitted && e.completed_quartets < e.total_quartets);
    }

    // Group active responses by evaluator_id -> item_id
    const byEvaluator = new Map<string, Map<string, EvaluationResponseDTO>>();
    for (const row of (responsesRes.data || []) as EvaluationResponseDTO[]) {
      if (!row.evaluator_id) continue;
      let m = byEvaluator.get(row.evaluator_id);
      if (!m) {
        m = new Map();
        byEvaluator.set(row.evaluator_id, m);
      }
      m.set(row.item_id, row);
    }

    const timestamp = new Date().toISOString().slice(0, 10);

    await writeAuditLog({
      actorUserPk: auth.session.userPk,
      actorUserId: auth.session.userId,
      action: "export_responses",
      targetType: "export",
      targetId: scope === "evaluator" ? evaluatorId : scope,
      metadata: { format, scope, evaluator_count: selectedEvaluators.length },
    });

    if (format === "zip") {
      const files = selectedEvaluators.map((ev) => {
        const respMap = byEvaluator.get(ev.profile_id) || new Map();
        const rows = buildEvaluatorExportRows(items, ev.rater_id, respMap);
        const safeRater = ev.rater_id.replace(/[^a-zA-Z0-9_-]/g, "_");
        return {
          filename: `rating_sheet_${safeRater}.csv`,
          content: serializeRowsToCsv(rows),
        };
      });
      const zipBuf = await buildPerEvaluatorCsvZip(files);
      return new NextResponse(new Uint8Array(zipBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="human_eval_csv_bundle_${scope}_${timestamp}.zip"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const combinedRows: ExportRow[] = [];
    for (const ev of selectedEvaluators) {
      const respMap = byEvaluator.get(ev.profile_id) || new Map();
      combinedRows.push(...buildEvaluatorExportRows(items, ev.rater_id, respMap));
    }

    if (format === "xlsx") {
      const xlsxBuf = await buildExcelWorkbookBuffer({
        rows: combinedRows,
        evaluators: selectedEvaluators,
        items,
        exportedBy: auth.session.userId,
      });
      const label =
        scope === "evaluator"
          ? selectedEvaluators[0].rater_id.replace(/[^a-zA-Z0-9_-]/g, "_")
          : scope;
      return new NextResponse(new Uint8Array(xlsxBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="human_eval_responses_${label}_${timestamp}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // Default: exact rating_sheet.csv schema
    const csvText = serializeRowsToCsv(combinedRows);
    const filename =
      scope === "evaluator"
        ? `rating_sheet_${selectedEvaluators[0].rater_id.replace(/[^a-zA-Z0-9_-]/g, "_")}.csv`
        : `rating_sheet_${scope}_${timestamp}.csv`;

    return new NextResponse(csvText, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate export." },
      { status: 500 }
    );
  }
}
