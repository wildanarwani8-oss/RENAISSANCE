-- B12 Identity Provider & Database Activation
-- Fresh-project bootstrap for Supabase Auth identity mapping and learner progress.
-- Additive only. Apply only to the explicitly designated LYCEUM environment.
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  identity_issuer varchar(500) NOT NULL DEFAULT 'supabase-auth',
  identity_subject varchar(500) NOT NULL,
  email varchar(320),
  display_name varchar(160),
  status varchar(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_identity_issuer_subject_uq UNIQUE (identity_issuer, identity_subject)
);
ALTER TABLE public.users ALTER COLUMN identity_issuer SET DEFAULT 'supabase-auth';
CREATE INDEX IF NOT EXISTS users_status_idx ON public.users (status);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Auth-trigger function is isolated in a non-exposed schema and has no public execute grant.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
CREATE OR REPLACE FUNCTION private.handle_new_lyceum_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.users (id, identity_subject, email, display_name)
  VALUES (
    NEW.id,
    NEW.id::text,
    NEW.email,
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', '')
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email, updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.handle_new_lyceum_auth_user() FROM PUBLIC;
DROP TRIGGER IF EXISTS on_auth_user_created_lyceum ON auth.users;
CREATE TRIGGER on_auth_user_created_lyceum
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_lyceum_auth_user();

INSERT INTO public.users (id, identity_subject, email, display_name)
SELECT id, id::text, email, NULLIF(raw_user_meta_data ->> 'full_name', '')
FROM auth.users
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.learning_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  experience_id varchar(120) NOT NULL,
  current_step integer NOT NULL DEFAULT 0 CHECK (current_step >= 0),
  status varchar(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_progress_user_experience_uq UNIQUE (user_id, experience_id)
);
CREATE INDEX IF NOT EXISTS learning_progress_user_updated_idx ON public.learning_progress (user_id, updated_at);
CREATE INDEX IF NOT EXISTS learning_progress_experience_idx ON public.learning_progress (experience_id);
ALTER TABLE public.learning_progress ENABLE ROW LEVEL SECURITY;

-- The B5 baseline tables are also server-owned and must remain inaccessible
-- through public Data API roles until explicit, ownership-scoped policies exist.
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
