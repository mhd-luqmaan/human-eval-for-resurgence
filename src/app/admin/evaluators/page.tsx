import { redirect } from "next/navigation";
import { AdminEvaluatorsClient } from "@/components/AdminEvaluatorsClient";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminEvaluatorSummaries } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function AdminEvaluatorsPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  const evaluators = await getAdminEvaluatorSummaries();

  return (
    <AdminShell adminName={session.fullName} adminUserId={session.userId}>
      <AdminEvaluatorsClient initialEvaluators={evaluators} />
    </AdminShell>
  );
}
