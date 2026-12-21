import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  UserCheck,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminEvaluatorSummaries } from "@/lib/data-access";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  const supabase = getSupabaseAdmin();
  const [evaluators, auditRes] = await Promise.all([
    getAdminEvaluatorSummaries(),
    supabase
      .from("admin_audit_logs")
      .select("id, actor_user_id, action, target_type, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const totalEvaluators = evaluators.length;
  const activeEvaluators = evaluators.filter((e) => e.is_active).length;
  const completedEvaluations = evaluators.filter((e) => e.is_submitted).length;
  const inProgressEvaluations = evaluators.filter(
    (e) => !e.is_submitted && (e.completed_quartets > 0 || e.in_progress_quartets > 0)
  ).length;
  const totalSubmittedResponses = evaluators.reduce((s, e) => s + e.completed_quartets, 0);
  const totalPossible = evaluators.reduce((s, e) => s + e.total_quartets, 0);
  const overallPct = totalPossible > 0 ? Math.round((totalSubmittedResponses / totalPossible) * 100) : 0;

  const kpis = [
    { label: "Total Evaluators", value: totalEvaluators, icon: Users, tone: "text-navy-900 bg-navy-50" },
    { label: "Active Evaluators", value: activeEvaluators, icon: UserCheck, tone: "text-emerald-700 bg-emerald-50" },
    { label: "Completed Evals", value: completedEvaluations, icon: CheckCircle2, tone: "text-accent-700 bg-accent-50" },
    { label: "In Progress", value: inProgressEvaluations, icon: Activity, tone: "text-amber-700 bg-amber-50" },
    { label: "Completed Ratings", value: totalSubmittedResponses, icon: ClipboardCheck, tone: "text-indigo-700 bg-indigo-50" },
    { label: "Overall Completion", value: `${overallPct}%`, icon: Download, tone: "text-navy-900 bg-slate-100" },
  ];

  return (
    <AdminShell adminName={session.fullName} adminUserId={session.userId}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
              Administrator Overview
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Monitor evaluator progress, manage blinded accounts, and export validator-compatible
              datasets.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/admin/evaluators"
              className="px-4 py-2 rounded-lg bg-accent-600 hover:bg-accent-700 text-white text-sm font-semibold transition-colors"
            >
              Manage Evaluators
            </Link>
            <Link
              href="/admin/exports"
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium transition-colors"
            >
              Export Data
            </Link>
          </div>
        </div>

        {/* KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">{k.label}</div>
                  <div className="text-2xl sm:text-3xl font-bold text-navy-900 mt-1">{k.value}</div>
                </div>
                <span className={`p-2.5 rounded-lg ${k.tone}`}>
                  <Icon className="w-5 h-5" />
                </span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Evaluator Progress Snapshot */}
          <section className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-navy-900 text-sm">Evaluator Progress Snapshot</h2>
              <Link
                href="/admin/evaluators"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent-600 hover:text-accent-700"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {evaluators.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No evaluator accounts created yet.{" "}
                <Link href="/admin/evaluators" className="text-accent-600 font-semibold underline">
                  Create your first evaluator
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {evaluators.slice(0, 8).map((ev) => (
                  <div key={ev.profile_id} className="px-5 py-3.5 flex items-center gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-navy-900 truncate">
                          {ev.full_name}
                        </span>
                        {!ev.is_active && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                            Disabled
                          </span>
                        )}
                        {ev.is_submitted && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Submitted
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-slate-500">{ev.user_id}</div>
                    </div>
                    <div className="w-32 sm:w-44 shrink-0">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600 mb-1">
                        <span>
                          {ev.completed_quartets}/{ev.total_quartets}
                        </span>
                        <span>{ev.completion_pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            ev.completion_pct === 100 ? "bg-emerald-600" : "bg-accent-600"
                          }`}
                          style={{ width: `${ev.completion_pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Audit Activity */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-navy-900 text-sm">Recent Audit Events</h2>
              <Link
                href="/admin/audit"
                className="text-xs font-semibold text-accent-600 hover:text-accent-700"
              >
                All logs
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {(auditRes.data || []).length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No audit events recorded yet.</div>
              ) : (
                (auditRes.data || []).map((log) => (
                  <div key={log.id} className="px-5 py-3 text-xs space-y-0.5">
                    <div className="font-semibold text-navy-900">
                      {String(log.action).replace(/_/g, " ")}
                    </div>
                    <div className="text-slate-500">
                      by <span className="font-mono">{log.actor_user_id}</span> ·{" "}
                      {new Date(log.created_at).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
