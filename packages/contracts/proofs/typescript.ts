import type { paths } from "./contracts";

type DeviceList = paths["/devices"]["get"]["responses"]["200"]["content"]["application/json"];
type Device = DeviceList["items"][number];
type SyncPull = paths["/sync/pull"]["get"]["responses"]["200"]["content"]["application/json"];
type SyncChange = SyncPull["changes"][number];
type PasskeyRequest = paths["/auth/passkeys/authentication/verify"]["post"]["requestBody"]["content"]["application/json"];
type PasskeyOptions = paths["/auth/passkeys/authentication/options"]["post"]["responses"]["200"]["content"]["application/json"];

const device: Device = {
  id: "8a4d6f20-4b7a-4f14-9b8a-3d9f2b6c1e50",
  deviceName: "Founder Web",
  platform: "web",
  clientVersion: "0.1.0",
  createdAt: "2026-12-30T03:15:00Z",
  lastSeenAt: null,
  status: "active",
};
// @ts-expect-error lastSeenAt is required even when its value may be null.
const missingLastSeenAt: Device = {
  id: device.id, deviceName: device.deviceName, platform: device.platform,
  createdAt: device.createdAt, status: device.status,
};

const syncChange: SyncChange = {
  changeId: "9b4d6f20-4b7a-4f14-9b8a-3d9f2b6c1e51",
  entityType: "manuscript",
  entityId: "3d9f2b6c-1e50-4a4d-8b7a-4f149b8a3d9f",
  version: 3,
  operation: "update",
  changedAt: "2026-12-30T03:20:00Z",
  payload: { title: "Revised draft", metadata: { reviewed: true }, tags: ["local", "synced"] },
};

// @ts-expect-error SyncChange.operation is restricted to the shared wire enum.
const invalidSyncChange: SyncChange = { ...syncChange, operation: "merge" };

const passkeyRequest: PasskeyRequest = {
  challengeId: "challenge-1234567890",
  credential: {
    id: "credential-id", rawId: "cmF3LWlk", type: "public-key",
    response: { clientDataJSON: "Y2xpZW50", authenticatorData: "YXV0aA==" },
    clientExtensionResults: { appid: true },
  },
};
const passkeyOptions: PasskeyOptions = {
  challengeId: "challenge-1234567890",
  publicKey: {
    challenge: "Y2hhbGxlbmdl", rpId: "example.test",
    allowCredentials: [{ type: "public-key", id: "Y3JlZA==" }],
    userVerification: "preferred", extensions: { appid: true },
  },
};

export function runTypeScriptParityProof(): void {
  const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  if (JSON.stringify(roundTrip(device)) !== JSON.stringify(device)) throw new Error("Device nullable round-trip failed");
  if (JSON.stringify(roundTrip(syncChange)) !== JSON.stringify(syncChange)) throw new Error("SyncChange round-trip failed");
  if (JSON.stringify(roundTrip(passkeyRequest)) !== JSON.stringify(passkeyRequest)) throw new Error("WebAuthn credential object round-trip failed");
  if (JSON.stringify(roundTrip(passkeyOptions)) !== JSON.stringify(passkeyOptions)) throw new Error("WebAuthn options object round-trip failed");
  void missingLastSeenAt;\n  void invalidSyncChange;
  console.log("TypeScript typed parity proof passed: required-nullable Device, SyncChange, WebAuthn request/options.");
}
