import assert from "node:assert/strict";
import { test } from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { pasteClip, probeClip, alignToClip } from "./clip-paste";
import { ffmpegPath, ffprobePath } from "./binaries";
const run = promisify(execFile);

test("video finishing preserves actual dimensions, rational frame rate and audio while keeping print and exposure stable", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "clip-quality-"));
  const width = 192, height = 256, pixels = width * height, frames = 6;
  const source = Buffer.alloc(pixels * 3, 235), sourceMatte = Buffer.alloc(pixels * 4), renderMatte = Buffer.alloc(pixels * 4), mask = Buffer.alloc(pixels);
  for (let y = 40; y < 224; y++) for (let x = 48; x < 145; x++) {
    const i = y * width + x;
    source.set([40, 30, 20], i * 3);
    if (y >= 120 && y < 155) source.set([220, 170, 60], i * 3);
    if ((y >= 70 && y < 100 && x >= 90 && x <= 92) || (y >= 130 && y < 150 && x >= 90 && x <= 92)) {
      source.fill(y < 120 ? 230 : 20, i * 3, i * 3 + 3); mask[i] = 255;
    }
    sourceMatte.set([...source.subarray(i * 3, i * 3 + 3), 255], i * 4);
    renderMatte.set([40, 30, 20, 255], i * 4);
  }
  renderMatte.set([255, 0, 0, 255], (135 * width + 47) * 4);
  try {
    await mkdir(path.join(root, "input"));
    const packshot = path.join(root, "source.png"), maskFile = path.join(root, "mask.png"), sourceAlpha = path.join(root, "source-alpha.png"), renderAlpha = path.join(root, "render-alpha.png");
    await Promise.all([
      sharp(source, { raw: { width, height, channels: 3 } }).png().toFile(packshot),
      sharp(mask, { raw: { width, height, channels: 1 } }).png().toFile(maskFile),
      sharp(sourceMatte, { raw: { width, height, channels: 4 } }).png().toFile(sourceAlpha),
      sharp(renderMatte, { raw: { width, height, channels: 4 } }).png().toFile(renderAlpha),
    ]);
    for (let frame = 0; frame < frames; frame++) {
      const rgb = Buffer.alloc(pixels * 3, 210), light = frame < 4 ? 1 : 3;
      for (let y = 40; y < 224; y++) for (let x = 48; x < 145; x++) {
        const i = y * width + x;
        rgb.set([15 * light, 12 * light, 10 * light], i * 3);
        if (y >= 120 && y < 155) rgb.set([170, 130, 45], i * 3);
        if (y >= 70 && y < 100 && x >= 92 && x <= 94) rgb.fill(90, i * 3, i * 3 + 3);
      }
      rgb.set([255, 0, 0], (135 * width + 47) * 3);
      await sharp(rgb, { raw: { width, height, channels: 3 } }).png().toFile(path.join(root, "input", `${String(frame + 1).padStart(4, "0")}.png`));
    }
    const input = path.join(root, "input.mp4"), output = path.join(root, "final.mp4"), work = path.join(root, "work");
    await run(await ffmpegPath(), ["-v", "error", "-y", "-framerate", "24000/1001", "-i", path.join(root, "input", "%04d.png"), "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=0.4", "-t", String(frames * 1001 / 24000), "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-c:a", "aac", input]);
    const align = alignToClip({ scaleX: 1, scaleY: 1, dx: 0, dy: 0, score: 1 }, { width, height }, await probeClip(input));
    const scores = await pasteClip(input, output, packshot, maskFile, align, work, { box: { x: 48, y: 40, width: 97, height: 184 }, reflection: false, repairBackground: true, preservePrintBrightness: true, productMattes: { source: sourceAlpha, render: renderAlpha } });
    assert.equal(scores.length, frames);
    assert.deepEqual(await probeClip(output), { width, height, rate: "24000/1001" });
    const info = JSON.parse((await run(await ffprobePath(), ["-v", "error", "-count_frames", "-show_entries", "stream=codec_type,nb_read_frames,sample_rate", "-of", "json", output])).stdout);
    assert.equal(Number(info.streams.find((s: { codec_type: string }) => s.codec_type === "video").nb_read_frames), frames);
    assert.equal(info.streams.find((s: { codec_type: string }) => s.codec_type === "audio").sample_rate, "48000");
    const decoded = async (folder: string, frame: number) => sharp(path.join(work, folder, `${String(frame).padStart(4, "0")}.png`)).removeAlpha().raw().toBuffer();
    const first = await decoded("pasted", 1), second = await decoded("pasted", 2), last = await decoded("pasted", frames), rawLast = await decoded("frames", frames);
    const body = (60 * width + 65) * 3, ink = (85 * width + 91) * 3, edge = (135 * width + 47) * 3;
    assert.ok(first[ink] >= 220 && last[ink] >= 220, "source lettering remains readable");
    assert.ok(Math.abs(first[body] - second[body]) <= 2, "identical lighting does not flicker");
    assert.ok(last[body] > rawLast[body] + 5, "later frames reuse the first exposure curve instead of renormalizing");
    assert.ok(Math.abs(first[edge] - first[edge + 1]) < 20, "colored edge protrusion is cleaned");
    const rawFirst = await decoded("frames", 1);
    assert.deepEqual([...first.subarray(0, 3)], [...rawFirst.subarray(0, 3)], "unrelated scene is untouched");
    const silent = path.join(root, "silent.mp4"), silentOutput = path.join(root, "silent-final.mp4");
    await run(await ffmpegPath(), ["-v", "error", "-y", "-i", input, "-map", "0:v:0", "-c:v", "copy", "-an", silent]);
    await pasteClip(silent, silentOutput, packshot, maskFile, align, path.join(root, "silent-work"), { box: { x: 48, y: 40, width: 97, height: 184 }, reflection: false, repairBackground: true, preservePrintBrightness: true });
    const streams = JSON.parse((await run(await ffprobePath(), ["-v", "error", "-show_entries", "stream=codec_type", "-of", "json", silentOutput])).stdout).streams;
    assert.deepEqual(streams.map((s: { codec_type: string }) => s.codec_type), ["video"], "silent videos remain valid without inventing audio");
  } finally { await rm(root, { recursive: true, force: true }); }
});
