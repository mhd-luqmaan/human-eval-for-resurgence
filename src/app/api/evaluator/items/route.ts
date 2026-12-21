import { NextResponse } from "next/server";
import { requireApiEvaluator } from "@/lib/auth";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export async function GET() {
  const auth = await requireApiEvaluator();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [items, responses] = await Promise.all([
      getAllEvaluationItems(),
      getEvaluatorResponses(auth.session.evaluatorProfileId!),
    ]);

    return NextResponse.json({
      evaluator: {
        full_name: auth.session.fullName,
        user_id: auth.session.userId,
        is_submitted: auth.session.isSubmitted,
        submitted_at: auth.session.submittedAt,
      },
      items,
      responses,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load evaluation items." },
      { status: 500 }
    );
  }
}
