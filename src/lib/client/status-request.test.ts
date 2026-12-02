import assert from "node:assert/strict";
import { test } from "node:test";
import { requestStatus } from "./status-request";

test("HTML access pages and server failures become visible errors", async () => {
  const html = await requestStatus("/job", "one", { fetcher: async () => new Response("<html>Log in</html>") });
  assert.ok("error" in html);
  const server = await requestStatus("/job", "one", { fetcher: async () => Response.json({ error: "Finishing unavailable" }, { status: 503 }) });
  assert.deepEqual(server, { error: "Finishing unavailable" });
});

test("a hung request aborts and preserves an actionable saved-job message", async () => {
  const result = await requestStatus("/job", "one", { timeoutMs: 10, fetcher: async (_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  }) });
  assert.ok("error" in result && result.error.includes("saved"));
});

test("Check status resumes only the requested job and rejects mismatched responses", async () => {
  const result = await requestStatus("/api/jobs/one", "one", { resume: true, fetcher: async (url, init) => {
    assert.equal(url, "/api/jobs/one");
    assert.equal(init?.method, "POST");
    return Response.json({ id: "one", status: "running" });
  } });
  assert.deepEqual(result, { id: "one", status: "running" });
  const wrong = await requestStatus("/job", "one", { fetcher: async () => Response.json({ id: "two", status: "running" }) });
  assert.ok("error" in wrong);
});
