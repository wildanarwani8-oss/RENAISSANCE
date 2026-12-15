-- Prevent future public application tables created by the postgres migration
-- role from inheriting broad grants to Supabase API roles.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
