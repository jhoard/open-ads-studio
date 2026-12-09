import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { GLYPH_MASK_VERSION } from "../glyph-mask";

const root = await mkdtemp(path.join(os.tmpdir(), "oas-mask-tests-"));
process.env.DATA_ROOT = root;
delete process.env.BLOB_READ_WRITE_TOKEN;
const { store } = await import("./store");
const { createUpload, ensureCurrentCutout, ensureCurrentMask, loadUpload, toProductView } = await import("./products");
type Upload = import("./products").UploadedProduct;

test("legacy products refresh protection using saved boxes without another upload or provider call", async () => {
  const id = randomUUID(), width = 96, height = 96;
  const rgb = Buffer.alloc(width * height * 3, 40);
  for (let y = 30; y < 60; y++) for (let x = 35; x < 38; x++) rgb.fill(230, (y * width + x) * 3, (y * width + x) * 3 + 3);
  const photo = await sharp(rgb, { raw: { width, height, channels: 3 } }).png().toBuffer();
  const cutout = await sharp(photo).ensureAlpha().png().toBuffer();
  const legacy: Upload = { id, visitor: "mask-test-owner", name: "Foil pouch", status: "ready", error: null, cutoutJobId: "existing", width, height, boxes: [{ x: .1, y: .1, width: .8, height: .8 }], threshold: 30, protectedShare: .4, createdAt: new Date().toISOString() };
  await store().putFile(`products/${id}/packshot.png`, photo, "image/png");
  await store().putFile(`products/${id}/photo.png`, photo, "image/png");
  await store().putFile(`products/${id}/cutout.png`, cutout, "image/png");
  await store().writeJson(`products/${id}/product.json`, legacy);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("Mask refresh must not call a provider"); };
  try {
    const updated = await ensureCurrentMask(legacy);
    assert.equal(updated.maskVersion, GLYPH_MASK_VERSION);
    assert.deepEqual(updated.boxes, legacy.boxes);
    assert.equal(updated.id, legacy.id);
    assert.ok(updated.protectedShare! > 0 && updated.protectedShare! < .1);
    assert.equal((await loadUpload(id, legacy.visitor))?.maskVersion, GLYPH_MASK_VERSION);
    assert.ok(toProductView(updated).maskUrl!.includes(`v=${GLYPH_MASK_VERSION}-`));
    assert.equal(await ensureCurrentMask(updated), updated, "current masks do not rebuild");
    const stale = await sharp(Buffer.alloc(width * height, 255), { raw: { width, height, channels: 1 } }).png().toBuffer();
    await store().putFile(`products/${id}/mask.png`, stale, "image/png");
    const repaired = await ensureCurrentMask(updated);
    assert.notEqual(repaired, updated, "a legacy writer cannot hide a stale mask behind current version metadata");
    assert.equal(repaired.maskHash, updated.maskHash);
  } finally { globalThis.fetch = originalFetch; }
});

test.after(async () => { await rm(root, { recursive: true, force: true }); });

test("transparent uploads reuse their own alpha without a provider call and legacy cutouts repair from the immutable photo", async () => {
  const width = 256, height = 300, rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) rgba.set([255, 0, 0, 1], i * 4);
  for (let y = 30; y < 270; y++) for (let x = 40; x < 216; x++) rgba.set([80, 60, 40, 255], (y * width + x) * 4);
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("An existing cutout must not call a provider"); };
  try {
    const product = await createUpload(png, "Alpha product", "alpha-test-owner");
    assert.equal(product.status, "ready");
    assert.equal(product.cutoutJobId, null);
    const cutoutKey = `products/${product.id}/cutout.png`;
    const raw = await sharp((await store().readFile(cutoutKey))!).ensureAlpha().raw().toBuffer();
    assert.equal(raw[3], 1, "invisible red stays invisible");
    const legacy = { ...product, cutoutVersion: undefined };
    const wrong = await sharp(png).removeAlpha().ensureAlpha().png().toBuffer();
    await store().putFile(cutoutKey, wrong, "image/png");
    const repaired = await ensureCurrentCutout(legacy);
    assert.equal(repaired.status, "ready");
    assert.equal(repaired.cutoutVersion, product.cutoutVersion);
    assert.equal((await sharp((await store().readFile(cutoutKey))!).ensureAlpha().raw().toBuffer())[3], 1);
    assert.equal((await store().readFile(`products/${product.id}/photo.png`))!.compare(png), 0);
  } finally { globalThis.fetch = originalFetch; }
});
