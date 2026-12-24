import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

const live = read("../../src/app/api/v1/health/live/route.ts");
const ready = read("../../src/app/api/v1/health/ready/route.ts");
const diagnostic = read("../../src/app/api/v1/health/route.ts");
const probes = read("../../src/shared/api/health-probes.ts");

test("liveness is independent from external dependencies", () => {
  assert.match(live, /apiSuccess/);
  assert.match(live, /status: "live"/);
  assert.doesNotMatch(live, /DATABASE_URL|SUPABASE_URL|fetch\(|getDatabase/);
});

test("readiness checks database and active Identity dependency", () => {
  assert.match(ready, /Promise\.all/);
  assert.match(ready, /probeDatabase/);
  assert.match(ready, /probeIdentity/);
  assert.match(ready, /status: 503/);
  assert.match(ready, /SERVICE_UNAVAILABLE/);
});

test("database probe is isolated from the shared application pool", () => {
  assert.match(probes, /new Client/);
  assert.match(probes, /const DB_TIMEOUT_MS = 1800/);
  assert.match(probes, /connectionTimeoutMillis: DB_TIMEOUT_MS/);
  assert.match(probes, /statement_timeout: DB_TIMEOUT_MS/);
  assert.match(probes, /query_timeout: DB_TIMEOUT_MS/);
  assert.match(probes, /SELECT 1/);
  assert.doesNotMatch(probes, /getDatabase/);
});

test("Identity probe has a bounded request timeout", () => {
  assert.match(probes, /auth\/v1\/health/);
  assert.match(probes, /IDENTITY_TIMEOUT_MS = 1500/);
  assert.match(probes, /setTimeout\(abortProbe, IDENTITY_TIMEOUT_MS\)/);
  assert.match(probes, /signal: controller\.signal/);
  assert.match(probes, /cache: "no-store"/);
});

test("diagnostic preserves its response contract and HTTP success helper", () => {
  assert.match(diagnostic, /apiSuccess/);
  assert.match(diagnostic, /service: "lyceum-renaissance"/);
  assert.match(diagnostic, /capabilities:/);
  assert.match(diagnostic, /ainunCore: "contracts_only"/);
  assert.match(diagnostic, /status = "degraded"/);
  assert.doesNotMatch(diagnostic, /getDatabase|transaction\(/);
});
