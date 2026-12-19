import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const auth = read("../../src/modules/identity/supabase.ts");
const session = read("../../src/app/api/v1/session/route.ts");
const progress = read("../../src/app/api/v1/learning/progress/route.ts");
const migration = read("../../src/db/migrations/0001_learning_progress.sql");
const health = read("../../src/app/api/v1/health/route.ts");

test("Supabase adapter verifies sessions against Auth user endpoint and checks JWT issuer/audience", () => {
  assert.match(auth, /\/auth\/v1\/user/);
  assert.match(auth, /times\.iss !== \`\$\{url\}\/auth\/v1\`/);
  assert.match(auth, /times\.aud !== "authenticated"/);
  assert.match(auth, /times\.exp <= Math\.floor\(Date\.now\(\) \/ 1000\)/);
});


test("identity adapter remains fail-closed for HIGH-risk actions without verified MFA assurance", () => {
  assert.match(auth, /assuranceLevel: "standard"/);
  assert.match(auth, /mfaVerified: false/);
});

test("session cookies are HttpOnly, SameSite=Lax, scoped to root and Secure in production", () => {
  assert.match(auth, /HttpOnly; SameSite=Lax; Path=\//);
  assert.match(auth, /NODE_ENV === "production" \? "; Secure"/);
  assert.match(auth, /lyceum_refresh/);
});

test("session GET is read-only and browser login requires an explicit Origin allowlist", () => {
  const getHandler = session.split("export async function GET")[1]?.split("export async function POST")[0] ?? "";
  assert.doesNotMatch(getHandler, /refreshSession|Set-Cookie|sessionCookies/);
  assert.match(session, /AUTH_ALLOWED_ORIGINS/);
  assert.match(session, /!isAllowedBrowserOrigin\(request\.headers\.get\("origin"\)\)/);
  const deleteHandler = session.split("export async function DELETE")[1] ?? "";
  assert.match(deleteHandler, /!isAllowedBrowserOrigin\(request\.headers\.get\("origin"\)\)/);
  assert.match(session, /signInWithPassword/);
  assert.match(session, /Cache-Control", "private, no-store"/);
});

test("provider logout outcome is explicit and local logout always clears cookies", () => {
  assert.match(auth, /"CONFIRMED" \| "REJECTED" \| "UNAVAILABLE"/);
  assert.match(auth, /if \(response\.ok\) return "CONFIRMED"/);
  assert.match(auth, /return "UNAVAILABLE"/);
  assert.match(session, /"NOT_ATTEMPTED"/);
  assert.match(session, /providerRevocation/);
  assert.match(session, /clearSessionCookies\(\)/);
});

test("learning progress uses the verified Supabase identity adapter", () => {
  assert.match(progress, /createSupabaseIdentityAdapter\(\)\.sessions/);
});

test("database migration creates internal users before progress and enables RLS", () => {
  assert.ok(migration.indexOf("CREATE TABLE IF NOT EXISTS public.users") < migration.indexOf("CREATE TABLE IF NOT EXISTS public.learning_progress"));
  assert.match(migration, /REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
  assert.match(migration, /CREATE TRIGGER on_auth_user_created_lyceum/);
  assert.match(migration, /FROM auth\.users/);
  assert.match(migration, /CREATE SCHEMA IF NOT EXISTS private/);
  assert.match(migration, /ALTER TABLE public\.users ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /ALTER TABLE public\.learning_progress ENABLE ROW LEVEL SECURITY/);
});

test("health reports Supabase identity configuration instead of the placeholder provider", () => {
  assert.match(health, /SUPABASE_URL && process\.env\.SUPABASE_PUBLISHABLE_KEY/);
});
