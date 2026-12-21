import { NextResponse } from "next/server";
import { requireApiEvaluator } from "@/lib/auth";
import { TOTAL_QUARTETS } from "@/lib/constants";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export async function GET() {
  const auth = await requireApiEvaluator();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [items, responses] = await Promise.all([
      getAllEvaluationItems(),
      getEvaluatorResponses(auth.session.evaluatorProfileId!),
    ]);

    const responseMap = new Map(responses.map((r) => [r.item_id, r]));
    const total = items.length > 0 ? items.length : TOTAL_QUARTETS;
    const completed = responses.filter((r) => Boolean(r.is_complete)).length;
    const remaining = Math.max(0, total - completed);
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    let resumeIndex = 1;
    const firstIncomplete = items.find((item) => !responseMap.get(item.item_id)?.is_complete);
    if (firstIncomplete) {
      resumeIndex = firstIncomplete.sort_order;
    }

    return NextResponse.json({
      evaluator: {
        full_name: auth.session.fullName,
        user_id: auth.session.userId,
        is_submitted: auth.session.isSubmitted,
        submitted_at: auth.session.submittedAt,
      },
      progress: {
        total_quartets: total,
        completed_quartets: completed,
        remaining_quartets: remaining,
        completion_pct: completionPct,
        resume_index: resumeIndex,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load dashboard." },
      { status: 500 }
    );
  }
}
