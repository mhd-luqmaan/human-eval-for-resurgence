"use client";

import {
  Check,
  Copy,
  KeyRound,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import type { AdminEvaluatorSummary } from "@/lib/types";

interface IssuedCredentials {
  full_name: string;
  user_id: string;
  temporary_password: string;
  context: "created" | "reset";
}

export function AdminEvaluatorsClient({
  initialEvaluators,
}: {
  initialEvaluators: AdminEvaluatorSummary[];
}) {
  const [evaluators, setEvaluators] = useState(initialEvaluators);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [fullName, setFullName] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    destructive: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  async function refresh() {
    const res = await fetch("/api/admin/evaluators");
    if (res.ok) {
      const data = await res.json();
      setEvaluators(data.evaluators || []);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/evaluators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName.trim(), admin_notes: adminNotes.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not create evaluator account.");
        return;
      }
      setIssued({
        full_name: data.credentials.full_name,
        user_id: data.credentials.user_id,
        temporary_password: data.credentials.temporary_password,
        context: "created",
      });
      setFullName("");
      setAdminNotes("");
      setShowCreate(false);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runAction(
    id: string,
    action: "deactivate" | "activate" | "reset_password" | "reopen"
  ) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/evaluators/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      if (action === "reset_password" && data.credentials) {
        setIssued({
          full_name: data.credentials.full_name,
          user_id: data.credentials.user_id,
          temporary_password: data.credentials.temporary_password,
          context: "reset",
        });
      }
      await refresh();
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  async function deleteAccount(id: string) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/evaluators/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Delete failed.");
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  const filtered = evaluators.filter((ev) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      ev.full_name.toLowerCase().includes(q) ||
      ev.user_id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
            Evaluator Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create evaluator accounts, issue temporary credentials, monitor progress, and control
            access.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setShowCreate(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Evaluator
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or user ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          />
        </div>
        <div className="text-xs font-medium text-slate-500">
          {filtered.length} of {evaluators.length} evaluator(s)
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Evaluator Name</th>
                <th className="py-3 px-4">User ID</th>
                <th className="py-3 px-4">Completed</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    No matching evaluator accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => (
                  <tr key={ev.profile_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-navy-900">{ev.full_name}</div>
                      {!ev.is_active && (
                        <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[10px] font-semibold">
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{ev.user_id}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-800">
                      {ev.completed_quartets} / {ev.total_quartets}
                    </td>
                    <td className="py-3 px-4 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              ev.completion_pct === 100 ? "bg-emerald-600" : "bg-accent-600"
                            }`}
                            style={{ width: `${ev.completion_pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-slate-600 w-9 text-right">
                          {ev.completion_pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {ev.is_submitted ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          Submitted
                        </span>
                      ) : ev.completed_quartets > 0 || ev.in_progress_quartets > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                          In Progress
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                          Not Started
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {ev.last_activity_at
                        ? new Date(ev.last_activity_at).toLocaleString()
                        : "Never"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/responses?evaluator_id=${ev.profile_id}`}
                          className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                        >
                          Responses
                        </Link>
                        <button
                          type="button"
                          title="Reset temporary password"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: "Reset Evaluator Password",
                              message: `Generate a new temporary password for ${ev.full_name} (${ev.user_id})? Active sessions will be signed out.`,
                              confirmLabel: "Reset Password",
                              destructive: false,
                              onConfirm: () => runAction(ev.profile_id, "reset_password"),
                            })
                          }
                          className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        {ev.is_submitted && (
                          <button
                            type="button"
                            title="Reopen submitted evaluation for editing"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: "Reopen Evaluation",
                                message: `Unlock ${ev.full_name}'s submitted evaluation so they can edit responses again?`,
                                confirmLabel: "Reopen",
                                destructive: false,
                                onConfirm: () => runAction(ev.profile_id, "reopen"),
                              })
                            }
                            className="p-1.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title={ev.is_active ? "Deactivate account" : "Activate account"}
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: ev.is_active ? "Deactivate Account" : "Reactivate Account",
                              message: ev.is_active
                                ? `Disable login access for ${ev.full_name} (${ev.user_id})? Existing responses will be preserved.`
                                : `Restore login access for ${ev.full_name} (${ev.user_id})?`,
                              confirmLabel: ev.is_active ? "Deactivate" : "Activate",
                              destructive: ev.is_active,
                              onConfirm: () =>
                                runAction(ev.profile_id, ev.is_active ? "deactivate" : "activate"),
                            })
                          }
                          className={`p-1.5 rounded border ${
                            ev.is_active
                              ? "border-slate-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-600"
                              : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {ev.is_active ? (
                            <UserX className="w-3.5 h-3.5" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          title="Delete evaluator account"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: "Delete Evaluator Account",
                              message: `Permanently delete ${ev.full_name} (${ev.user_id}) AND all of their ratings? Export their CSV first if you want a backup.`,
                              confirmLabel: "Delete Permanently",
                              destructive: true,
                              onConfirm: () => deleteAccount(ev.profile_id),
                            })
                          }
                          className="p-1.5 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Evaluator Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-navy-900 text-white">
              <h2 className="text-base font-semibold">Create Evaluator Account</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="ev-full-name" className="block text-sm font-medium text-slate-700">
                  Evaluator Full Name
                </label>
                <input
                  id="ev-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul Kumar"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <p className="text-xs text-slate-500">
                  A unique User ID (e.g. <code>rahul_kumar_4821</code>) and secure temporary
                  password will be generated automatically.
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="ev-notes" className="block text-sm font-medium text-slate-700">
                  Admin Notes <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="ev-notes"
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="e.g. Cohort A, art background"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold disabled:opacity-50"
                >
                  {busy ? "Creating..." : "Create & Generate Credentials"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* One-Time Issued Credentials Modal */}
      {issued && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-emerald-700 text-white flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {issued.context === "created"
                  ? "Evaluator Account Created"
                  : "Temporary Password Reset"}
              </h2>
              <button
                type="button"
                onClick={() => setIssued(null)}
                className="p-1 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-slate-600">
                Copy and share these credentials securely with{" "}
                <strong>{issued.full_name}</strong>. For security, this password is shown{" "}
                <strong>only once</strong>.
              </p>

              <div className="space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-wide text-slate-500">
                      User ID
                    </div>
                    <code className="font-mono font-semibold text-navy-900">{issued.user_id}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText("uid", issued.user_id)}
                    className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                  >
                    {copiedKey === "uid" ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  <div>
                    <div className="text-[11px] uppercase tracking-wide text-slate-500">
                      Temporary Password
                    </div>
                    <code className="font-mono font-semibold text-navy-900">
                      {issued.temporary_password}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText("pw", issued.temporary_password)}
                    className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600"
                  >
                    {copiedKey === "pw" ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      "all",
                      `Human Evaluation Portal Login\nName: ${issued.full_name}\nUser ID: ${issued.user_id}\nPassword: ${issued.temporary_password}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold"
                >
                  {copiedKey === "all" ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copiedKey === "all" ? "Copied!" : "Copy Both Credentials"}
                </button>
                <button
                  type="button"
                  onClick={() => setIssued(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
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
