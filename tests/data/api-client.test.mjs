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


test("rejects dot-segment and encoded traversal outside the API base path", async () => {
  let calls = 0;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async () => { calls += 1; return jsonResponse({ ok: true, data: null }); },
  });

  await assert.rejects(client.request("../admin"), TypeError);
  await assert.rejects(client.request("%2e%2e/admin"), TypeError);
  await assert.rejects(client.request("nested/%2E%2E/admin"), TypeError);
  assert.equal(calls, 0);
});

test("does not retain a stale default bearer token when token resolution is empty", async () => {
  let captured;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    defaultHeaders: { Authorization: "Bearer stale-token" },
    getAccessToken: () => null,
    fetchImpl: async (_url, init) => {
      captured = init;
      return jsonResponse({ ok: true, data: null });
    },
  });

  await client.request("devices");
  assert.equal(captured.headers.has("authorization"), false);
});

test("uses the response request-id header when the error body has no request id", async () => {
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async () => new Response(JSON.stringify({
      error: { code: "DEPENDENCY_UNAVAILABLE", message: "Try again" },
    }), {
      status: 503,
      headers: { "content-type": "application/json", "x-request-id": "header-request-04" },
    }),
  });

  await assert.rejects(
    client.request("system/health"),
    error => error instanceof ApiClientError && error.requestId === "header-request-04",
  );
});

test("composes caller abort with the timeout signal", async () => {
  const controller = new AbortController();
  let receivedSignal;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async (_url, init) => {
      receivedSignal = init.signal;
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true });
      });
    },
  });

  const pending = client.request("devices", { signal: controller.signal, timeoutMs: 5_000 });
  await Promise.resolve();
  assert.equal(receivedSignal.aborted, false);
  controller.abort(new Error("caller cancelled"));
  await assert.rejects(pending, /caller cancelled/);
  assert.equal(receivedSignal.aborted, true);
});

test("aborts a request when its configured timeout expires", async () => {
  let receivedSignal;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async (_url, init) => {
      receivedSignal = init.signal;
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true });
      });
    },
  });

  await assert.rejects(client.request("devices", { timeoutMs: 5 }), /timed out/i);
  assert.equal(receivedSignal.aborted, true);
});


test("maps a generated OpenAPI operation to its HTTP method, path parameters and body", async () => {
  let captured;
  const client = new ApiClient({
    baseUrl: "https://api.example.test/api/v1",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return new Response(null, { status: 202 });
    },
  });

  const result = await client.requestContract(
    "/files/{fileId}/upload-complete",
    "post",
    {
      pathParams: { fileId: "file/with-space" },
      json: { checksumSha256: "abc123", sizeBytes: 12 },
    },
  );

  assert.equal(result, undefined);
  assert.equal(captured.url, "https://api.example.test/api/v1/files/file%2Fwith-space/upload-complete");
  assert.equal(captured.init.method, "POST");
  assert.equal(captured.init.body, JSON.stringify({ checksumSha256: "abc123", sizeBytes: 12 }));
});
