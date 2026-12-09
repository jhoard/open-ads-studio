import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { Comfy } from "@comfyorg/sdk";
import sharp from "sharp";
import type { StageJob } from "@/lib/types";

// Isolated filesystem and fake provider transport. These tests cannot spend generation credits.
const root = await mkdtemp(path.join(os.tmpdir(), "oas-job-tests-"));
process.env.DATA_ROOT = root;
const { findJob, syncJob, toView } = await import("./jobs");
const { DATA_ROOT } = await import("./config");
assert.equal(DATA_ROOT, root);
delete process.env.BLOB_READ_WRITE_TOKEN;
process.env.COMFY_API_KEY = "test-only";
const { store } = await import("./store");
const originalFetch = globalThis.fetch;
const originalSubmit = Comfy.prototype.submit;

const record = (id: string, change: Partial<StageJob> = {}): StageJob => ({
  id, idempotencyKey: id, stage: "cutout", runId: id, label: "Recovery test", aspect: "3:4", seed: 0,
  comfyJobId: "existing-primary", status: "running", queuePosition: null, errorType: null, errorMessage: null,
  outputFile: null, outputKind: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), startedAt: null, completedAt: null, ...change,
});

function transport(options: { failDownload?: boolean; node?: string; data?: Buffer } = {}) {
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes("/assets/")) return options.failDownload ? new Response("download failed", { status: 500 }) : new Response(new Uint8Array(options.data ?? [1, 2, 3]), { headers: { "Content-Type": "image/png" } });
    if (url.includes("/jobs/")) return Response.json({
      id: "existing-primary", status: "succeeded", queue_position: null, error: null,
      started_at: "2026-12-01T00:00:00Z", completed_at: "2026-12-01T00:00:01Z",
      outputs: [{ id: "asset", node_id: options.node ?? "3", content_type: "image/png", name: "render.png", type: "image" }],
    });
    throw new Error("Unexpected provider call in test");
  };
}

test("failed downloads release the claim and the same provider job can finish on retry", async () => {
  const job = record("download-retry");
  await store().writeJson(`jobs/${job.id}.json`, job);
  transport({ failDownload: true });
  await assert.rejects(syncJob(job));
  const interrupted = await findJob(job.id);
  assert.equal(interrupted?.status, "running");
  assert.equal(interrupted?.post?.claimedAt, undefined);
  transport();
  const recovered = await syncJob(interrupted!);
  assert.equal(recovered.status, "succeeded");
  assert.equal(recovered.comfyJobId, "existing-primary");
  assert.equal(recovered.post?.claimedAt, undefined);
  assert.deepEqual(await store().readFile(`outputs/${job.id}.png`), Buffer.from([1, 2, 3]));
});

test("each cutout submission is checkpointed and ambiguous retries reuse a stable spend key", async () => {
  const job = record("checkpoint-retry", { stage: "scene-relight", glyphPaste: { align: "silhouette", packshotPath: "test.png", protectMaskPath: "mask.png", packshotCutout: "store:missing-cutout.png" } });
  await store().writeJson(`jobs/${job.id}.json`, job);
  transport({ node: "469" });
  const keys: string[] = [];
  Comfy.prototype.submit = async (_workflow, options) => {
    keys.push(options!.idempotencyKey!);
    if (keys.length === 1) return { id: "saved-render-cutout" } as never;
    throw new Error("Lost submission response");
  };
  await assert.rejects(syncJob(job), /Lost submission/);
  const checkpoint = await findJob(job.id);
  assert.equal(checkpoint?.post?.rawFile, `${job.id}.png`);
  assert.equal(checkpoint?.post?.cutoutJobId, "saved-render-cutout");
  assert.equal(checkpoint?.post?.claimedAt, undefined);
  await assert.rejects(syncJob(checkpoint!), /Lost submission/);
  assert.deepEqual(keys, ["checkpoint-retry:render-cutout", "checkpoint-retry:packshot-cutout", "checkpoint-retry:packshot-cutout"]);
  assert.equal((await findJob(job.id))?.extraFiles?.raw, `${job.id}.png`);
});

test("terminal jobs never call the provider again", async () => {
  globalThis.fetch = async () => { throw new Error("Must not call provider"); };
  const job = record("finished", { status: "succeeded", outputFile: "existing.png" });
  assert.equal(await syncJob(job), job);
});

test("a repaired file gets a new cache URL without changing the job or raw comparison", () => {
  const original = record("repaired", { status: "succeeded", outputFile: "original.final.png", extraFiles: { raw: "original.png", glyphs: "original.glyphs.png" } });
  const repaired = { ...original, outputFile: "repaired.final-v2.png", extraFiles: { ...original.extraFiles, glyphs: "repaired.glyphs-v2.png" } };
  assert.notEqual(toView(original).outputUrl, toView(repaired).outputUrl);
  assert.notEqual(toView(original).glyphsUrl, toView(repaired).glyphsUrl);
  assert.equal(toView(original).rawUrl, toView(repaired).rawUrl);
  assert.equal(toView(original).id, toView(repaired).id);
});

test("both packaging stages checkpoint one finishing cutout and publish a corrected image with its raw render retained", async () => {
  const width = 128, height = 160;
  const photo = await sharp({ create: { width, height, channels: 3, background: "#303030" } }).png().toBuffer();
  const alpha = Buffer.alloc(width * height * 4);
  for (let y = 20; y < 145; y++) for (let x = 30; x < 100; x++) alpha.set([48, 48, 48, 255], (y * width + x) * 4);
  const matte = await sharp(alpha, { raw: { width, height, channels: 4 } }).png().toBuffer();
  for (const stage of ["packaging-concept", "packaging-edit"] as const) {
    const job = record(stage, { stage });
    await store().writeJson(`jobs/${job.id}.json`, job);
    const keys: string[] = [];
    Comfy.prototype.submit = async (_workflow, options) => { keys.push(options!.idempotencyKey!); return { id: "concept-cutout" } as never; };
    transport({ node: "469", data: photo });
    const pending = await syncJob(job);
    assert.equal(pending.status, "running");
    assert.equal(pending.outputFile, null);
    assert.equal(pending.post?.cutoutJobId, "concept-cutout");
    assert.deepEqual(keys, [`${job.id}:render-cutout`]);
    transport({ node: "3", data: matte });
    const done = await syncJob(pending);
    assert.equal(done.status, "succeeded");
    assert.equal(done.outputFile, `${job.id}.quality.png`);
    assert.equal(done.extraFiles?.raw, `${job.id}.png`);
    assert.equal(done.extraFiles?.renderCutout, `${job.id}.render-cutout.png`);
    assert.deepEqual(await store().readFile(`outputs/${job.id}.png`), photo);
    assert.deepEqual(keys, [`${job.id}:render-cutout`]);
  }
});

test("an uncertain concept cutout submission keeps its key and a failed matte finishes with an error and retained raw output", async () => {
  const job = record("concept-retry", { stage: "packaging-edit" });
  const image = await sharp({ create: { width: 128, height: 160, channels: 3, background: "#303030" } }).png().toBuffer();
  await store().writeJson(`jobs/${job.id}.json`, job);
  const keys: string[] = [];
  Comfy.prototype.submit = async (_workflow, options) => {
    keys.push(options!.idempotencyKey!);
    if (keys.length === 1) throw new Error("Submission reply lost");
    return { id: "same-concept-cutout" } as never;
  };
  transport({ node: "469", data: image });
  await assert.rejects(syncJob(job), /Submission reply lost/);
  const checkpoint = await findJob(job.id);
  assert.equal(checkpoint?.post?.rawFile, `${job.id}.png`);
  const pending = await syncJob(checkpoint!);
  assert.deepEqual(keys, ["concept-retry:render-cutout", "concept-retry:render-cutout"]);
  const empty = await sharp({ create: { width: 128, height: 160, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  transport({ node: "3", data: empty });
  const failed = await syncJob(pending);
  assert.equal(failed.status, "failed");
  assert.equal(failed.errorType, "concept_finishing_failed");
  assert.equal(failed.outputFile, null);
  assert.equal(failed.extraFiles?.raw, `${job.id}.png`);
  assert.deepEqual(await store().readFile(`outputs/${job.id}.png`), image);
  globalThis.fetch = async () => { throw new Error("Failed terminal jobs must not resubmit"); };
  assert.equal(await syncJob(failed), failed);
});

test.after(async () => {
  globalThis.fetch = originalFetch;
  Comfy.prototype.submit = originalSubmit;
  await rm(root, { recursive: true, force: true });
});
