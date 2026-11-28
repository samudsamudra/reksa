import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the production worker cleans batches in order without requesting destinations", async (context) => {
  const wasm = new URL("../public/wasm/reksa_wasm_bg.wasm", import.meta.url);
  const responses = [];
  const fetch = context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), String(wasm));
    return new Response(await readFile(wasm), { headers: { "Content-Type": "application/wasm" } });
  });
  globalThis.self = { postMessage: (response) => responses.push(response) };
  await import("../public/url-cleaner-worker.js");

  await self.onmessage({ data: "   " });
  await self.onmessage({ data: "https://example.com/\n".repeat(101) });
  await self.onmessage({ data: "a".repeat(65537) });
  assert.equal(fetch.mock.callCount(), 0);
  assert.match(responses[0].error, /between 1 and 100/);
  assert.match(responses[1].error, /between 1 and 100/);
  assert.match(responses[2].error, /65,536/);

  await self.onmessage({ data: "https://example.com/?q=a%20b&utm_source=test#top\r\n\r\nfile:///private\nhttps://example.org/" });
  assert.deepEqual(responses[3], { entries: [
    { line: 1, url: "https://example.com/?q=a%20b#top", removed: 1 },
    { line: 3, error: "Only HTTP and HTTPS URLs are supported." },
    { line: 4, url: "https://example.org/", removed: 0 },
  ] });
  assert.equal(fetch.mock.callCount(), 1);
});
