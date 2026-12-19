import test from "node:test";
import assert from "node:assert/strict";
import { noStore } from "../../src/shared/api/no-store.ts";

test("noStore clones immutable redirect headers and preserves redirect metadata", () => {
  const redirect = Response.redirect("https://renaissance.example/learn", 303);

  const response = noStore(redirect);

  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "https://renaissance.example/learn");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.body, null);
});

test("noStore preserves an ordinary response body and status", async () => {
  const original = Response.json({ ok: true }, { status: 200 });

  const response = noStore(original);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await response.json(), { ok: true });
});
