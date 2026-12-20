import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../../src/app/api/v1/diagnostics/database/route.ts", import.meta.url),
  "utf8",
);

test("runtime identity diagnostic remains read-only and branch restricted", () => {
  assert.match(route, /VERCEL_ENV === "preview"/);
  assert.match(route, /VERCEL_GIT_COMMIT_REF === DIAGNOSTIC_BRANCH/);
  assert.match(route, /export async function POST\(request: Request\)/);
  assert.match(route, /!isAuthorized\(request\) \|\| !isProtectedPreviewBranch\(\)/);
  assert.match(route, /read_only_runtime_identity/);
  assert.doesNotMatch(route, /\b(?:INSERT\s+INTO|UPDATE\s+\w+|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE)\b/i);
});

test("runtime identity response excludes connection credentials and raw host data", () => {
  assert.match(route, /databaseProjectMatchesConfiguredSupabase/);
  assert.match(route, /connectedRole: row\.connected_role/);
  assert.match(route, /sessionRole: row\.session_role/);
  assert.doesNotMatch(route, /connectionString\s*[:,]/);
  assert.doesNotMatch(route, /parsed\.host\s*[:,]/);
  assert.doesNotMatch(route, /parsed\.password/);
  assert.doesNotMatch(route, /DATABASE_URL\s*[:,]/);
});

test("least-privilege checks cover expected runtime access and denied privileges", () => {
  for (const field of [
    "is_runtime_member",
    "is_superuser",
    "bypasses_rls",
    "can_create_database_objects",
    "can_create_public_objects",
    "can_select_users",
    "can_select_identity_sessions",
    "can_insert_identity_sessions",
    "can_update_identity_sessions",
    "can_select_organizations",
  ]) {
    assert.ok(route.includes(field), `missing privilege assertion: ${field}`);
  }
  assert.match(route, /identityVerified:/);
});
