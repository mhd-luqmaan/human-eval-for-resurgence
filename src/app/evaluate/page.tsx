import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function EvaluateRedirectPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "evaluator" || !session.evaluatorProfileId) {
    redirect("/login");
  }

  const [items, responses] = await Promise.all([
    getAllEvaluationItems(),
    getEvaluatorResponses(session.evaluatorProfileId),
  ]);

  const completeSet = new Set(responses.filter((r) => Boolean(r.is_complete)).map((r) => r.item_id));
  const firstIncomplete = items.find((i) => !completeSet.has(i.item_id));
  const target = firstIncomplete ? firstIncomplete.sort_order : 1;

  redirect(`/evaluate/${target}`);
}
