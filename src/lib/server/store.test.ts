import assert from "node:assert/strict";
import { test } from "node:test";
import { MockAgent, getGlobalDispatcher, setGlobalDispatcher } from "undici";

// Blob's write endpoint rejects the weak ETag produced by a compressed JSON read.
test("Blob JSON reads request identity encoding for strong conditional-write ETags", async () => {
  const original = getGlobalDispatcher();
  const agent = new MockAgent();
  agent.disableNetConnect();
  setGlobalDispatcher(agent);
  agent.get("https://teststore.private.blob.vercel-storage.com")
    .intercept({ path: "/jobs/large.json?cache=0", method: "GET", headers: { "accept-encoding": "identity" } })
    .reply(200, JSON.stringify({ content: "large record ".repeat(1000) }), { headers: { etag: '"version"' } });
  try {
    const { store } = await import("./store");
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_teststore_testsecret";
    const result = await store().readJson<{ content: string }>("jobs/large.json");
    assert.equal(result?.etag, '"version"');
    assert.equal(result?.value.content.length, 13000);
    agent.assertNoPendingInterceptors();
  } finally {
    setGlobalDispatcher(original);
    await agent.close();
    delete process.env.BLOB_READ_WRITE_TOKEN;
  }
});
