import type { MostVgChoice, ScoreValue } from "./constants";

export type UserRole = "admin" | "evaluator";

export interface SessionUser {
  userPk: string;
  userId: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  evaluatorProfileId: string | null;
  raterId: string | null;
  isSubmitted: boolean;
  submittedAt: string | null;
}

export interface EvaluationItemDTO {
  sort_order: number;
  item_id: string;
  panel_file: string;
  task_type: string;
  subject_text: string;
  prompt_text: string;
  prompt_note: string;
}

export interface EvaluationResponseDTO {
  id?: string;
  evaluator_id?: string;
  item_id: string;
  a_vg_style_0_3: ScoreValue | null;
  b_vg_style_0_3: ScoreValue | null;
  c_vg_style_0_3: ScoreValue | null;
  d_vg_style_0_3: ScoreValue | null;
  a_subject_0_3: ScoreValue | null;
  b_subject_0_3: ScoreValue | null;
  c_subject_0_3: ScoreValue | null;
  d_subject_0_3: ScoreValue | null;
  a_artifacts_0_3: ScoreValue | null;
  b_artifacts_0_3: ScoreValue | null;
  c_artifacts_0_3: ScoreValue | null;
  d_artifacts_0_3: ScoreValue | null;
  most_vg_panel: MostVgChoice | null;
  notes: string;
  is_complete?: boolean;
  deleted_at?: string | null;
  updated_at?: string | null;
}

export interface AdminEvaluatorSummary {
  profile_id: string;
  user_pk: string;
  full_name: string;
  user_id: string;
  rater_id: string;
  is_active: boolean;
  is_submitted: boolean;
  submitted_at: string | null;
  reopened_at: string | null;
  last_activity_at: string | null;
  last_login_at: string | null;
  created_at: string;
  completed_quartets: number;
  in_progress_quartets: number;
  total_quartets: number;
  completion_pct: number;
}
