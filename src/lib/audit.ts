import "server-only";
import { getSupabaseAdmin } from "./supabase-admin";

export async function writeAuditLog(params: {
  actorUserPk: string | null;
  actorUserId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from("admin_audit_logs").insert({
      actor_user_pk: params.actorUserPk,
      actor_user_id: params.actorUserId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Audit write failure should not crash the main request after data mutation
    console.error("[audit] Failed to write audit log:", params.action);
  }
}
