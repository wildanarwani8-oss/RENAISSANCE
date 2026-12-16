import { test, expect } from "@playwright/test";

test("home page opens on a mobile viewport", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toBeEmpty();
});

test("web app manifest is available and install metadata is present", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();

  const manifest = await response.json();
  expect(manifest.name).toBeTruthy();
  expect(manifest.start_url).toBeTruthy();
  expect(manifest.display).toMatch(/standalone|fullscreen|minimal-ui/);
  expect(manifest.icons.some((icon: { sizes?: string }) => icon.sizes === "192x192")).toBeTruthy();
  expect(manifest.icons.some((icon: { sizes?: string }) => icon.sizes === "512x512")).toBeTruthy();
});

test("service worker script is served", async ({ request }) => {
  const response = await request.get("/sw.js");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("javascript");
});
