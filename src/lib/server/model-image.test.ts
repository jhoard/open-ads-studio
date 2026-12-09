import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
const root = await mkdtemp(path.join(os.tmpdir(), "model-image-"));
process.env.DATA_ROOT = root;
delete process.env.BLOB_READ_WRITE_TOKEN;
const { modelImage } = await import("./model-image");
const { buildWorkflow } = await import("./workflows");

test("transparent references are safely matted for models while their originals remain unchanged", async () => {
  const input = path.join(root, "reference.png"), opaque = path.join(root, "opaque.png");
  await sharp(Buffer.from([255, 0, 0, 1, 80, 60, 40, 255]), { raw: { width: 2, height: 1, channels: 4 } }).png().toFile(input);
  await sharp({ create: { width: 2, height: 1, channels: 3, background: "#abcdef" } }).png().toFile(opaque);
  const original = await readFile(input);
  const first = await modelImage(input), second = await modelImage(input);
  assert.equal(first, second);
  assert.equal(await modelImage(opaque), opaque);
  const { data, info } = await sharp(first).raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 3);
  assert.ok(Math.abs(data[0] - data[1]) < 5, "hidden red is not exposed");
  assert.deepEqual([...data.subarray(3, 6)], [80, 60, 40], "opaque artwork is unchanged");
  assert.deepEqual(await readFile(input), original);
});

test("packaging edits and both video keyframes use safe RGB inputs; Reveal bypasses rectangular pasting", async () => {
  const input = path.join(root, "frames.png");
  await sharp({ create: { width: 160, height: 200, channels: 4, background: { r: 255, g: 0, b: 0, alpha: .01 } } }).png().toFile(input);
  for (const stage of ["packaging-edit", "vfx-ltx", "vfx-reveal", "hero-h3"] as const) {
    const bindings = new Map<string, unknown>();
    const client = { workflows: { fromFile: async () => ({ setInput: (node: string, name: string, value: unknown) => bindings.set(`${node}.${name}`, value) }) }, assets: { fromFile: (file: string) => file } };
    await buildWorkflow(client as never, stage, { imagePath: input, endImagePath: input, pasteRect: { x: 20, y: 30, width: 100, height: 140 }, postProcessLabel: true, aspect: "3:4", prompt: "Test", seed: 1 });
    for (const [key, value] of bindings) if (/^(78|98|200|114|131)\.image$/.test(key)) {
      assert.notEqual(value, input);
      assert.equal((await sharp(value as string).metadata()).hasAlpha, false);
    }
    if (stage === "vfx-reveal") assert.deepEqual(bindings.get("92:97.images"), ["92:95", 0]);
    if (stage === "hero-h3") assert.deepEqual(bindings.get("105:91.images"), ["105:10", 0]);
  }
});
test.after(async () => { await rm(root, { recursive: true, force: true }); });
