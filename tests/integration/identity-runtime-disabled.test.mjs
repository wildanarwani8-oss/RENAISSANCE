import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isIdentityRuntimeEnabled } from "../../src/modules/identity/activation.ts";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("identity runtime is disabled unless the explicit opt-in is present", () => {
  const previous = process.env.RENAISSANCE_IDENTITY_RUNTIME;
  delete process.env.RENAISSANCE_IDENTITY_RUNTIME;
  assert.equal(isIdentityRuntimeEnabled(), false);
  process.env.RENAISSANCE_IDENTITY_RUNTIME = "enabled";
  assert.equal(isIdentityRuntimeEnabled(), true);
  if (previous === undefined) delete process.env.RENAISSANCE_IDENTITY_RUNTIME;
  else process.env.RENAISSANCE_IDENTITY_RUNTIME = previous;
});

test("session endpoints short-circuit before any provider or token operation", async () => {
  const source = await read("../../src/app/api/v1/session/route.ts");
  for (const method of ["GET", "POST", "DELETE"]) {
    const start = source.indexOf(`export async function ${method}(`);
    const end = source.indexOf("\n}", start);
    assert.ok(start >= 0 && end > start);
    const body = source.slice(start, end);
    assert.ok(body.indexOf("if (!isIdentityRuntimeEnabled()) return identityDisabled();") >= 0);
  }
});

test("login UI and learning-progress synchronization remain disabled by default", async () => {
  const login = await read("../../src/app/login/page.tsx");
  const progress = await read("../../src/app/api/v1/learning/progress/route.ts");
  assert.ok(login.includes("if (!isIdentityRuntimeEnabled())"));
  assert.ok(progress.includes("if (!isIdentityRuntimeEnabled()) return disabled();"));
  assert.equal((progress.match(/if \(!isIdentityRuntimeEnabled\(\)\) return disabled\(\);/g) ?? []).length, 2);
});
