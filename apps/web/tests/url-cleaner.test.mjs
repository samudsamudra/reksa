import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the production worker cleans URLs without requesting destinations", async () => {
  const wasm = new URL("../public/wasm/reksa_wasm_bg.wasm", import.meta.url);
  const requests = [];
  const responses = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    assert.equal(String(url), String(wasm));
    return new Response(await readFile(wasm), {
      headers: { "Content-Type": "application/wasm" },
    });
  };
  globalThis.self = { postMessage: (response) => responses.push(response) };
  await import("../public/url-cleaner-worker.js");
  await self.onmessage({ data: "https://example.com/?q=a%20b&utm_source=test#top" });
  await self.onmessage({ data: "file:///private" });
  assert.deepEqual(responses, [
    { url: "https://example.com/?q=a%20b#top", removed: 1 },
    { error: "Only HTTP and HTTPS URLs are supported." },
  ]);
  assert.deepEqual(requests, [String(wasm)]);
});
