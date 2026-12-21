import { redirect } from "next/navigation";
import { AdminExportsClient } from "@/components/AdminExportsClient";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentSession } from "@/lib/auth";
import { getAdminEvaluatorSummaries } from "@/lib/data-access";

export const dynamic = "force-dynamic";

export default async function AdminExportsPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  const evaluators = await getAdminEvaluatorSummaries();

  return (
    <AdminShell adminName={session.fullName} adminUserId={session.userId}>
      <AdminExportsClient evaluators={evaluators} />
    </AdminShell>
  );
}
