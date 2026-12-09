import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { buildGlyphMask } from "../glyph-mask";
import { pasteGlyphs } from "./glyph-paste";

test("upload restoration removes shifted model ink using the model background and keeps the scene untouched", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "glyph-paste-"));
  const width = 96, height = 96;
  const luma = new Float32Array(width * height).fill(40);
  const edited = Buffer.alloc(width * height * 3, 70);
  for (let y = 30; y <= 65; y++) for (let x = 30; x <= 32; x++) luma[y * width + x] = 230;
  for (let y = 30; y <= 65; y++) for (let x = 34; x <= 36; x++) for (let c = 0; c < 3; c++) edited[(y * width + x) * 3 + c] = 220;
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < luma.length; i++) rgb.fill(luma[i], i * 3, i * 3 + 3);
  try {
    const mask = buildGlyphMask(luma, null, width, height, [{ x: .1, y: .1, width: .8, height: .8 }], 30);
    await Promise.all([
      sharp(rgb, { raw: { width, height, channels: 3 } }).png().toFile(path.join(dir, "source.png")),
      sharp(edited, { raw: { width, height, channels: 3 } }).png().toFile(path.join(dir, "model.png")),
      sharp(Buffer.from(mask), { raw: { width, height, channels: 1 } }).png().toFile(path.join(dir, "mask.png")),
    ]);
    await pasteGlyphs(path.join(dir, "source.png"), path.join(dir, "model.png"), path.join(dir, "mask.png"), { scaleX: 1, scaleY: 1, dx: 0, dy: 0, score: 1 }, path.join(dir, "final.png"), { box: { x: 10, y: 10, width: 76, height: 76 }, reflection: false, pasteBand: 0, repairBackground: true });
    const result = await sharp(path.join(dir, "final.png")).removeAlpha().raw().toBuffer();
    assert.ok(result[(45 * width + 31) * 3] > 200, "source lettering restored");
    assert.ok(Math.abs(result[(45 * width + 36) * 3] - 70) <= 3, "shifted model lettering erased into its own material");
    assert.equal(result[(5 * width + 5) * 3], 70, "unprotected scene unchanged");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
