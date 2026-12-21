import { redirect } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { getCurrentSession } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    redirect("/admin/login");
  }

  const supabase = getSupabaseAdmin();
  const { data: logs } = await supabase
    .from("admin_audit_logs")
    .select("id, actor_user_id, action, target_type, target_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AdminShell adminName={session.fullName} adminUserId={session.userId}>
      <div className="space-y-6">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-navy-900">
            Administrative Audit Logs
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Chronological log of logins, evaluator account updates, response deletions/restorations,
            and dataset exports.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(logs || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  (logs || []).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-navy-900">
                        {log.actor_user_id}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded bg-navy-50 border border-navy-100 text-navy-800 font-medium">
                          {String(log.action).replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {log.target_type}
                        {log.target_id ? (
                          <span className="font-mono text-[11px] text-slate-400">
                            {" "}
                            ({String(log.target_id).slice(0, 12)})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                        {JSON.stringify(log.metadata || {})}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
