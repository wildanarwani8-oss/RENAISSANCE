-- B12 security hardening: public API roles must not have direct table privileges.
-- Access remains server-owned until explicit, ownership-scoped RLS policies are designed.
REVOKE ALL PRIVILEGES ON TABLE
  public.users,
  public.organizations,
  public.organization_memberships,
  public.audit_events,
  public.learning_progress
FROM PUBLIC, anon, authenticated;

-- Prevent future application tables created by either migration owner from
-- inheriting Supabase's broad default grants to public API roles.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
