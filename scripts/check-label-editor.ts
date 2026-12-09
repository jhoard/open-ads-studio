// Synthetic browser regression. All upload, mask-save and generation writes are intercepted.
// Usage: npx tsx scripts/check-label-editor.ts http://localhost:3000
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:3000";
const id = randomUUID();
const width = 320, height = 400;
const rgb = Buffer.alloc(width * height * 3, 40);
for (let y = 130; y < 160; y++) for (let x = 90; x < 96; x++) rgb.fill(230, (y * width + x) * 3, (y * width + x) * 3 + 3);
const png = await sharp(rgb, { raw: { width, height, channels: 3 } }).ensureAlpha().png().toBuffer();
const file = `/api/products/${id}/file/packshot`;
let product = { id, name: "Synthetic label check", productType: "packaging", status: "ready", error: null, photoUrl: file, packshotUrl: file, cutoutUrl: file, maskUrl: null, boxes: [{ x: .1, y: .1, width: .8, height: .8 }], threshold: 30, protectedShare: .01 };
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  await context.addInitScript(id => localStorage.setItem("open-ads-studio.upload", id), id);
  const page = await context.newPage();
  let maskSaves = 0, blockedWrites = 0;
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/**", async route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    if (pathname === `/api/products/${id}/mask` && request.method() === "POST") {
      maskSaves++;
      const draft = request.postDataJSON();
      product = { ...product, boxes: draft.boxes, threshold: draft.threshold };
      return route.fulfill({ json: product });
    }
    if (request.method() !== "GET") {
      blockedWrites++;
      return route.fulfill({ status: 405, json: { error: "External writes disabled in test" } });
    }
    if (pathname === `/api/products/${id}`) return route.fulfill({ json: product });
    if (pathname === file) return route.fulfill({ contentType: "image/png", body: png });
    if (pathname === "/api/studio") {
      const response = await route.fetch(), data = await response.json();
      return route.fulfill({ json: { ...data, live: { ...data.live, live: true, reason: null } } });
    }
    return route.continue();
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Try the Tauvel demo instead", exact: true }).click();
  await page.locator(".rail button").filter({ hasText: "Product" }).click();
  await page.getByRole("radio", { name: "Your product", exact: true }).click();
  const confirm = page.getByRole("checkbox", { name: "Protect this region in every creative" });
  const next = page.getByRole("button", { name: "Continue to Create", exact: true });
  await confirm.check();
  assert.ok(await next.isEnabled(), "saved and confirmed selection can continue");
  await page.getByRole("slider").press("ArrowRight");
  await page.waitForFunction(() => document.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled);
  assert.equal(await confirm.isChecked(), false, "threshold edit clears confirmation");
  assert.equal(await next.isEnabled(), false, "unsaved preview cannot generate with an older mask");
  assert.equal(await page.locator(".protect-legend").count(), 0, "saved coverage is hidden for an unsaved draft");
  await page.getByRole("button", { name: "Save label mask", exact: true }).click();
  await page.waitForFunction(() => !document.querySelector<HTMLInputElement>('input[type="checkbox"]')?.disabled);
  assert.equal(maskSaves, 1);
  assert.equal(product.threshold, 31);
  assert.equal(await confirm.isChecked(), false, "save still requires confirmation of the new mask");
  assert.equal(await next.isEnabled(), false);
  await confirm.check();
  assert.ok(await next.isEnabled());
  await page.getByRole("button", { name: "Clear boxes", exact: true }).click();
  assert.equal(await confirm.isChecked(), false, "box edits also clear confirmation");
  assert.ok(await confirm.isDisabled());
  assert.ok(await next.isDisabled());
  assert.equal(blockedWrites, 0, "no upload or generation requests were attempted");
  assert.deepEqual(errors, []);
  console.log("Label edits require save and confirmation; no external writes or generation requests.");
} finally { await browser.close(); }
