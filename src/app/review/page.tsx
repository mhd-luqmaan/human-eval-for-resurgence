import { redirect } from "next/navigation";
import { ReviewClient } from "@/components/ReviewClient";
import { getCurrentSession } from "@/lib/auth";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "evaluator" || !session.evaluatorProfileId) {
    redirect("/login");
  }

  const [items, responses] = await Promise.all([
    getAllEvaluationItems(),
    getEvaluatorResponses(session.evaluatorProfileId),
  ]);

  return (
    <ReviewClient
      fullName={session.fullName}
      initialIsSubmitted={session.isSubmitted}
      initialSubmittedAt={session.submittedAt}
      items={items}
      responses={responses}
    />
  );
}
