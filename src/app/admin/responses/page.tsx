import { redirect } from "next/navigation";
import { AdminResponsesClient } from "@/components/AdminResponsesClient";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminResponsesPage({
  searchParams,
}: {
  searchParams: Promise<{ evaluator_id?: string }>;
}) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  const sp = await searchParams;
  const initialEvaluator = sp.evaluator_id || "";

  return (
    <AdminShell adminName={session.fullName} adminUserId={session.userId}>
      <AdminResponsesClient initialEvaluatorFilter={initialEvaluator} />
    </AdminShell>
  );
}
