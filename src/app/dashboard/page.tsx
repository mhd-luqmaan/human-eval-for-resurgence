import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Lock,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import { EvaluatorNav } from "@/components/EvaluatorNav";
import { getCurrentSession } from "@/lib/auth";
import { TOTAL_QUARTETS } from "@/lib/constants";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function EvaluatorDashboardPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "evaluator" || !session.evaluatorProfileId) {
    redirect("/login");
  }

  const [items, responses] = await Promise.all([
    getAllEvaluationItems(),
    getEvaluatorResponses(session.evaluatorProfileId),
  ]);

  const total = items.length > 0 ? items.length : TOTAL_QUARTETS;
  const completeSet = new Set(responses.filter((r) => Boolean(r.is_complete)).map((r) => r.item_id));
  const completed = completeSet.size;
  const remaining = Math.max(0, total - completed);
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const firstIncomplete = items.find((i) => !completeSet.has(i.item_id));
  const resumeIndex = firstIncomplete ? firstIncomplete.sort_order : 1;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <EvaluatorNav
        fullName={session.fullName}
        completedCount={completed}
        totalCount={total}
        activePage="dashboard"
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Welcome Banner */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent-600">
                Evaluator Workspace
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900 mt-1">
                Welcome back, {session.fullName}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                User ID:{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-100 text-navy-900 font-mono text-xs">
                  {session.userId}
                </code>
              </p>
            </div>

            {session.isSubmitted && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
                <Lock className="w-4 h-4" />
                Evaluation Submitted &amp; Locked
              </div>
            )}
          </div>

          {session.isSubmitted && (
            <div className="mt-5 rounded-lg bg-emerald-50/70 border border-emerald-200 p-4 text-sm text-emerald-900">
              Thank you for completing and submitting all {total} image quartets! Your ratings are
              safely saved and locked against further edits. If you need to make a correction,
              please ask the administrator to reopen your evaluation.
            </div>
          )}

          {/* KPI Cards */}
          <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Quartets", value: total, tone: "text-navy-900" },
              { label: "Completed", value: completed, tone: "text-emerald-700" },
              { label: "Remaining", value: remaining, tone: "text-amber-700" },
              { label: "Completion", value: `${pct}%`, tone: "text-accent-700" },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className={`text-2xl sm:text-3xl font-bold ${k.tone}`}>{k.value}</div>
                <div className="text-xs font-medium text-slate-500 mt-1">{k.label}</div>
              </div>
            ))}
          </div>

          {/* Progress Bar */}
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
              <span>Overall Progress</span>
              <span>
                {completed} of {total} quartets ({pct}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  pct === 100 ? "bg-emerald-600" : "bg-accent-600"
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {!session.isSubmitted && completed === 0 && (
              <Link
                href="/evaluate/1"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-semibold text-sm transition-colors"
              >
                <PlayCircle className="w-4 h-4" />
                Start Evaluation
              </Link>
            )}
            {!session.isSubmitted && completed > 0 && remaining > 0 && (
              <Link
                href={`/evaluate/${resumeIndex}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent-600 hover:bg-accent-700 text-white font-semibold text-sm transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Resume Evaluation (Quartet {String(resumeIndex).padStart(2, "0")})
              </Link>
            )}
            {!session.isSubmitted && completed > 0 && remaining === 0 && (
              <Link
                href="/review"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Review &amp; Submit Final Evaluation
              </Link>
            )}
            <Link
              href="/review"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-medium text-sm transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-slate-500" />
              Review Responses
            </Link>
            <Link
              href="/instructions"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-slate-600 hover:bg-slate-100 font-medium text-sm transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Full Rubric
            </Link>
          </div>
        </section>

        {/* Quick Reminders */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <h2 className="font-semibold text-navy-900 text-sm">Cloud Auto-Save Enabled</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every rating click saves automatically to the secure research database. You may close
              your browser or switch devices at any time — log back in to continue right where you
              stopped.
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
            <h2 className="font-semibold text-navy-900 text-sm">Blinding &amp; Submission Rule</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Please complete all {total} quartets independently. Final submission unlocks only
              when every quartet has all 12 scores and a forced-choice selection (A, B, C, D, or
              TIE).
            </p>
            <Link
              href="/review"
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent-600 hover:text-accent-700 pt-1"
            >
              Open response summary
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
