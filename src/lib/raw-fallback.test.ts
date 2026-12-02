import assert from "node:assert/strict";
import { test } from "node:test";
import { RAW_RENDER_WARNING, rawFallback } from "./raw-fallback";
import type { Creative } from "./studio";

const creative = (changes: Partial<Creative> = {}): Creative => ({
  id: "job", recipe: "scene", demo: false, stage: "scene-relight", runId: "job", label: "Scene", aspect: "3:4", seed: 0,
  comfyJobId: "", status: "failed", queuePosition: null, errorType: "glyph_paste_failed", errorMessage: "The label could not be restored.",
  createdAt: "2026-12-02T12:00:00Z", startedAt: null, completedAt: null,
  outputUrl: null, outputKind: null, rawUrl: "/api/jobs/job/output?file=raw", glyphsUrl: null,
  labelMatch: null, modelLabelMatch: null, waitTimeoutSeconds: 0, ...changes,
});

test("a failed label restoration offers the saved model render", () => {
  assert.deepEqual(rawFallback(creative()), { kind: "image", url: "/api/jobs/job/output?file=raw", downloadUrl: "/api/jobs/job/output?file=raw&download" });
});

test("a failed clip restoration offers the raw clip as video", () => {
  assert.equal(rawFallback(creative({ stage: "vfx-ltx", errorType: "clip_paste_failed" }))?.kind, "video");
});

test("the recorded output kind wins over the stage", () => {
  assert.equal(rawFallback(creative({ stage: "vfx-ltx", outputKind: "image" }))?.kind, "image");
});

test("a failure with no saved render offers nothing", () => {
  assert.equal(rawFallback(creative({ rawUrl: null })), null);
});

test("finished and in-flight jobs use their normal preview, not the fallback", () => {
  assert.equal(rawFallback(creative({ status: "succeeded", outputUrl: "/final.png" })), null);
  assert.equal(rawFallback(creative({ status: "running" })), null);
});

test("example renders never use the fallback", () => {
  assert.equal(rawFallback(creative({ demo: true })), null);
});

test("the warning says the artwork is not the customer's and contains no em dash", () => {
  assert.match(RAW_RENDER_WARNING, /not your artwork/);
  assert.doesNotMatch(RAW_RENDER_WARNING, /\u2014/);
});
