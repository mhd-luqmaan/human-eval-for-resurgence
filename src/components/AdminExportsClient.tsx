"use client";

import { Archive, Download, FileSpreadsheet, FileText, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { CSV_HEADERS } from "@/lib/constants";
import type { AdminEvaluatorSummary } from "@/lib/types";

export function AdminExportsClient({
  evaluators,
}: {
  evaluators: AdminEvaluatorSummary[];
}) {
  const [selectedEvaluator, setSelectedEvaluator] = useState(evaluators[0]?.profile_id || "");

  function downloadUrl(url: string) {
    window.location.href = url;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
          Export Evaluation Data
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Download validator-compatible CSV files, multi-sheet Excel workbooks, or per-evaluator ZIP
          bundles. All free-text cells are sanitized against spreadsheet formula injection.
        </p>
      </div>

      {/* Bulk Export Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ExportCard
          icon={FileText}
          title="All Responses (CSV)"
          description="Exact 17-column rating_sheet.csv schema preserving original item IDs and row order."
          actionLabel="Download CSV"
          onClick={() => downloadUrl("/api/admin/exports?format=csv&scope=all")}
        />
        <ExportCard
          icon={FileSpreadsheet}
          title="All Responses (Excel XLSX)"
          description="Includes Ratings sheet plus Evaluator Summary and Item Metadata worksheets."
          actionLabel="Download XLSX"
          onClick={() => downloadUrl("/api/admin/exports?format=xlsx&scope=all")}
        />
        <ExportCard
          icon={Archive}
          title="One CSV per Evaluator (ZIP)"
          description="ZIP bundle containing separate rating_sheet_<user_id>.csv files ready for validate_human_ratings.py."
          actionLabel="Download ZIP"
          onClick={() => downloadUrl("/api/admin/exports?format=zip&scope=all")}
        />
        <ExportCard
          icon={FileText}
          title="Completed Evaluations Only (CSV)"
          description="Exports only evaluators who have completed/submitted all 60 quartets."
          actionLabel="Download Completed CSV"
          onClick={() => downloadUrl("/api/admin/exports?format=csv&scope=completed")}
        />
        <ExportCard
          icon={FileSpreadsheet}
          title="Completed Evaluations Only (XLSX)"
          description="Multi-sheet Excel workbook limited to completed/submitted evaluators."
          actionLabel="Download Completed XLSX"
          onClick={() => downloadUrl("/api/admin/exports?format=xlsx&scope=completed")}
        />
        <ExportCard
          icon={FileText}
          title="Incomplete Evaluations Only (CSV)"
          description="Snapshot of in-progress evaluator sheets for progress follow-up."
          actionLabel="Download Incomplete CSV"
          onClick={() => downloadUrl("/api/admin/exports?format=csv&scope=incomplete")}
        />
      </div>

      {/* Individual Evaluator Export */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-semibold text-navy-900">
            Download Individual Evaluator Sheet
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Directly compatible with <code>scripts/validate_human_ratings.py</code>.
          </p>
        </div>

        {evaluators.length === 0 ? (
          <p className="text-sm text-slate-500">No evaluators registered yet.</p>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              value={selectedEvaluator}
              onChange={(e) => setSelectedEvaluator(e.target.value)}
              className="flex-1 max-w-md px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm"
            >
              {evaluators.map((ev) => (
                <option key={ev.profile_id} value={ev.profile_id}>
                  {ev.full_name} ({ev.user_id}) — {ev.completed_quartets}/{ev.total_quartets}{" "}
                  {ev.is_submitted ? "[Submitted]" : "[In Progress]"}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedEvaluator}
              onClick={() =>
                downloadUrl(
                  `/api/admin/exports?format=csv&scope=evaluator&evaluator_id=${encodeURIComponent(
                    selectedEvaluator
                  )}`
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
            <button
              type="button"
              disabled={!selectedEvaluator}
              onClick={() =>
                downloadUrl(
                  `/api/admin/exports?format=xlsx&scope=evaluator&evaluator_id=${encodeURIComponent(
                    selectedEvaluator
                  )}`
                )
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              XLSX
            </button>
          </div>
        )}
      </section>

      {/* Schema Verification Info */}
      <section className="bg-navy-900 text-navy-100 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          Exact Research CSV Schema Compatibility (17 Columns)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CSV_HEADERS.map((col) => (
            <code
              key={col}
              className="px-2 py-1 rounded bg-navy-800 border border-navy-700 text-[11px] font-mono text-accent-200"
            >
              {col}
            </code>
          ))}
        </div>
        <p className="text-xs text-navy-300 leading-relaxed">
          All exports strictly omit secret mapping files, experimental conditions, and model names.
          To validate downloaded evaluator CSVs locally, run:{" "}
          <code className="text-white">
            python scripts/validate_human_ratings.py --sheets rating_sheet_rater1.csv
            rating_sheet_rater2.csv
          </code>
        </p>
      </section>
    </div>
  );
}

function ExportCard({
  icon: Icon,
  title,
  description,
  actionLabel,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
      <div className="space-y-2">
        <span className="w-9 h-9 rounded-lg bg-accent-50 border border-accent-100 text-accent-700 flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </span>
        <h3 className="text-sm font-semibold text-navy-900">{title}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        onClick={onClick}
        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors"
      >
        <Download className="w-3.5 h-3.5" />
        {actionLabel}
      </button>
    </div>
  );
}
