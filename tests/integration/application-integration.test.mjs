import test from "node:test";
import assert from "node:assert/strict";
import { spaces } from "../../src/shared/modules/catalog.ts";

test("module catalog has unique IDs and working route destinations", () => {
  const ids = spaces.map((space) => space.id);
  const hrefs = spaces.map((space) => space.href);
  assert.equal(new Set(ids).size, spaces.length);
  assert.equal(new Set(hrefs).size, spaces.length);
  for (const space of spaces) {
    assert.equal(space.href, `/${space.id}`);
    assert.ok(space.title.length > 0);
    assert.equal(space.availability, "preview");
  }
});

test("module catalog exposes exactly the three approved LYCEUM spaces", () => {
  assert.deepEqual(spaces.map((space) => space.id), ["academic", "faber", "studio"]);
});
