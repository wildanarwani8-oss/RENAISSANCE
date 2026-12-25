import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const repository = readFileSync(
  new URL("../../src/modules/ainun/task-repository.ts", import.meta.url),
  "utf8",
);
const migration = readFileSync(
  new URL("../../src/db/migrations/0007_ainun_task_run_persistence.sql", import.meta.url),
  "utf8",
);
const schema = readFileSync(
  new URL("../../src/db/schema.ts", import.meta.url),
  "utf8",
);

test("task repository requires the authenticated actor as requester", () => {
  assert.doesNotMatch(repository, /input\.requestedBy/);
  assert.match(repository, /assertAinunActor\(actor\)/);
  assert.match(repository, /requestedBy: actor\.userId/);
  assert.match(repository, /input\.ownerId !== actor\.userId/);
  assert.match(repository, /withAinunUserContext\(actor/);
});

test("task repository excludes platform ownership from typed filters and guards untyped callers", () => {
  assert.match(repository, /ownerType\?: Exclude<AgentTaskOwnerType, "platform">/);
  assert.match(repository, /input\.ownerType !== "user" && input\.ownerType !== "organization"/);
  assert.match(repository, /requestedOwnerType === "platform"/);
  assert.match(repository, /AINUN_PLATFORM_TASK_ACCESS_UNAVAILABLE/);
});

test("task creation uses owner-scoped idempotency and checks the request fingerprint", () => {
  assert.match(repository, /onConflictDoNothing/);
  assert.match(repository, /agentTasks\.ownerType,[\s\S]*agentTasks\.ownerId,[\s\S]*agentTasks\.moduleId,[\s\S]*agentTasks\.idempotencyKey/);
  assert.match(repository, /existing\.requestFingerprint !== input\.requestFingerprint/);
});

test("task listing has bounded pagination and status updates are optimistic", () => {
  assert.match(repository, /limit > 100/);
  assert.match(repository, /eq\(agentTasks\.status, expectedStatus\)/);
  assert.match(repository, /AINUN_TASK_STATUS_CONFLICT/);
});

test("task status transitions do not allow reopening terminal tasks", () => {
  assert.match(repository, /succeeded: \[\]/);
  assert.match(repository, /failed: \[\]/);
  assert.match(repository, /cancelled: \[\]/);
});

test("task persistence schema defines idempotency and status constraints", () => {
  assert.match(schema, /export const agentTasks = pgTable/);
  assert.match(schema, /agent_tasks_idempotency_uq/);
  assert.match(schema, /agent_tasks_status_ck/);
  assert.match(schema, /export const agentRuns = pgTable/);
  assert.match(schema, /export const agentRunAttempts = pgTable/);
});

test("RLS policies and UPDATE policies are restricted to the runtime role", () => {
  assert.match(migration, /ALTER TABLE public\.agent_tasks ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /ALTER TABLE public\.agent_tasks FORCE ROW LEVEL SECURITY/);
  assert.match(migration, /ALTER TABLE public\.agent_runs FORCE ROW LEVEL SECURITY/);
  assert.match(migration, /ALTER TABLE public\.agent_run_attempts FORCE ROW LEVEL SECURITY/);
  assert.match(migration, /ON public\.agent_tasks FOR UPDATE TO renaissance_runtime/);
  assert.match(migration, /ON public\.agent_runs FOR UPDATE TO renaissance_runtime/);
  assert.match(migration, /ON public\.agent_run_attempts FOR UPDATE TO renaissance_runtime/);
});
