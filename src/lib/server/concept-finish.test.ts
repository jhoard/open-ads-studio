import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { finishConcept } from "./concept-finish";

test("concept finishing lifts dark material and cleans its boundary while retaining the newly generated artwork", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "concept-finish-"));
  const width = 120, height = 160, rgb = Buffer.alloc(width * height * 3, 210), rgba = Buffer.alloc(width * height * 4);
  for (let y = 30; y < 140; y++) for (let x = 30; x < 90; x++) {
    const i = y * width + x;
    rgb.fill(25, i * 3, i * 3 + 3);
    if (x >= 55 && x <= 58 && y >= 60 && y < 100) rgb.fill(230, i * 3, i * 3 + 3);
    rgba.set([...rgb.subarray(i * 3, i * 3 + 3), 255], i * 4);
  }
  rgb.set([255, 0, 0], (70 * width + 29) * 3);
  try {
    const input = path.join(root, "generated.png"), cutout = path.join(root, "matte.png"), output = path.join(root, "final.png");
    await sharp(rgb, { raw: { width, height, channels: 3 } }).png().toFile(input);
    await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toFile(cutout);
    await finishConcept(input, cutout, output);
    const result = await sharp(output).removeAlpha().raw().toBuffer();
    assert.ok(result[(80 * width + 45) * 3] > 25 && result[(80 * width + 45) * 3] < 40);
    assert.ok(result[(80 * width + 56) * 3] >= 230, "new artwork survives");
    const edge = (70 * width + 29) * 3;
    assert.ok(Math.abs(result[edge] - result[edge + 1]) < 5);
    assert.equal(result[(5 * width + 5) * 3], 210, "distant background is unchanged");
    const empty = path.join(root, "empty.png");
    await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toFile(empty);
    await assert.rejects(finishConcept(input, empty, output), /isolated safely/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
