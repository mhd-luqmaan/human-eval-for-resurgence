"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EvaluatorNav } from "@/components/EvaluatorNav";
import type { EvaluationItemDTO, EvaluationResponseDTO } from "@/lib/types";
import { isResponseComplete, isResponseTouched } from "@/lib/validation";

export function ReviewClient({
  fullName,
  initialIsSubmitted,
  initialSubmittedAt,
  items,
  responses,
}: {
  fullName: string;
  initialIsSubmitted: boolean;
  initialSubmittedAt: string | null;
  items: EvaluationItemDTO[];
  responses: EvaluationResponseDTO[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "complete" | "incomplete">("all");
  const [confirmedCheck, setConfirmedCheck] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(initialIsSubmitted);
  const [submittedAt, setSubmittedAt] = useState(initialSubmittedAt);

  const responseMap = useMemo(() => {
    const m = new Map<string, EvaluationResponseDTO>();
    for (const r of responses) m.set(r.item_id, r);
    return m;
  }, [responses]);

  const stats = useMemo(() => {
    let complete = 0;
    let partial = 0;
    for (const item of items) {
      const r = responseMap.get(item.item_id);
      if (r && isResponseComplete(r)) complete++;
      else if (r && isResponseTouched(r)) partial++;
    }
    const incomplete = items.length - complete;
    return { total: items.length, complete, partial, incomplete };
  }, [items, responseMap]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const r = responseMap.get(item.item_id);
      const done = r ? isResponseComplete(r) : false;
      if (filter === "complete") return done;
      if (filter === "incomplete") return !done;
      return true;
    });
  }, [items, responseMap, filter]);

  const canSubmit = !isSubmitted && stats.total > 0 && stats.incomplete === 0;

  async function handleFinalSubmit() {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/evaluator/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to submit evaluation.");
        setDialogOpen(false);
        return;
      }
      setIsSubmitted(true);
      setSubmittedAt(data.submitted_at || new Date().toISOString());
      setDialogOpen(false);
      router.refresh();
    } catch {
      setError("Network error during submission. Please try again.");
      setDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <EvaluatorNav
        fullName={fullName}
        completedCount={stats.complete}
        totalCount={stats.total}
        activePage="review"
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Header Summary */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
                Review Responses &amp; Submit
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Verify all {stats.total} quartets before finalizing your submission.
              </p>
            </div>
            {isSubmitted && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
                <Lock className="w-4 h-4" />
                Submitted {submittedAt ? `on ${new Date(submittedAt).toLocaleDateString()}` : ""}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-2xl font-bold text-navy-900">{stats.total}</div>
              <div className="text-xs text-slate-500">Total Quartets</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="text-2xl font-bold text-emerald-700">{stats.complete}</div>
              <div className="text-xs text-emerald-700">Complete</div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-2xl font-bold text-amber-700">{stats.incomplete}</div>
              <div className="text-xs text-amber-700">Incomplete</div>
            </div>
            <div className="rounded-lg border border-accent-200 bg-accent-50 p-3.5">
              <div className="text-2xl font-bold text-accent-700">
                {stats.total > 0 ? Math.round((stats.complete / stats.total) * 100) : 0}%
              </div>
              <div className="text-xs text-accent-700">Completion</div>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {!isSubmitted && stats.incomplete > 0 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>{stats.incomplete} quartet(s)</strong> are still missing one or more
                  required ratings. Final submission unlocks only after all {stats.total} quartets
                  are complete.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFilter("incomplete")}
                className="text-xs font-semibold text-amber-900 underline shrink-0"
              >
                Show incomplete
              </button>
            </div>
          )}

          {!isSubmitted && stats.incomplete === 0 && stats.total > 0 && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                All {stats.total} quartets are complete and ready for submission!
              </div>
              <label className="flex items-start gap-2.5 text-sm text-emerald-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmedCheck}
                  onChange={(e) => setConfirmedCheck(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  I confirm that I have completed all {stats.total} quartets independently and
                  honestly. I understand that submitting will lock my responses against further
                  edits.
                </span>
              </label>
              <div>
                <button
                  type="button"
                  disabled={!canSubmit || !confirmedCheck}
                  onClick={() => setDialogOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm disabled:opacity-50 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  Submit Final Evaluation
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Response Table */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
            <div className="flex items-center gap-1.5">
              {(["all", "incomplete", "complete"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors ${
                    filter === tab
                      ? "bg-navy-900 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">Showing {filteredItems.length} rows</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Item ID</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Style (A/B/C/D)</th>
                  <th className="py-2.5 px-3">Subject (A/B/C/D)</th>
                  <th className="py-2.5 px-3">Artifacts (A/B/C/D)</th>
                  <th className="py-2.5 px-3">Most VG</th>
                  <th className="py-2.5 px-3">Notes</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const r = responseMap.get(item.item_id);
                  const done = r ? isResponseComplete(r) : false;
                  const fmt = (v: number | null | undefined) => (v === null || v === undefined ? "—" : v);
                  return (
                    <tr key={item.item_id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-semibold text-navy-900">{item.sort_order}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">{item.item_id}</td>
                      <td className="py-2.5 px-3">
                        {done ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                            Complete
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                            Missing
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {fmt(r?.a_vg_style_0_3)}/{fmt(r?.b_vg_style_0_3)}/{fmt(r?.c_vg_style_0_3)}/{fmt(r?.d_vg_style_0_3)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {fmt(r?.a_subject_0_3)}/{fmt(r?.b_subject_0_3)}/{fmt(r?.c_subject_0_3)}/{fmt(r?.d_subject_0_3)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">
                        {fmt(r?.a_artifacts_0_3)}/{fmt(r?.b_artifacts_0_3)}/{fmt(r?.c_artifacts_0_3)}/{fmt(r?.d_artifacts_0_3)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-navy-900">{r?.most_vg_panel || "—"}</td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate">{r?.notes || ""}</td>
                      <td className="py-2.5 px-3 text-right">
                        <Link
                          href={`/evaluate/${item.sort_order}`}
                          className="inline-flex items-center gap-1 text-accent-600 hover:text-accent-800 font-semibold"
                        >
                          {isSubmitted ? "View" : done ? "Edit" : "Rate"}
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={dialogOpen}
        title="Confirm Final Submission"
        message={`You are about to submit all ${stats.total} completed quartets. Once submitted, your ratings will be locked against editing unless reopened by an administrator.`}
        confirmLabel="Submit & Lock Responses"
        loading={submitting}
        onConfirm={() => void handleFinalSubmit()}
        onCancel={() => setDialogOpen(false)}
      />
    </div>
  );
}
