import type { components } from "../../packages/contracts/generated/typescript/contracts";
import { ApiClient } from "../../src/shared/api/client";

declare const client: ApiClient;

const devices: Promise<{ items: components["schemas"]["Device"][] }> =
  client.requestContract("/devices", "get", {});

const pushed: Promise<components["schemas"]["SyncPushResult"]> =
  client.requestContract("/sync/push", "post", {
    json: { deviceId: "device-id", operations: [] },
    idempotencyKey: "sync-batch-01",
  });

const resolved: Promise<void> =
  client.requestContract("/sync/conflicts/{conflictId}/resolve", "post", {
    pathParams: { conflictId: "conflict-id" },
    json: { resolution: "keep_server", expectedServerVersion: 4 },
  });

void devices;
void pushed;
void resolved;

// @ts-expect-error GET is the only declared method for the health operation.
client.requestContract("/system/health", "post", {});

client.requestContract("/sync/push", "post", {
  json: { deviceId: "device-id", 
    // @ts-expect-error Invalid operation must be rejected by the generated contract.
    operations: [{ operation: "merge" }] },
  idempotencyKey: "sync-batch-02",
});

// @ts-expect-error Conflict resolution requires its path parameter.
client.requestContract("/sync/conflicts/{conflictId}/resolve", "post", {
  json: { resolution: "keep_server", expectedServerVersion: 4 },
});
