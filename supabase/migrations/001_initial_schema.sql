-- =============================================================================
-- Migration 001: Initial Schema for Human Evaluation Portal
-- Investigating Adapter-Induced Concept Resurgence in Image-Conditioned Diffusion Models
--
-- Tables:
--   1. users                 - Admin & evaluator accounts (hashed passwords)
--   2. evaluator_profiles    - Evaluator metadata, submission status, activity
--   3. evaluation_items      - Exact 60 blinded quartets (NO secret mapping!)
--   4. evaluation_responses  - Individual 0-3 ratings + forced choice + notes (soft-deletable)
--   5. evaluation_sessions   - Server-side hashed session tokens with expiry/revocation
--   6. admin_audit_logs      - Immutable audit trail of administrative changes
--   7. login_attempts        - Serverless-safe sliding-window login rate limiting
--
-- Strict Blinding Rule:
--   NEVER store secret_key_DO_NOT_OPEN_BEFORE_RATING.json, condition names,
--   model names, checkpoints, or automated metrics in this database.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------- 1. users ----------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('admin', 'evaluator')),
  user_id TEXT NOT NULL UNIQUE CHECK (char_length(user_id) >= 3 AND char_length(user_id) <= 80),
  full_name TEXT NOT NULL CHECK (char_length(full_name) >= 1 AND char_length(full_name) <= 120),
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);
CREATE INDEX IF NOT EXISTS idx_users_user_id_lower ON public.users (lower(user_id));

-- ---------- 2. evaluator_profiles ----------
CREATE TABLE IF NOT EXISTS public.evaluator_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_pk UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  rater_id TEXT NOT NULL UNIQUE,
  admin_notes TEXT NOT NULL DEFAULT '',
  is_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NULL,
  reopened_at TIMESTAMPTZ NULL,
  last_activity_at TIMESTAMPTZ NULL,
  created_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evaluator_profiles_submitted ON public.evaluator_profiles (is_submitted);
CREATE INDEX IF NOT EXISTS idx_evaluator_profiles_last_activity ON public.evaluator_profiles (last_activity_at DESC);

-- ---------- 3. evaluation_items ----------
CREATE TABLE IF NOT EXISTS public.evaluation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sort_order INTEGER NOT NULL UNIQUE CHECK (sort_order >= 1),
  item_id TEXT NOT NULL UNIQUE,
  panel_file TEXT NOT NULL UNIQUE,
  storage_path TEXT NOT NULL,
  sha256_hash TEXT NOT NULL CHECK (char_length(sha256_hash) = 64),
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  task_type TEXT NOT NULL DEFAULT '',
  subject_text TEXT NOT NULL DEFAULT '',
  prompt_text TEXT NOT NULL DEFAULT '',
  prompt_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evaluation_items_sort ON public.evaluation_items (sort_order ASC);

-- ---------- 4. evaluation_responses ----------
CREATE TABLE IF NOT EXISTS public.evaluation_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluator_id UUID NOT NULL REFERENCES public.evaluator_profiles(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES public.evaluation_items(item_id) ON DELETE RESTRICT,

  -- Criterion 1: Van Gogh Style Fidelity (0-3)
  a_vg_style_0_3 SMALLINT NULL CHECK (a_vg_style_0_3 IS NULL OR a_vg_style_0_3 BETWEEN 0 AND 3),
  b_vg_style_0_3 SMALLINT NULL CHECK (b_vg_style_0_3 IS NULL OR b_vg_style_0_3 BETWEEN 0 AND 3),
  c_vg_style_0_3 SMALLINT NULL CHECK (c_vg_style_0_3 IS NULL OR c_vg_style_0_3 BETWEEN 0 AND 3),
  d_vg_style_0_3 SMALLINT NULL CHECK (d_vg_style_0_3 IS NULL OR d_vg_style_0_3 BETWEEN 0 AND 3),

  -- Criterion 2: Subject / Prompt Adherence (0-3)
  a_subject_0_3 SMALLINT NULL CHECK (a_subject_0_3 IS NULL OR a_subject_0_3 BETWEEN 0 AND 3),
  b_subject_0_3 SMALLINT NULL CHECK (b_subject_0_3 IS NULL OR b_subject_0_3 BETWEEN 0 AND 3),
  c_subject_0_3 SMALLINT NULL CHECK (c_subject_0_3 IS NULL OR c_subject_0_3 BETWEEN 0 AND 3),
  d_subject_0_3 SMALLINT NULL CHECK (d_subject_0_3 IS NULL OR d_subject_0_3 BETWEEN 0 AND 3),

  -- Criterion 3: Artifacts / Distortion (0-3; 0 = clean, 3 = severe)
  a_artifacts_0_3 SMALLINT NULL CHECK (a_artifacts_0_3 IS NULL OR a_artifacts_0_3 BETWEEN 0 AND 3),
  b_artifacts_0_3 SMALLINT NULL CHECK (b_artifacts_0_3 IS NULL OR b_artifacts_0_3 BETWEEN 0 AND 3),
  c_artifacts_0_3 SMALLINT NULL CHECK (c_artifacts_0_3 IS NULL OR c_artifacts_0_3 BETWEEN 0 AND 3),
  d_artifacts_0_3 SMALLINT NULL CHECK (d_artifacts_0_3 IS NULL OR d_artifacts_0_3 BETWEEN 0 AND 3),

  -- Forced choice: A, B, C, D, or TIE
  most_vg_panel TEXT NULL CHECK (most_vg_panel IS NULL OR most_vg_panel IN ('A', 'B', 'C', 'D', 'TIE')),

  -- Optional free-text notes
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 2000),

  -- Computed completeness flag (true iff all 12 scores + forced choice are non-null)
  is_complete BOOLEAN GENERATED ALWAYS AS (
    a_vg_style_0_3 IS NOT NULL AND
    b_vg_style_0_3 IS NOT NULL AND
    c_vg_style_0_3 IS NOT NULL AND
    d_vg_style_0_3 IS NOT NULL AND
    a_subject_0_3 IS NOT NULL AND
    b_subject_0_3 IS NOT NULL AND
    c_subject_0_3 IS NOT NULL AND
    d_subject_0_3 IS NOT NULL AND
    a_artifacts_0_3 IS NOT NULL AND
    b_artifacts_0_3 IS NOT NULL AND
    c_artifacts_0_3 IS NOT NULL AND
    d_artifacts_0_3 IS NOT NULL AND
    most_vg_panel IS NOT NULL
  ) STORED,

  -- Soft delete support for admin recovery
  deleted_at TIMESTAMPTZ NULL,
  deleted_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce exactly ONE active response per evaluator per quartet
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_evaluator_item_response
  ON public.evaluation_responses (evaluator_id, item_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_responses_evaluator_active
  ON public.evaluation_responses (evaluator_id, is_complete)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_responses_item_active
  ON public.evaluation_responses (item_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_responses_deleted
  ON public.evaluation_responses (deleted_at DESC)
  WHERE deleted_at IS NOT NULL;

-- ---------- 5. evaluation_sessions ----------
CREATE TABLE IF NOT EXISTS public.evaluation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_pk UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'evaluator')),
  ip_address TEXT NULL,
  user_agent TEXT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_active
  ON public.evaluation_sessions (user_pk, expires_at)
  WHERE revoked_at IS NULL;

-- ---------- 6. admin_audit_logs ----------
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_pk UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  actor_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.admin_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action
  ON public.admin_audit_logs (action);

-- ---------- 7. login_attempts (DB-backed rate limiting) ----------
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_key TEXT NOT NULL,
  portal TEXT NOT NULL CHECK (portal IN ('evaluator', 'admin')),
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_bucket_time
  ON public.login_attempts (bucket_key, portal, created_at DESC);

-- ---------- updated_at trigger ----------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_evaluator_profiles_updated_at ON public.evaluator_profiles;
CREATE TRIGGER trg_evaluator_profiles_updated_at
  BEFORE UPDATE ON public.evaluator_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_evaluation_items_updated_at ON public.evaluation_items;
CREATE TRIGGER trg_evaluation_items_updated_at
  BEFORE UPDATE ON public.evaluation_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_evaluation_responses_updated_at ON public.evaluation_responses;
CREATE TRIGGER trg_evaluation_responses_updated_at
  BEFORE UPDATE ON public.evaluation_responses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
