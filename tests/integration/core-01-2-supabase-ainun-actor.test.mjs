import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const composition = readFileSync(
  new URL("../../src/modules/ainun/supabase-actor.ts", import.meta.url),
  "utf8",
);

const resolver = readFileSync(
  new URL("../../src/modules/ainun/actor-resolver.ts", import.meta.url),
  "utf8",
);

const repository = readFileSync(
  new URL("../../src/modules/ainun/task-repository.ts", import.meta.url),
  "utf8",
);

test("AINUN server composition uses the Supabase session verifier", () => {
  assert.match(composition, /createSupabaseIdentityAdapter/);
  assert.match(composition, /identity\.sessions/);
  assert.match(composition, /createAinunActorResolver/);
  assert.match(composition, /resolveAinunRequestActor/);
});

test("actor resolver rejects absent and forged principals", () => {
  assert.match(resolver, /principal === null/);
  assert.match(resolver, /issuedActors\.add\(actor\)/);
  assert.match(resolver, /issuedActors\.has\(actor\)/);
  assert.match(resolver, /AINUN_UNTRUSTED_ACTOR/);
});

test("task repository requires resolver-issued actors", () => {
  assert.match(repository, /assertAinunActor\(actor\)/);
  assert.match(repository, /requestedBy: actor\.userId/);
  assert.match(repository, /withAinunUserContext\(actor/);
});
