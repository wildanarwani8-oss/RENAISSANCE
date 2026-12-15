import test from "node:test";
import assert from "node:assert/strict";
import {
  canAccessOwnedData,
  canModuleMutateData,
  assertDataAccess,
  assertModuleOwnership,
} from "../../src/data/ownership.ts";

const actor = {
  userId: "user-1",
  organizationIds: ["org-1"],
  platformAdmin: false,
};

test("user-owned records are isolated to their owner", () => {
  assert.equal(canAccessOwnedData(
    { ownerType: "user", ownerId: "user-1", moduleId: "learning" },
    actor,
  ), true);
  assert.equal(canAccessOwnedData(
    { ownerType: "user", ownerId: "user-2", moduleId: "learning" },
    actor,
  ), false);
});

test("organization data requires organization membership", () => {
  assert.equal(canAccessOwnedData(
    { ownerType: "organization", ownerId: "org-1", moduleId: "academy" },
    actor,
  ), true);
  assert.equal(canAccessOwnedData(
    { ownerType: "organization", ownerId: "org-2", moduleId: "academy" },
    actor,
  ), false);
});

test("platform-owned data requires explicit platform admin", () => {
  assert.equal(canAccessOwnedData(
    { ownerType: "platform", ownerId: "lyceum", moduleId: "platform" },
    actor,
  ), false);
  assert.equal(canAccessOwnedData(
    { ownerType: "platform", ownerId: "lyceum", moduleId: "platform" },
    { ...actor, platformAdmin: true },
  ), true);
});

test("modules cannot mutate another module's owned data", () => {
  const ownership = { ownerType: "user", ownerId: "user-1", moduleId: "learning" };
  assert.equal(canModuleMutateData("learning", ownership), true);
  assert.equal(canModuleMutateData("billing", ownership), false);
  assert.throws(() => assertModuleOwnership("billing", ownership), /MODULE_DATA_OWNERSHIP_VIOLATION/);
});

test("access assertions fail closed", () => {
  assert.throws(() => assertDataAccess(
    { ownerType: "user", ownerId: "user-2", moduleId: "learning" },
    actor,
  ), /DATA_ACCESS_DENIED/);
});
