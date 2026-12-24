import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const auth = read("../../src/modules/identity/supabase.ts");
const session = read("../../src/app/api/v1/session/route.ts");
const progress = read("../../src/app/api/v1/learning/progress/route.ts");
const migration = read("../../src/db/migrations/0001_learning_progress.sql");
const health = read("../../src/app/api/v1/health/route.ts");
test("Supabase adapter validates the provider user before trusting JWT claims", () => {
  assert.match(auth, /\/auth\/v1\/user/);
  assert.match(auth, /getVerifiedUser\(accessToken\)/);
  assert.match(auth, /const issuer=/);
  assert.match(auth, /claims\.iss!==issuer/);
  assert.match(auth, /audienceMatches/);
  assert.match(auth, /claims\.sub!==user\.id/);
  assert.match(auth, /claims\.exp<=now/);
  assert.match(auth, /claims\.iat>now/);
  assert.match(auth, /local decode is not signature verification/);
});
test("HIGH assurance requires current AAL2 and a recent latest TOTP method", () => {
  assert.match(auth, /claims\.aal !== "aal2"/); assert.match(auth, /latestMethod\?\.method !== "totp"/);
  assert.match(auth, /HIGH_ASSURANCE_MAX_AGE_SECONDS = 5 \* 60/); assert.match(auth, /nowSeconds - timestamp <= HIGH_ASSURANCE_MAX_AGE_SECONDS/);
  assert.match(auth, /assuranceLevel: mfaVerified \? "high" : "standard"/); assert.match(auth, /mfaVerified/);
});
test("session cookies are HttpOnly, SameSite=Lax, scoped to root and Secure in production", () => {
  assert.match(auth, /HttpOnly; SameSite=Lax; Path=\//); assert.match(auth, /NODE_ENV === "production" \? "; Secure"/); assert.match(auth, /lyceum_session/); assert.doesNotMatch(auth, /lyceum_access|lyceum_refresh/);
});
test("session GET uses fenced refresh without exposing token cookies; browser login requires Origin allowlist", () => {
  const getHandler = session.split("export async function GET")[1]?.split("export async function POST")[0] ?? "";
  assert.match(getHandler, /refreshSession/); assert.doesNotMatch(getHandler, /Set-Cookie|sessionCookies/); assert.match(session, /AUTH_ALLOWED_ORIGINS/);
  assert.match(session, /!isAllowedBrowserOrigin\(request\.headers\.get\("origin"\)\)/);
  const deleteHandler = session.split("export async function DELETE")[1] ?? "";
  assert.match(deleteHandler, /!isAllowedBrowserOrigin\(request\.headers\.get\("origin"\)\)/);
  assert.match(session, /signInWithPassword/); assert.ok(session.includes('import { noStore } from "@/shared/api/no-store"'));
  assert.match(session, /new Response\(null,\{status:303,headers:\{Location:/);
  assert.doesNotMatch(session, /Response\.redirect\(new URL\("\/learn"/);
  assert.match(session, /\[auth\.login_failed\]/);
  assert.match(session, /requestId,stage,code:safeLoginErrorCode\(error\),databaseCode:safeDatabaseErrorCode\(error\)/);
  assert.match(session, /function safeRuntimeErrorDetails\(error: unknown\)/);
  assert.match(session, /runtimeErrorName: current\?\.name/);
  assert.match(session, /runtimeErrorSyscall: current\?\.syscall/);
  assert.match(session, /runtimeErrorErrno: current\?\.errno/);
  assert.match(session, /runtimeCauseCode: cause\?\.code/);
  assert.match(session, /runtimeCauseSyscall: cause\?\.syscall/);
  assert.match(session, /async function safeRuntimeResourceDetails\(\)/);
  assert.match(session, /runtimeOpenFileDescriptorCount/);
  assert.match(session, /runtimeActiveResourceCount/);
  assert.match(session, /runtimeNodeVersion: process\.version/);
  assert.match(session, /\.\.\.runtimeResources/);
  assert.match(session, /\.\.\.safeRuntimeErrorDetails\(error\)/);
  assert.match(session, /function safeDatabaseErrorCode\(error: unknown\): string \| null/);
  assert.match(session, /\^\[0-9A-Z\]\{5\}\$/);
  assert.match(session, /const SAFE_LOGIN_ERROR_CODES = new Set/);
  assert.doesNotMatch(session, /console\.error\([^\n]*(email|password|token|headers|body)/i);
  assert.match(session, /"UNCLASSIFIED"/);
  const noStore = read("../../src/shared/api/no-store.ts");
  assert.match(noStore, /new Headers\(response\.headers\)/);
  assert.match(noStore, /headers\.set\("Cache-Control", "private, no-store"\)/);
});
test("session CSRF token is HMAC-bound to the opaque app credential and checked on logout", () => {
  assert.match(auth, /AUTH_CSRF_SECRET/); assert.match(auth, /createHmac\("sha256", csrfSecret\(\)\)/);
  assert.match(auth, /timingSafeEqual/); assert.match(auth, /lyceum_csrf/); assert.match(auth, /SameSite=Strict; Path=\//);
  assert.match(auth, /x-csrf-token/); assert.match(session, /!isValidApplicationSessionCsrf\(request\)/);
  assert.match(auth, /AUTH_CSRF_SECRET must contain at least 32 bytes/);
});
test("provider logout outcome is explicit and local logout always clears cookies", () => {
  assert.match(auth, /"CONFIRMED" \| "REJECTED" \| "UNAVAILABLE"/); assert.match(auth, /if \(response.ok\) return "CONFIRMED"/);
  assert.match(auth, /\/auth\/v1\/logout\?scope=local/); assert.match(auth, /return "UNAVAILABLE"/);
  assert.match(session, /"NOT_ATTEMPTED"/); assert.match(session, /providerRevocation/); assert.match(session, /clearApplicationSessionCookies\(\)/);
});
test("learning progress uses the verified Supabase identity adapter", () => { assert.match(progress, /createSupabaseIdentityAdapter\(\)\.sessions/); });
test("database migration creates internal users before progress and enables RLS", () => {
  assert.ok(migration.indexOf("CREATE TABLE IF NOT EXISTS public.users") < migration.indexOf("CREATE TABLE IF NOT EXISTS public.learning_progress"));
  assert.match(migration, /REFERENCES auth\.users\(id\) ON DELETE CASCADE/); assert.match(migration, /CREATE TRIGGER on_auth_user_created_lyceum/);
  assert.match(migration, /FROM auth\.users/); assert.match(migration, /CREATE SCHEMA IF NOT EXISTS private/);
  assert.match(migration, /ALTER TABLE public\.users ENABLE ROW LEVEL SECURITY/); assert.match(migration, /ALTER TABLE public\.learning_progress ENABLE ROW LEVEL SECURITY/);
});
test("health reports Supabase identity configuration instead of the placeholder provider", () => { assert.match(health, /process\.env\.SUPABASE_URL\s*&&\s*process\.env\.SUPABASE_PUBLISHABLE_KEY/); });
test("health performs a read-only database probe and does not expose connection errors", () => {
  assert.match(health, /probeDatabase\(\)/);
  assert.match(health, /data = "connected"/);
  assert.match(health, /data = "unavailable"/);
  assert.match(health, /status = "degraded"/);
  assert.doesNotMatch(health, /error\.message/);
});


test("application login binds provider identity to an active internal user and persists an opaque session", () => {
  const store = read("../../src/modules/identity/postgres-session-store.ts");
  assert.match(session, /resolveInternalUserId\("supabase-auth"/);
  assert.match(session, /createApplicationSession/);
  assert.match(session, /readApplicationSession/);
  assert.match(session, /revokeApplicationSession/);
  assert.match(store, /randomBytes\(32\)/);
  assert.match(store, /SESSION_LOOKUP_PEPPER/);
  assert.match(store, /SESSION_TOKEN_ENCRYPTION_KEY/);
  assert.match(store, /AES-256-GCM/i);
  assert.match(store, /identity_issuer/);
  assert.match(store, /status='active'/);
});
test("D07 database session migration stores digests and encrypted tokens with expiry and terminal revocation", () => {
  const migration = read("../../src/db/migrations/0004_identity_sessions.sql");
  const store = read("../../src/modules/identity/postgres-session-store.ts");
  assert.match(migration, /identity_issuer SET DEFAULT 'supabase-auth'/);
  assert.match(migration, /credential_digest text NOT NULL UNIQUE/);
  assert.match(migration, /refresh_token_digest text NOT NULL/);
  assert.match(migration, /token_ciphertext text NOT NULL/);
  assert.match(store, /interval '30 minutes'/);
  assert.match(migration, /refresh_state IN/);
  assert.match(migration, /status IN \('active','revoked'\)/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE identity_sessions FROM PUBLIC/);
});
