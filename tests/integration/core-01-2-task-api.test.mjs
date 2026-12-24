
import test from "node:test";
import assert from "node:assert/strict";

import { createTaskApiHandlers } from "../../src/modules/ainun/task-api-core.ts";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TASK_ID = "22222222-2222-4222-8222-222222222222";

function createHarness(overrides = {}) {
  const calls = {
    createTask: [],
    listTasks: [],
    getTaskById: [],
  };

  const actor = Object.freeze({ userId: USER_ID });

  const deps = {
    resolveActor: async () => actor,
    isAllowedOrigin: () => true,
    isValidCsrf: () => true,

    createTask: async (_actor, input) => {
      calls.createTask.push({ actor: _actor, input });
      return { id: TASK_ID, ...input };
    },

    listTasks: async (_actor, options) => {
      calls.listTasks.push({ actor: _actor, options });
      return [];
    },

    getTaskById: async (_actor, id) => {
      calls.getTaskById.push({ actor: _actor, id });
      return { id, objective: "Test task" };
    },

    ...overrides,
  };

  return {
    handlers: createTaskApiHandlers(deps),
    calls,
    actor,
  };
}

function postRequest(body, options = {}) {
  return new Request("https://lyceum.test/api/v1/ainun/tasks", {
    method: "POST",
    headers: {
      origin: "https://lyceum.test",
      "content-type": "application/json",
      "x-csrf-token": "test-csrf",
      "idempotency-key": "test-key-001",
      ...options.headers,
    },
    body: options.rawBody ?? JSON.stringify(body),
  });
}

function getRequest(path = "") {
  return new Request(
    `https://lyceum.test/api/v1/ainun/tasks${path}`,
  );
}

async function responseBody(response) {
  return response.json();
}

const validInput = {
  ownerType: "user",
  ownerId: "99999999-9999-4999-8999-999999999999",
  moduleId: "learning",
  objective: "Complete first lesson",
};

test("POST rejects unauthenticated requests", async () => {
  const { handlers } = createHarness({
    resolveActor: async () => null,
  });

  const response = await handlers.POST(postRequest(validInput));

  assert.equal(response.status, 401);
});

test("POST returns 503 when identity verification fails", async () => {
  const { handlers } = createHarness({
    resolveActor: async () => {
      throw new Error("identity unavailable");
    },
  });

  const response = await handlers.POST(postRequest(validInput));

  assert.equal(response.status, 503);
});

test("POST rejects an untrusted origin", async () => {
  const { handlers } = createHarness({
    isAllowedOrigin: () => false,
  });

  const response = await handlers.POST(postRequest(validInput));

  assert.equal(response.status, 403);
});

test("POST rejects invalid CSRF", async () => {
  const { handlers } = createHarness({
    isValidCsrf: () => false,
  });

  const response = await handlers.POST(postRequest(validInput));

  assert.equal(response.status, 403);
});

test("POST rejects non-JSON content type", async () => {
  const { handlers } = createHarness();

  const response = await handlers.POST(
    postRequest(validInput, {
      headers: { "content-type": "text/plain" },
    }),
  );

  assert.equal(response.status, 400);
});

test("POST rejects malformed JSON", async () => {
  const { handlers } = createHarness();

  const response = await handlers.POST(
    postRequest(null, { rawBody: "{" }),
  );

  assert.equal(response.status, 400);
});

test("POST rejects missing idempotency key", async () => {
  const { handlers } = createHarness();

  const response = await handlers.POST(
    postRequest(validInput, {
      headers: { "idempotency-key": "" },
    }),
  );

  assert.equal(response.status, 400);
});

test("POST derives user ownership from the authenticated actor", async () => {
  const { handlers, calls, actor } = createHarness();

  const response = await handlers.POST(postRequest(validInput));
  const body = await responseBody(response);

  assert.equal(response.status, 201);
  assert.equal(calls.createTask.length, 1);
  assert.equal(calls.createTask[0].actor, actor);
  assert.equal(calls.createTask[0].input.ownerId, USER_ID);
  assert.equal(body.data.id, TASK_ID);
});

test("POST rejects invalid priority", async () => {
  const { handlers, calls } = createHarness();

  const response = await handlers.POST(
    postRequest({ ...validInput, priority: 9 }),
  );

  assert.equal(response.status, 400);
  assert.equal(calls.createTask.length, 0);
});

test("POST maps idempotency conflicts to HTTP 409", async () => {
  const { handlers } = createHarness({
    createTask: async () => {
      throw new Error(
        "AINUN_IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST",
      );
    },
  });

  const response = await handlers.POST(postRequest(validInput));

  assert.equal(response.status, 409);
});

test("GET rejects invalid pagination", async () => {
  const { handlers, calls } = createHarness();

  const response = await handlers.GET(
    getRequest("?limit=500"),
  );

  assert.equal(response.status, 400);
  assert.equal(calls.listTasks.length, 0);
});

test("GET returns tasks with bounded pagination defaults", async () => {
  const { handlers, calls } = createHarness();

  const response = await handlers.GET(getRequest());
  const body = await responseBody(response);

  assert.equal(response.status, 200);
  assert.deepEqual(body.data.items, []);
  assert.equal(calls.listTasks[0].options.limit, 50);
  assert.equal(calls.listTasks[0].options.offset, 0);
});

test("GET_BY_ID rejects malformed task IDs", async () => {
  const { handlers, calls } = createHarness();

  const response = await handlers.GET_BY_ID(
    getRequest(),
    "not-a-uuid",
  );

  assert.equal(response.status, 400);
  assert.equal(calls.getTaskById.length, 0);
});

test("GET_BY_ID returns 404 when task does not exist", async () => {
  const { handlers } = createHarness({
    getTaskById: async () => null,
  });

  const response = await handlers.GET_BY_ID(
    getRequest(),
    TASK_ID,
  );

  assert.equal(response.status, 404);
});

test("GET_BY_ID returns the requested task", async () => {
  const { handlers, calls } = createHarness();

  const response = await handlers.GET_BY_ID(
    getRequest(),
    TASK_ID,
  );

  const body = await responseBody(response);

  assert.equal(response.status, 200);
  assert.equal(body.data.id, TASK_ID);
  assert.equal(calls.getTaskById[0].id, TASK_ID);
});
