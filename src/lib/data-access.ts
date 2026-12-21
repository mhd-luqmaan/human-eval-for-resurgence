import "server-only";
import { TOTAL_QUARTETS } from "./constants";
import { getSupabaseAdmin } from "./supabase-admin";
import type { AdminEvaluatorSummary, EvaluationItemDTO, EvaluationResponseDTO } from "./types";

export async function getAllEvaluationItems(): Promise<EvaluationItemDTO[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("evaluation_items")
    .select("sort_order, item_id, panel_file, task_type, subject_text, prompt_text, prompt_note")
    .order("sort_order", { ascending: true });

  if (error) throw new Error(`Failed to load evaluation items: ${error.message}`);
  return (data || []) as EvaluationItemDTO[];
}

export async function getEvaluatorResponses(evaluatorProfileId: string): Promise<EvaluationResponseDTO[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("evaluation_responses")
    .select(
      "id, evaluator_id, item_id, a_vg_style_0_3, b_vg_style_0_3, c_vg_style_0_3, d_vg_style_0_3, a_subject_0_3, b_subject_0_3, c_subject_0_3, d_subject_0_3, a_artifacts_0_3, b_artifacts_0_3, c_artifacts_0_3, d_artifacts_0_3, most_vg_panel, notes, is_complete, deleted_at, updated_at"
    )
    .eq("evaluator_id", evaluatorProfileId)
    .is("deleted_at", null);

  if (error) throw new Error(`Failed to load evaluator responses: ${error.message}`);
  return (data || []) as EvaluationResponseDTO[];
}

export async function getAdminEvaluatorSummaries(): Promise<AdminEvaluatorSummary[]> {
  const supabase = getSupabaseAdmin();

  const [profilesRes, responsesRes, itemsCountRes] = await Promise.all([
    supabase
      .from("evaluator_profiles")
      .select(
        "id, user_pk, rater_id, is_submitted, submitted_at, reopened_at, last_activity_at, created_at, users!evaluator_profiles_user_pk_fkey!inner(id, full_name, user_id, is_active, last_login_at)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("evaluation_responses")
      .select("evaluator_id, is_complete")
      .is("deleted_at", null),
    supabase.from("evaluation_items").select("id", { count: "exact", head: true }),
  ]);

  if (profilesRes.error) throw new Error(`Failed to load evaluator profiles: ${profilesRes.error.message}`);
  if (responsesRes.error) throw new Error(`Failed to load responses summary: ${responsesRes.error.message}`);

  const totalItems = itemsCountRes.count && itemsCountRes.count > 0 ? itemsCountRes.count : TOTAL_QUARTETS;

  const counts = new Map<string, { complete: number; touched: number }>();
  for (const r of responsesRes.data || []) {
    const cur = counts.get(r.evaluator_id) || { complete: 0, touched: 0 };
    cur.touched++;
    if (r.is_complete) cur.complete++;
    counts.set(r.evaluator_id, cur);
  }

  return (profilesRes.data || []).map((row) => {
    const u = (Array.isArray(row.users) ? row.users[0] : row.users) as {
      id: string;
      full_name: string;
      user_id: string;
      is_active: boolean;
      last_login_at: string | null;
    };
    const c = counts.get(row.id) || { complete: 0, touched: 0 };
    const pct = totalItems > 0 ? Math.round((c.complete / totalItems) * 100) : 0;
    return {
      profile_id: row.id,
      user_pk: row.user_pk,
      full_name: u.full_name,
      user_id: u.user_id,
      rater_id: row.rater_id,
      is_active: Boolean(u.is_active),
      is_submitted: Boolean(row.is_submitted),
      submitted_at: row.submitted_at,
      reopened_at: row.reopened_at,
      last_activity_at: row.last_activity_at,
      last_login_at: u.last_login_at,
      created_at: row.created_at,
      completed_quartets: c.complete,
      in_progress_quartets: Math.max(0, c.touched - c.complete),
      total_quartets: totalItems,
      completion_pct: pct,
    };
  });
}
