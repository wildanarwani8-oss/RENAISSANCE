import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dashboard = await readFile(new URL("../../src/app/dashboard.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../../src/app/globals.css", import.meta.url), "utf8");

test("dashboard exposes a named primary navigation and current page", () => {
  assert.match(dashboard, /<nav className="side-nav" aria-label="Navigasi utama">/);
  assert.match(dashboard, /aria-current="page"/);
});

test("interactive space cards expose expanded state and a controlled detail region", () => {
  assert.match(dashboard, /aria-expanded=\{activeSpace === space\.id\}/);
  assert.match(dashboard, /aria-controls="space-detail"/);
  assert.match(dashboard, /id="space-detail" className="space-detail"/);
  assert.match(dashboard, /aria-live="polite"/);
});

test("dismiss and detail controls have explicit button semantics and labels", () => {
  assert.ok(dashboard.includes('type="button" className="dismiss-welcome"'));
  assert.ok(dashboard.includes('aria-label="Tutup sambutan"'));
  assert.match(dashboard, /type="button" onClick=\{\(\) => setActiveSpace\(null\)\} aria-label="Tutup detail"/);
});

test("styles honor reduced-motion preferences and do not fetch third-party fonts", () => {
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(styles, /fonts\.googleapis\.com/);
});
