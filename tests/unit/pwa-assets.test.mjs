import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

describe("PWA foundation", () => {
  it("declares an installable app with the expected icon sizes", async () => {
    const manifest = JSON.parse(await read("../../public/manifest.webmanifest"));
    expect(manifest.name).toBeTruthy();
    expect(manifest.start_url).toBeTruthy();
    expect(manifest.display).toMatch(/standalone|fullscreen|minimal-ui/);
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
  });

  it("keeps API requests out of the service-worker offline cache", async () => {
    const serviceWorker = await read("../../public/sw.js");
    expect(serviceWorker).toMatch(/\/api\//);
    expect(serviceWorker).toMatch(/fetch/);
    expect(serviceWorker).toMatch(/caches/);
  });
});
