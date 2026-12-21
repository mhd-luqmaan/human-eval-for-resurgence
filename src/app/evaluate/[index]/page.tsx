import { redirect } from "next/navigation";
import { EvaluationWorkbench } from "@/components/EvaluationWorkbench";
import { getCurrentSession } from "@/lib/auth";
import { getAllEvaluationItems, getEvaluatorResponses } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function EvaluateIndexPage({
  params,
}: {
  params: Promise<{ index: string }>;
}) {
  const session = await getCurrentSession();
  if (!session || session.role !== "evaluator" || !session.evaluatorProfileId) {
    redirect("/login");
  }

  const { index: indexStr } = await params;
  const parsedIndex = Number.parseInt(indexStr, 10);
  const safeIndex = Number.isFinite(parsedIndex) && parsedIndex >= 1 ? parsedIndex : 1;

  const [items, responses] = await Promise.all([
    getAllEvaluationItems(),
    getEvaluatorResponses(session.evaluatorProfileId),
  ]);

  return (
    <EvaluationWorkbench
      fullName={session.fullName}
      isSubmitted={session.isSubmitted}
      initialIndex={safeIndex}
      items={items}
      initialResponses={responses}
    />
  );
}
