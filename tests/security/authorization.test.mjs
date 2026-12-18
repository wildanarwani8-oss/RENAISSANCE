import test from "node:test";
import assert from "node:assert/strict";
import { authorize } from "../../src/modules/authorization/policy.ts";

const principal = {
  id: "user-1",
  roles: ["educator"],
  attributes: { department: "science" },
  identity: {
    subject: "user-1",
    issuer: "test-provider",
    audience: "lyceum",
    issuedAt: 1,
    expiresAt: 9999999999,
    assuranceLevel: "standard",
    mfaVerified: false,
  },
};

test("authorization denies anonymous requests", () => {
  const result = authorize(null, "course:read", { type: "course", id: "c-1" }, []);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "unauthenticated");
});

test("authorization denies when no policy matches", () => {
  const result = authorize(principal, "course:publish", { type: "course", id: "c-1" }, []);
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "no_matching_policy");
});

test("RBAC and ABAC policy allows a matching principal", () => {
  const result = authorize(
    principal,
    "course:update",
    { type: "course", id: "c-1", attributes: { department: "science" } },
    [{
      id: "educator-science-update",
      effect: "allow",
      roles: ["educator"],
      actions: ["course:update"],
      resourceTypes: ["course"],
      conditions: { "principal.department": "science", "resource.department": "science" },
    }],
  );
  assert.equal(result.allowed, true);
  assert.equal(result.policyId, "educator-science-update");
});

test("explicit deny overrides an allow policy", () => {
  const result = authorize(
    principal,
    "course:publish",
    { type: "course", id: "c-1" },
    [
      { id: "allow", effect: "allow", roles: ["educator"], actions: ["course:publish"], resourceTypes: ["course"] },
      { id: "deny", effect: "deny", roles: ["educator"], actions: ["course:publish"], resourceTypes: ["course"] },
    ],
  );
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "explicit_deny");
  assert.equal(result.policyId, "deny");
});

test("MFA can be required for sensitive actions", () => {
  const result = authorize(
    principal,
    "user:role:grant",
    { type: "user", id: "user-2" },
    [{ id: "platform-admin", effect: "allow", roles: ["platform_admin"], actions: ["user:role:grant"], resourceTypes: ["user"] }],
    { mfaRequired: true },
  );
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "mfa_required");
});
