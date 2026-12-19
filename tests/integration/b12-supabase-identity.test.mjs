import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseIdentityAdapter } from "../../src/modules/identity/supabase.ts";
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
  assert.match(auth, /areJwtTimeClaimsWithinClockSkew\(times\.iat, times\.exp, trustedServerTime\(\)\)/);
  assert.match(auth, /nowEpochSeconds\?: \(\) => number/);
});

test("session cookies are HttpOnly, SameSite=Lax, scoped to root and Secure in production", () => {
  assert.match(auth, /HttpOnly; SameSite=Lax; Path=\//);
  assert.match(auth, /NODE_ENV === "production" \? "; Secure"/);
  assert.match(auth, /lyceum_refresh/);
});

test("session endpoints support login, refresh and logout without caching", () => {
  assert.match(session, /signInWithPassword/);
  assert.match(session, /refreshSession/);
  assert.match(session, /revokeSession/);
  assert.match(session, /Cache-Control", "private, no-store"/);
  assert.match(session, /origin !== new URL\(request.url\)\.origin/);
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


test("Supabase verifier enforces injected clock skew with a mock provider", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  process.env.SUPABASE_URL = "https://supabase.example.test";
  process.env.SUPABASE_PUBLISHABLE_KEY = "test-public-key";
  const requestedUrls = [];
  globalThis.fetch = async (input) => {
    requestedUrls.push(String(input));
    return new Response(JSON.stringify({
      id: "123e4567-e89b-42d3-a456-426614174000",
      email: "mock@example.test",
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const makeRequest = (claims) => {
    const payload = Buffer.from(JSON.stringify({
      ...claims,
      iss: "https://supabase.example.test/auth/v1",
      aud: "authenticated",
    })).toString("base64url");
    const token = "mock." + payload + ".signature";
    return new Request("https://renaissance.example.test/api/v1/learning/progress", {
      headers: { Authorization: "Bearer " + token },
    });
  };

  try {
    const adapter = createSupabaseIdentityAdapter({ nowEpochSeconds: () => 1_000 });
    const validOlderToken = await adapter.sessions.verify(makeRequest({ iat: 900, exp: 1_600 }));
    assert.equal(validOlderToken?.id, "123e4567-e89b-42d3-a456-426614174000");

    const futureBoundary = await adapter.sessions.verify(makeRequest({ iat: 1_060, exp: 1_600 }));
    assert.equal(futureBoundary?.id, "123e4567-e89b-42d3-a456-426614174000");

    const tooFarFuture = await adapter.sessions.verify(makeRequest({ iat: 1_061, exp: 1_600 }));
    assert.equal(tooFarFuture, null);

    const expiredBeyondTolerance = await adapter.sessions.verify(makeRequest({ iat: 900, exp: 940 }));
    assert.equal(expiredBeyondTolerance, null);

    const expiryWithinTolerance = await adapter.sessions.verify(makeRequest({ iat: 900, exp: 941 }));
    assert.equal(expiryWithinTolerance?.id, "123e4567-e89b-42d3-a456-426614174000");

    assert.ok(requestedUrls.every((url) => url === "https://supabase.example.test/auth/v1/user"));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
    else process.env.SUPABASE_PUBLISHABLE_KEY = originalKey;
  }
});
