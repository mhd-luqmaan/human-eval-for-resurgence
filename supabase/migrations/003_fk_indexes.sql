-- Migration 003: Covering indexes for foreign keys (Supabase Performance Advisor)
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_user_pk
  ON public.admin_audit_logs (actor_user_pk);

CREATE INDEX IF NOT EXISTS idx_evaluation_responses_deleted_by
  ON public.evaluation_responses (deleted_by)
  WHERE deleted_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_evaluator_profiles_created_by
  ON public.evaluator_profiles (created_by)
  WHERE created_by IS NOT NULL;
