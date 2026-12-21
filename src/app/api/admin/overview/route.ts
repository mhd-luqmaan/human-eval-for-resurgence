import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { getAdminEvaluatorSummaries } from "@/lib/data-access";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const supabase = getSupabaseAdmin();
    const [evaluators, auditRes] = await Promise.all([
      getAdminEvaluatorSummaries(),
      supabase
        .from("admin_audit_logs")
        .select("id, actor_user_id, action, target_type, target_id, metadata, created_at")
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    const totalEvaluators = evaluators.length;
    const activeEvaluators = evaluators.filter((e) => e.is_active).length;
    const completedEvaluations = evaluators.filter((e) => e.is_submitted).length;
    const inProgressEvaluations = evaluators.filter(
      (e) => !e.is_submitted && (e.completed_quartets > 0 || e.in_progress_quartets > 0)
    ).length;
    const totalSubmittedResponses = evaluators.reduce((acc, e) => acc + e.completed_quartets, 0);
    const totalPossibleResponses = evaluators.reduce((acc, e) => acc + e.total_quartets, 0);
    const overallCompletionPct =
      totalPossibleResponses > 0
        ? Math.round((totalSubmittedResponses / totalPossibleResponses) * 100)
        : 0;

    return NextResponse.json({
      stats: {
        total_evaluators: totalEvaluators,
        active_evaluators: activeEvaluators,
        completed_evaluations: completedEvaluations,
        in_progress_evaluations: inProgressEvaluations,
        total_submitted_responses: totalSubmittedResponses,
        overall_completion_pct: overallCompletionPct,
      },
      recent_audit: auditRes.data || [],
      evaluators: evaluators.slice(0, 8),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
