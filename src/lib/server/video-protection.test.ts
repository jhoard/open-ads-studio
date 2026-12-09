import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
const root = await mkdtemp(path.join(os.tmpdir(), "reveal-ink-"));
process.env.DATA_ROOT = root;
delete process.env.BLOB_READ_WRITE_TOKEN;
const { revealProtection } = await import("./video-protection");
const { store } = await import("./store");

test("Reveal protects sleeve ink instead of the whole rectangle or moving chocolate", async () => {
  const rect = { x: 336, y: 392, width: 424, height: 812 };
  const ref = await revealProtection(path.join(process.cwd(), "assets/tauvel/reveal-end.png"), rect);
  const data = await store().readFile(ref.slice("store:".length));
  assert.ok(data);
  const { data: mask, info } = await sharp(data).greyscale().raw().toBuffer({ resolveWithObject: true });
  let selected = 0;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (mask[y * info.width + x]) {
    selected++;
    assert.ok(x >= rect.x - 1 && x <= rect.x + rect.width && y >= rect.y - 1 && y <= rect.y + rect.height);
  }
  assert.ok(selected > 1000 && selected < rect.width * rect.height * .4);
  assert.equal(await revealProtection(path.join(process.cwd(), "assets/tauvel/reveal-end.png"), rect), ref, "retries reuse the same immutable mask");
});
test.after(async () => { await rm(root, { recursive: true, force: true }); });
