"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface ResponseRow {
  id: string;
  evaluator_id: string;
  evaluator_name: string;
  evaluator_user_id: string;
  item_id: string;
  a_vg_style_0_3: number | null;
  b_vg_style_0_3: number | null;
  c_vg_style_0_3: number | null;
  d_vg_style_0_3: number | null;
  a_subject_0_3: number | null;
  b_subject_0_3: number | null;
  c_subject_0_3: number | null;
  d_subject_0_3: number | null;
  a_artifacts_0_3: number | null;
  b_artifacts_0_3: number | null;
  c_artifacts_0_3: number | null;
  d_artifacts_0_3: number | null;
  most_vg_panel: string | null;
  notes: string;
  is_complete: boolean;
  deleted_at: string | null;
  updated_at: string;
}

export function AdminResponsesClient({
  initialEvaluatorFilter = "",
}: {
  initialEvaluatorFilter?: string;
}) {
  const [evaluatorId, setEvaluatorId] = useState(initialEvaluatorFilter);
  const [itemId, setItemId] = useState("");
  const [status, setStatus] = useState<"active" | "deleted" | "all">("active");
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [evaluators, setEvaluators] = useState<
    Array<{ profile_id: string; full_name: string; user_id: string }>
  >([]);
  const [items, setItems] = useState<Array<{ sort_order: number; item_id: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ status });
      if (evaluatorId) qs.set("evaluator_id", evaluatorId);
      if (itemId) qs.set("item_id", itemId);
      const res = await fetch(`/api/admin/responses?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to load responses.");
        return;
      }
      setResponses(data.responses || []);
      setEvaluators(data.evaluators || []);
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [evaluatorId, itemId, status]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function mutateSingle(id: string, action: "delete" | "restore") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/admin/responses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Failed to ${action} response.`);
        return;
      }
      setMessage(
        action === "delete"
          ? "Response moved to deleted archive (recoverable)."
          : "Response restored successfully."
      );
      await loadData();
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  async function mutateBulk(targetEvalId: string, action: "delete_all" | "restore_all") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluator_id: targetEvalId, action, confirmed: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Bulk action failed.");
        return;
      }
      setMessage(
        action === "delete_all"
          ? `Soft-deleted ${data.affected ?? 0} response(s). You can restore them from the Deleted filter.`
          : `Restored ${data.affected ?? 0} response(s).`
      );
      await loadData();
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  const fmt = (v: number | null) => (v === null || v === undefined ? "—" : v);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
            Response Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect individual ratings, filter by evaluator or quartet, and safely soft-delete or
            restore responses.
          </p>
        </div>

        {evaluatorId && status === "active" && (
          <button
            type="button"
            onClick={() =>
              setConfirmState({
                title: "Delete All Responses for Evaluator",
                message:
                  "Soft-delete ALL active responses for the selected evaluator and reopen their evaluation? You can restore them later from the Deleted tab.",
                confirmLabel: "Soft-Delete All",
                destructive: true,
                onConfirm: () => mutateBulk(evaluatorId, "delete_all"),
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete All for Selected Evaluator
          </button>
        )}

        {evaluatorId && status === "deleted" && (
          <button
            type="button"
            onClick={() =>
              setConfirmState({
                title: "Restore All Deleted Responses",
                message:
                  "Restore soft-deleted responses for the selected evaluator where no newer active response exists?",
                confirmLabel: "Restore All",
                destructive: false,
                onConfirm: () => mutateBulk(evaluatorId, "restore_all"),
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore All Deleted
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Evaluator</label>
          <select
            value={evaluatorId}
            onChange={(e) => setEvaluatorId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="">All Evaluators</option>
            {evaluators.map((ev) => (
              <option key={ev.profile_id} value={ev.profile_id}>
                {ev.full_name} ({ev.user_id})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Quartet ID</label>
          <select
            value={itemId}
            onChange={(e) => setItemId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="">All 60 Quartets</option>
            {items.map((it) => (
              <option key={it.item_id} value={it.item_id}>
                #{String(it.sort_order).padStart(2, "0")} — {it.item_id}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Record State</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "active" | "deleted" | "all")}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          >
            <option value="active">Active Responses</option>
            <option value="deleted">Deleted (Recoverable)</option>
            <option value="all">All Records</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 text-xs text-slate-500 flex justify-between">
          <span>{loading ? "Loading..." : `${responses.length} response row(s)`}</span>
          <span>Style / Subject / Artifacts shown as A-B-C-D</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Evaluator</th>
                <th className="py-2.5 px-3">Quartet</th>
                <th className="py-2.5 px-3">Style</th>
                <th className="py-2.5 px-3">Subject</th>
                <th className="py-2.5 px-3">Artifacts</th>
                <th className="py-2.5 px-3">Choice</th>
                <th className="py-2.5 px-3">Notes</th>
                <th className="py-2.5 px-3">Updated</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!loading && responses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    No responses match the selected filters.
                  </td>
                </tr>
              ) : (
                responses.map((r) => (
                  <tr
                    key={r.id}
                    className={r.deleted_at ? "bg-red-50/40 text-slate-500" : "hover:bg-slate-50/70"}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-navy-900">{r.evaluator_name}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {r.evaluator_user_id}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                      {r.item_id}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {fmt(r.a_vg_style_0_3)}-{fmt(r.b_vg_style_0_3)}-{fmt(r.c_vg_style_0_3)}-
                      {fmt(r.d_vg_style_0_3)}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {fmt(r.a_subject_0_3)}-{fmt(r.b_subject_0_3)}-{fmt(r.c_subject_0_3)}-
                      {fmt(r.d_subject_0_3)}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {fmt(r.a_artifacts_0_3)}-{fmt(r.b_artifacts_0_3)}-{fmt(r.c_artifacts_0_3)}-
                      {fmt(r.d_artifacts_0_3)}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-navy-900">
                      {r.most_vg_panel || "—"}
                    </td>
                    <td className="py-2.5 px-3 max-w-[180px] truncate" title={r.notes || ""}>
                      {r.notes || ""}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-500">
                      {new Date(r.updated_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {r.deleted_at ? (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: "Restore Deleted Response",
                              message: `Restore ${r.evaluator_name}'s rating for ${r.item_id}?`,
                              confirmLabel: "Restore",
                              destructive: false,
                              onConfirm: () => mutateSingle(r.id, "restore"),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: "Delete Response",
                              message: `Soft-delete ${r.evaluator_name}'s rating for ${r.item_id}? You can restore it later from the Deleted tab.`,
                              confirmLabel: "Delete",
                              destructive: true,
                              onConfirm: () => mutateSingle(r.id, "delete"),
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 font-semibold"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmState && (
        <ConfirmDialog
          open={true}
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          destructive={confirmState.destructive}
          loading={busy}
          onConfirm={() => void confirmState.onConfirm()}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
}
