-- =============================================================================
-- Migration 002: Row-Level Security (RLS) & Private Storage Policies
--
-- Defense-in-depth:
--   All application queries run server-side using SUPABASE_SERVICE_ROLE_KEY
--   inside Next.js Route Handlers with explicit server-side RBAC + ownership checks.
--   Even if someone queries PostgREST directly with the public anon key,
--   ALL tables deny anonymous access completely.
-- =============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- Force RLS so table owners aren't accidentally bypassed outside service_role
ALTER TABLE public.users FORCE ROW LEVEL SECURITY;
ALTER TABLE public.evaluator_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_items FORCE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_responses FORCE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_sessions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts FORCE ROW LEVEL SECURITY;

-- Explicit revoke from anon & public roles on sensitive tables
REVOKE ALL ON TABLE public.users FROM anon, authenticated;
REVOKE ALL ON TABLE public.evaluator_profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_items FROM anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_responses FROM anon, authenticated;
REVOKE ALL ON TABLE public.evaluation_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.admin_audit_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.login_attempts FROM anon, authenticated;

-- Service role explicitly retains full privileges
GRANT ALL ON TABLE public.users TO service_role;
GRANT ALL ON TABLE public.evaluator_profiles TO service_role;
GRANT ALL ON TABLE public.evaluation_items TO service_role;
GRANT ALL ON TABLE public.evaluation_responses TO service_role;
GRANT ALL ON TABLE public.evaluation_sessions TO service_role;
GRANT ALL ON TABLE public.admin_audit_logs TO service_role;
GRANT ALL ON TABLE public.login_attempts TO service_role;

-- Create private storage bucket for the 60 blinded quartet PNGs (if not exists)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'eval-panels',
  'eval-panels',
  FALSE,
  10485760, -- 10 MB per PNG max
  ARRAY['image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  allowed_mime_types = ARRAY['image/png'];

-- Explicitly deny public/anon/authenticated direct reads on eval-panels bucket;
-- all image access goes through the authenticated Next.js /api/panels/[itemId] proxy
-- using SUPABASE_SERVICE_ROLE_KEY.
DROP POLICY IF EXISTS "deny_public_eval_panels" ON storage.objects;
CREATE POLICY "deny_public_eval_panels"
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (bucket_id <> 'eval-panels')
  WITH CHECK (bucket_id <> 'eval-panels');
