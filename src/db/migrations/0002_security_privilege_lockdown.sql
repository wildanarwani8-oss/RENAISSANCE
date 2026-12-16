-- B12 security hardening: public API roles must not have direct table privileges.
-- Access remains server-owned until explicit, ownership-scoped RLS policies are designed.
REVOKE ALL PRIVILEGES ON TABLE
  public.users,
  public.organizations,
  public.organization_memberships,
  public.audit_events,
  public.learning_progress
FROM PUBLIC, anon, authenticated;
