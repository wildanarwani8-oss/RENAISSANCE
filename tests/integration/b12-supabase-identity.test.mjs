import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const contracts = read("../../src/modules/identity/contracts.ts");
const runtime = read("../../src/modules/identity/runtime.ts");
const provider = read("../../src/modules/identity/provider.ts");
const auth = read("../../src/modules/identity/supabase.ts");
const session = read("../../src/app/api/v1/session/route.ts");
const progress = read("../../src/app/api/v1/learning/progress/route.ts");
const health = read("../../src/app/api/v1/health/route.ts");
const migration = read("../../src/db/migrations/0001_learning_progress.sql");

test("provider-neutral identity contract defines authentication and session lifecycle", () => {
  assert.match(contracts, /interface IdentityAuthentication/);
  assert.match(contracts, /authenticate\(credentials: PasswordCredentials\)/);
  assert.match(contracts, /refresh\(refreshToken: string\)/);
  assert.match(contracts, /revoke\(accessToken: string\)/);
});
test("identity runtime validates complete adapters and defaults to no provider", () => {
  assert.match(runtime, /identityProvider: IdentityProviderAdapter \| null = null/);
  assert.match(runtime, /INCOMPLETE_IDENTITY_PROVIDER_ADAPTER/);
});
test("Supabase is a compatibility adapter behind provider-neutral contract", () => {
  assert.match(provider, /createSupabaseIdentityAdapter/);
  assert.match(auth, /providerId: "supabase-auth-compat"/);
  assert.match(auth, /authentication:/);
  assert.match(auth, /\\/auth\\/v1\\/user/);
  assert.match(auth, /times\\.iss !== url \\+ "\\/auth\\/v1"/);
  assert.match(auth, /times\\.aud !== "authenticated"/);
  assert.match(auth, /times\\.exp <= Math\\.floor\\(Date\\.now\\(\\) \\/ 1000\\)/);
});
test("session route uses provider-neutral lifecycle, not provider-specific functions", () => {
  assert.match(session, /adapter\\.authentication\\.authenticate/);
  assert.match(session, /adapter\\.authentication\\.refresh/);
  assert.match(session, /adapter\\.authentication\\.revoke/);
  assert.doesNotMatch(session, /signInWithPassword|refreshSession|revokeSession|createSupabaseIdentityAdapter/);
  assert.match(session, /Cache-Control", "private, no-store"/);
  assert.match(session, /origin !== new URL\\(request.url\\)\\.origin/);
});
test("learning progress uses neutral verifier and fails closed without provider", () => {
  assert.match(progress, /getConfiguredIdentityProvider/);
  assert.match(progress, /verify: async \\(\\) => null/);
  assert.doesNotMatch(progress, /createSupabaseIdentityAdapter/);
});
test("health reports provider identity without exposing credentials", () => {
  assert.match(health, /getConfiguredIdentityProvider/);
  assert.match(health, /identityProvider: identityProvider\\?\\.providerId/);
  assert.doesNotMatch(health, /SUPABASE_PUBLISHABLE_KEY|SUPABASE_URL/);
});
test("session cookies remain HttpOnly, SameSite, root-scoped and Secure in production", () => {
  assert.match(auth, /HttpOnly; SameSite=Lax; Path=\\//);
  assert.match(auth, /NODE_ENV === "production" \\? "; Secure"/);
  assert.match(auth, /lyceum_refresh/);
});
test("database migration creates internal users before progress and enables RLS", () => {
  assert.ok(migration.indexOf("CREATE TABLE IF NOT EXISTS public.users") < migration.indexOf("CREATE TABLE IF NOT EXISTS public.learning_progress"));
  assert.match(migration, /REFERENCES auth\\.users\\(id\\) ON DELETE CASCADE/);
  assert.match(migration, /CREATE TRIGGER on_auth_user_created_lyceum/);
  assert.match(migration, /FROM auth\\.users/);
  assert.match(migration, /CREATE SCHEMA IF NOT EXISTS private/);
  assert.match(migration, /ALTER TABLE public\\.users ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /ALTER TABLE public\\.learning_progress ENABLE ROW LEVEL SECURITY/);
});
