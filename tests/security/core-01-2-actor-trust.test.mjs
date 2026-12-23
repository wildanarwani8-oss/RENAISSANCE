import test from "node:test";
import assert from "node:assert/strict";

const { createAinunActorResolver, assertAinunActor } = await import(
  new URL("../../src/modules/ainun/actor-resolver.ts", import.meta.url)
);

const validId = "123e4567-e89b-42d3-a456-426614174000";
const request = new Request("http://localhost");

const principal = (id = validId) => ({
  id,
  roles: [],
  attributes: {},
  identity: {
    subject: "subject",
    issuer: "issuer",
    audience: "audience",
    issuedAt: 1,
    expiresAt: 9999999999,
    assuranceLevel: "standard",
    mfaVerified: false,
  },
});

test("resolver issues an immutable actor from verified principal", async () => {
  const resolver = createAinunActorResolver({
    verify: async () => principal(),
  });

  const actor = await resolver(request);

  assert.equal(actor.userId, validId);
  assert.equal(Object.isFrozen(actor), true);
  assert.doesNotThrow(() => assertAinunActor(actor));
});

test("resolver returns null without authenticated principal", async () => {
  const resolver = createAinunActorResolver({
    verify: async () => null,
  });

  assert.equal(await resolver(request), null);
});

test("resolver rejects invalid principal UUID", async () => {
  const resolver = createAinunActorResolver({
    verify: async () => principal("invalid"),
  });

  await assert.rejects(
    () => resolver(request),
    /AINUN_INVALID_VERIFIED_PRINCIPAL/,
  );
});

test("boundary rejects forged and cloned actors", async () => {
  assert.throws(
    () => assertAinunActor({ userId: validId }),
    /AINUN_UNTRUSTED_ACTOR/,
  );

  const resolver = createAinunActorResolver({
    verify: async () => principal(),
  });

  const actor = await resolver(request);

  assert.throws(
    () => assertAinunActor({ ...actor }),
    /AINUN_UNTRUSTED_ACTOR/,
  );
});

test("resolver propagates verifier errors", async () => {
  const resolver = createAinunActorResolver({
    verify: async () => {
      throw new Error("SESSION_VERIFIER_FAILED");
    },
  });

  await assert.rejects(
    () => resolver(request),
    /SESSION_VERIFIER_FAILED/,
  );
});
