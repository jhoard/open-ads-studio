import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { hasProductAlpha, respectSourceAlpha } from "./product-alpha";

test("existing product transparency is detected without accepting an empty image or opaque photograph", async () => {
  const image = Buffer.alloc(40 * 40 * 4);
  for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) image.fill(255, (y * 40 + x) * 4, (y * 40 + x) * 4 + 4);
  const png = await sharp(image, { raw: { width: 40, height: 40, channels: 4 } }).png().toBuffer();
  assert.ok(await hasProductAlpha(png));
  assert.equal(await hasProductAlpha(await sharp({ create: { width: 40, height: 40, channels: 4, background: "#ffffff" } }).png().toBuffer()), false);
  assert.equal(await hasProductAlpha(await sharp({ create: { width: 40, height: 40, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0 } } }).png().toBuffer()), false);
  const hole = Buffer.alloc(40 * 40 * 4, 255);
  for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) hole[(y * 40 + x) * 4 + 3] = 0;
  assert.equal(await hasProductAlpha(await sharp(hole, { raw: { width: 40, height: 40, channels: 4 } }).png().toBuffer()), false, "an interior transparent hole is not a removed background");
});

test("segmentation cannot reveal nearly transparent colored pixels or increase any source alpha", async () => {
  const source = Buffer.from([255, 0, 0, 1, 80, 60, 40, 255]);
  const generated = Buffer.from([255, 0, 0, 255, 80, 60, 40, 120]);
  const png = (data: Buffer) => sharp(data, { raw: { width: 2, height: 1, channels: 4 } }).png().toBuffer();
  const corrected = await respectSourceAlpha(await png(generated), await png(source));
  const raw = await sharp(corrected).raw().toBuffer();
  assert.equal(raw[3], 1, "hidden red edge is not made opaque");
  assert.equal(raw[7], 120, "segmentation can still remove an opaque background");
});
