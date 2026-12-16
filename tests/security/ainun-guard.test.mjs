import test from "node:test";
import assert from "node:assert/strict";
import { authorizeToolInvocation } from "../../src/modules/ainun/guard.ts";

const now = new Date("2026-12-15T15:00:00.000Z");
const invocation = {
  runId: "run-1",
  agentId: "ainun-core",
  toolId: "repository.read",
  action: "get_file",
  resource: "docs/architecture/README.md",
  requestId: "req-1",
};
const grant = {
  agentId: "ainun-core",
  expiresAt: "2026-12-16T00:00:00.000Z",
  capabilities: [{
    toolId: "repository.read",
    actions: ["get_file"],
    resourcePatterns: ["docs/architecture/README.md"],
    risk: "read",
  }],
};
const approval = {
  approvalId: "approval-1",
  status: "approved",
  approverSubject: "ceo-1",
  approverRole: "ceo",
  invocation,
  expiresAt: "2026-12-15T16:00:00.000Z",
};

test("read-only calls pass with a matching unexpired capability", () => {
  assert.deepEqual(authorizeToolInvocation(invocation, grant, null, now), {
    allowed: true,
    reason: "authorized",
  });
});

test("missing capability is denied", () => {
  assert.equal(authorizeToolInvocation(invocation, null, null, now).reason, "capability_missing");
});

test("expired grants are denied", () => {
  const expired = { ...grant, expiresAt: "2026-12-15T14:59:59.000Z" };
  assert.equal(authorizeToolInvocation(invocation, expired, null, now).reason, "grant_expired");
});

test("write and external-risk calls require explicit CEO approval", () => {
  const writeGrant = {
    ...grant,
    capabilities: [{ ...grant.capabilities[0], risk: "write" }],
  };
  assert.equal(authorizeToolInvocation(invocation, writeGrant, null, now).reason, "approval_required");
  assert.equal(authorizeToolInvocation(invocation, writeGrant, approval, now).allowed, true);
});

test("approval cannot be reused for a different action or resource", () => {
  const writeGrant = {
    ...grant,
    capabilities: [{ ...grant.capabilities[0], risk: "write" }],
  };
  const mismatched = { ...approval, invocation: { ...invocation, action: "delete_file" } };
  assert.equal(authorizeToolInvocation(invocation, writeGrant, mismatched, now).reason, "approval_invalid");
});

test("non-CEO, expired, and rejected approvals are denied", () => {
  const writeGrant = {
    ...grant,
    capabilities: [{ ...grant.capabilities[0], risk: "write" }],
  };
  assert.equal(authorizeToolInvocation(invocation, writeGrant, {
    ...approval, approverRole: "other",
  }, now).reason, "approval_invalid");
  assert.equal(authorizeToolInvocation(invocation, writeGrant, {
    ...approval, expiresAt: "2026-12-15T14:00:00.000Z",
  }, now).reason, "approval_invalid");
  assert.equal(authorizeToolInvocation(invocation, writeGrant, {
    ...approval, status: "rejected",
  }, now).reason, "approval_rejected");
});
