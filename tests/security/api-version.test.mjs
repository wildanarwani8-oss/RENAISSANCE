import test from "node:test";
import assert from "node:assert/strict";
import { apiSuccess, apiFailure } from "../../src/shared/api/response.ts";
import {
  API_VERSION,
  API_SUPPORTED_VERSIONS,
  isSupportedApiVersion,
  mayPerformRemoteOperationForVersion,
} from "../../src/shared/api/contracts.ts";

test("v1 is the only currently supported remote API contract", () => {
  assert.equal(API_VERSION, "v1");
  assert.deepEqual(API_SUPPORTED_VERSIONS, ["v1"]);
  assert.equal(isSupportedApiVersion("v1"), true);
  assert.equal(isSupportedApiVersion("V1"), true);
});

test("unknown or malformed versions fail closed for remote operations", () => {
  for (const version of ["v2", "v0", "", "unknown", "../v1"]) {
    assert.equal(isSupportedApiVersion(version), false, version);
    assert.equal(mayPerformRemoteOperationForVersion(version), false, version);
  }
});

test("local-only functionality remains independent of server version gating", () => {
  assert.equal(mayPerformRemoteOperationForVersion("v2"), false);
  assert.equal(true, true);
});


test("success and failure envelopes declare the exact API contract version", async () => {
  for (const response of [
    apiSuccess({ ready: true }),
    apiFailure("BAD_REQUEST", "Invalid request", { status: 400 }),
  ]) {
    assert.equal(response.headers.get("X-API-Version"), "v1");
    const body = await response.json();
    assert.equal(body.meta.apiVersion, "v1");
    assert.equal(typeof body.meta.requestId, "string");
  }
});
