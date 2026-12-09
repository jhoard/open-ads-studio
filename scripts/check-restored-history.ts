// Browser regression check against a running app. Synthetic history, intercepted job status, no generation.
// Usage: npx tsx scripts/check-restored-history.ts http://localhost:3000
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:3000";
const id = randomUUID();
const old = { id, demo: false, recipe: "scene", objective: "sales", stage: "scene-relight", status: "succeeded", label: "Synthetic restoration test", outputUrl: "/test-old.png", outputKind: "image" };
const repaired = { ...old, outputUrl: "/test-restored.png?v=2", labelMatch: .99 };
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  await context.addInitScript(({ creative, id }) => localStorage.setItem("open-ads-studio.creatives", JSON.stringify({ creatives: [creative], approved: [id], copy: { [id]: "Synthetic reviewed copy" } })), { creative: old, id });
  const page = await context.newPage();
  const methods: string[] = [], errors: string[] = [];
  let writes = 0;
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/**", async route => {
    if (route.request().method() !== "GET") { writes++; return route.fulfill({ status: 405, json: { error: "Writes disabled in history test" } }); }
    if (new URL(route.request().url()).pathname === `/api/jobs/${id}`) { methods.push("GET"); return route.fulfill({ json: repaired }); }
    return route.continue();
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(expected => JSON.parse(localStorage.getItem("open-ads-studio.creatives") ?? "{}").creatives?.[0]?.outputUrl === expected, repaired.outputUrl);
  const cached = await page.evaluate(() => JSON.parse(localStorage.getItem("open-ads-studio.creatives")!));
  assert.ok(methods.length > 0);
  assert.equal(writes, 0);
  assert.deepEqual(cached.approved, [id]);
  assert.equal(cached.copy[id], "Synthetic reviewed copy");
  assert.deepEqual(errors, []);
  console.log("Saved history refreshed with GET only; approvals and copy preserved.");
} finally { await browser.close(); }
