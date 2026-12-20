import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../src/", import.meta.url);
async function source(path) { return readFile(new URL(path, root), "utf8"); }

test("login exposes an accessible password visibility toggle and recovery link", async () => {
  const form = await source("app/login/login-form.tsx");
  assert.match(form, /type=\{visible \? "text" : "password"\}/);
  assert.match(form, /aria-pressed=\{visible\}/);
  assert.match(form, /href="\/forgot-password"/);
});

test("recovery request uses a generic response and does not reveal account existence", async () => {
  const route = await source("app/api/v1/password/recovery/route.ts");
  assert.match(route, /requestPasswordRecovery\(email, redirectTo\)/);
  assert.match(route, /Jika email terdaftar, tautan pemulihan akan dikirim/);
  assert.doesNotMatch(route, /user not found|email tidak terdaftar/i);
});

test("password update requires an allowed origin, a verified token, and a minimum password length", async () => {
  const route = await source("app/api/v1/password/update/route.ts");
  const identity = await source("modules/identity/supabase.ts");
  assert.match(route, /allowedOrigin\(request\.headers\.get\("origin"\)\)/);
  assert.match(route, /password\.length < 12/);
  assert.match(identity, /verifySupabaseAccessToken\(accessToken\)/);
  assert.match(identity, /auth\/v1\/user/);
});
