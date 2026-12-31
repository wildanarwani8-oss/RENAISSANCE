import test from "node:test";
import assert from "node:assert/strict";
import { ApiClient, ApiClientError } from "../../src/shared/api/client.ts";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("builds relative API URLs and applies query, request and idempotency headers", async () => {
  let captured;
  const client = new ApiClient({
    baseUrl: "http://localhost:3000/api/v1",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return jsonResponse({ ok: true, data: { items: [] }, meta: { requestId: "server-id" } });
    },
    requestIdGenerator: () => "client-request-01",
  });

  const result = await client.request("/devices", {
    query: { limit: 20, cursor: null, active: true },
    idempotencyKey: "operation-01",
  });

  assert.deepEqual(result, { items: [] });
  assert.equal(captured.url, "http://localhost:3000/api/v1/devices?limit=20&active=true");
  assert.equal(captured.init.headers.get("accept"), "application/json");
  assert.equal(captured.init.headers.get("x-request-id"), "client-request-01");
  assert.equal(captured.init.headers.get("idempotency-key"), "operation-01");
  assert.equal(captured.init.credentials, "include");
  assert.equal(captured.init.cache, "no-store");
});

test("resolves a fresh bearer token and serializes JSON request bodies", async () => {
  let captured;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1/",
    getAccessToken: async () => "  short-lived-token  ",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return jsonResponse({ accepted: true }, 201);
    },
  });

  const result = await client.request("sync/push", {
    method: "POST",
    json: { operations: [] },
    credentials: "omit",
  });

  assert.deepEqual(result, { accepted: true });
  assert.equal(captured.url, "https://api.example.test/api/v1/sync/push");
  assert.equal(captured.init.headers.get("authorization"), "Bearer short-lived-token");
  assert.equal(captured.init.headers.get("content-type"), "application/json");
  assert.equal(captured.init.body, JSON.stringify({ operations: [] }));
  assert.equal(captured.init.credentials, "omit");
});

test("normalizes contract and legacy error envelopes into ApiClientError", async () => {
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async () => jsonResponse({
      error: { code: "AUTH_REQUIRED", message: "Sign-in required", retryable: false },
      requestId: "server-request-02",
    }, 401),
  });

  await assert.rejects(
    client.request("devices"),
    error => error instanceof ApiClientError
      && error.status === 401
      && error.code === "AUTH_REQUIRED"
      && error.requestId === "server-request-02"
      && error.retryable === false,
  );
});

test("normalizes the existing application failure envelope", async () => {
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async () => jsonResponse({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Session required" },
      meta: { requestId: "legacy-request-03" },
    }, 401),
  });

  await assert.rejects(
    client.request("session"),
    error => error instanceof ApiClientError
      && error.code === "UNAUTHENTICATED"
      && error.requestId === "legacy-request-03",
  );
});

test("supports 204 responses and rejects unsafe API paths", async () => {
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async () => new Response(null, { status: 204 }),
  });

  assert.equal(await client.request("files/upload-complete", { method: "POST" }), undefined);
  await assert.rejects(client.request("https://attacker.example/path"), TypeError);
  await assert.rejects(client.request("//attacker.example/path"), TypeError);
});

test("rejects invalid timeout and conflicting body options", async () => {
  assert.throws(() => new ApiClient({
    baseUrl: "https://api.example.test",
    timeoutMs: 0,
  }), RangeError);

  const client = new ApiClient({
    baseUrl: "https://api.example.test",
    fetchImpl: async () => jsonResponse({ ok: true, data: null }),
  });
  await assert.rejects(client.request("submit", {
    json: { value: 1 },
    body: "raw",
  }), TypeError);
});
