import test from "node:test";
import assert from "node:assert/strict";
import { normalizePageLimit } from "../../src/shared/api/contracts.ts";
import { apiSuccess, apiFailure } from "../../src/shared/api/response.ts";

test("page limits are normalized to the supported range", () => {
  assert.equal(normalizePageLimit(undefined), 20);
  assert.equal(normalizePageLimit(0), 1);
  assert.equal(normalizePageLimit(101), 100);
  assert.equal(normalizePageLimit(12.8), 12);
  assert.equal(normalizePageLimit(Number.NaN), 20);
});

test("success responses include v1 metadata, header, request ID and disable caching", async () => {
  const response = apiSuccess({ status: "ok" }, { requestId: "req-test" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("X-API-Version"), "v1");
  assert.deepEqual(await response.json(), {
    ok: true,
    data: { status: "ok" },
    meta: { requestId: "req-test", apiVersion: "v1" },
  });
});

test("failure responses preserve v1 metadata, header and stable error envelope", async () => {
  const response = apiFailure("UNAUTHENTICATED", "Authentication required", { status: 401, requestId: "req-denied" });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("X-API-Version"), "v1");
  assert.deepEqual(await response.json(), {
    ok: false,
    error: { code: "UNAUTHENTICATED", message: "Authentication required" },
    meta: { requestId: "req-denied", apiVersion: "v1" },
  });
});
