import test from "node:test";
import assert from "node:assert/strict";

import type {
  AgentRun,
  AgentRunStatus,
  AgentRuntime,
  AgentRuntimeResult,
  AgentTask,
} from "../../../src/modules/ainun/contracts";

const task = {
  id: "task-001",
  objective: "Run a contract test",
  requestedBy: "user-001",
  createdAt: "2026-12-23T00:00:00.000Z",
} satisfies AgentTask;

const run = {
  id: "run-001",
  taskId: task.id,
  agentId: "agent-001",
  status: "succeeded",
} satisfies AgentRun;

test("AgentRunStatus supports the defined lifecycle states", () => {
  const statuses: AgentRunStatus[] = [
    "queued",
    "running",
    "succeeded",
    "failed",
    "cancelled",
  ];

  assert.equal(statuses.length, 5);
});

test("AgentTask and AgentRun retain their required contract fields", () => {
  assert.equal(task.id, "task-001");
  assert.equal(run.taskId, task.id);
  assert.equal(run.status, "succeeded");
});

test("AgentRuntimeResult represents success", () => {
  const result = {
    ok: true,
    value: run,
  } satisfies AgentRuntimeResult<AgentRun>;

  assert.equal(result.ok, true);

  if (result.ok) {
    assert.equal(result.value.id, "run-001");
  }
});

test("AgentRuntimeResult represents a safe failure", () => {
  const result = {
    ok: false,
    error: {
      code: "provider_unavailable",
      message: "Runtime sementara tidak tersedia.",
      retryable: true,
      requestId: "request-001",
    },
  } satisfies AgentRuntimeResult<AgentRun>;

  assert.equal(result.ok, false);

  if (!result.ok) {
    assert.equal(result.error.code, "provider_unavailable");
    assert.equal(result.error.retryable, true);
  }
});

test("AgentRuntime implements run and cancel contracts", async () => {
  const runtime: AgentRuntime = {
    async run(input) {
      assert.equal(input.id, task.id);
      return { ok: true, value: run };
    },
    async cancel(runId, requestedBy) {
      assert.equal(runId, run.id);
      assert.equal(requestedBy, task.requestedBy);
    },
  };

  const result = await runtime.run(task);
  assert.equal(result.ok, true);

  await runtime.cancel(run.id, task.requestedBy);
});
