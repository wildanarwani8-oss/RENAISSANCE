import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ASSERTION_CLOCK_SKEW_SECONDS,
  hasRequiredAssurance,
  isAssertionTimeWithinSkew,
  minimumAssuranceForAction,
} from "../../src/modules/identity/security-policy.ts";

const principal = (assuranceLevel = "standard", mfaVerified = false) => ({
  id: "principal-1",
  roles: [],
  attributes: {},
  identity: {
    subject: "external-subject",
    issuer: "issuer",
    audience: "renaissance-api",
    issuedAt: 1_800_000_000,
    expiresAt: 1_800_003_600,
    assuranceLevel,
    mfaVerified,
  },
});

test("clock skew is inclusive at plus or minus 60 seconds", () => {
  assert.equal(MAX_ASSERTION_CLOCK_SKEW_SECONDS, 60);
  assert.equal(isAssertionTimeWithinSkew(1_000, 940), true);
  assert.equal(isAssertionTimeWithinSkew(1_000, 1_060), true);
  assert.equal(isAssertionTimeWithinSkew(1_000, 939), false);
  assert.equal(isAssertionTimeWithinSkew(1_000, 1_061), false);
});

test("clock validation rejects invalid values and negative skew", () => {
  assert.equal(isAssertionTimeWithinSkew(0, 1_000), false);
  assert.equal(isAssertionTimeWithinSkew(1_000, 1_000, -1), false);
  assert.equal(isAssertionTimeWithinSkew(Number.NaN, 1_000), false);
});

test("sensitive actions require high assurance", () => {
  for (const action of ["credential:change", "security:mfa:disable", "data:export", "account:delete", "admin:policy:update", "user:role:grant"]) {
    assert.equal(minimumAssuranceForAction(action), "high", action);
  }
  assert.equal(minimumAssuranceForAction("course:read"), "standard");
});

test("high assurance requires verified MFA and high assurance evidence", () => {
  assert.equal(hasRequiredAssurance(principal("standard", true), "high"), false);
  assert.equal(hasRequiredAssurance(principal("high", false), "high"), false);
  assert.equal(hasRequiredAssurance(principal("high", true), "high"), true);
  assert.equal(hasRequiredAssurance(principal("standard", false), "standard"), true);
});

import { authorize } from "../../src/modules/authorization/policy.ts";

test("authorization applies assurance requirements before role policies", () => {
  const standardPrincipal = principal("standard", false);
  const highRiskPolicy = [{
    id: "account-export",
    effect: "allow",
    roles: [],
    actions: ["data:export"],
    resourceTypes: ["account"],
  }];
  const denied = authorize(standardPrincipal, "data:export", { type: "account", id: "acct-1" }, highRiskPolicy);
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, "mfa_required");
});

test("ordinary authenticated actions retain standard assurance threshold", () => {
  const standardPrincipal = { ...principal("standard", false), roles: ["learner"] };
  const allowed = authorize(
    standardPrincipal,
    "course:read",
    { type: "course", id: "course-1" },
    [{ id: "learner-read", effect: "allow", roles: ["learner"], actions: ["course:read"], resourceTypes: ["course"] }],
  );
  assert.equal(allowed.allowed, true);
});

test("unknown actual and required assurance values fail closed", () => {
  assert.equal(hasRequiredAssurance(principal("unknown", true), "high"), false);
  assert.equal(hasRequiredAssurance(principal("high", true), "unknown"), false);
});

test("all destructive and export action namespaces require high assurance", () => {
  for (const action of ["course:delete", "user:delete", "report:export", "account:export"]) {
    assert.equal(minimumAssuranceForAction(action), "high", action);
  }
});
