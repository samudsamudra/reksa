import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("the scanner worker returns line numbers and never sends source values", async (context) => {
  const wasm = new URL("../public/wasm/reksa_wasm_bg.wasm", import.meta.url);
  const replies = [];
  const fetch = context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), String(wasm));
    return new Response(await readFile(wasm), { headers: { "Content-Type": "application/wasm" } });
  });
  globalThis.self = { postMessage: (reply) => replies.push(reply) };
  await import("../public/secret-scanner-worker.js");
  const bytes = new TextEncoder().encode("regular=value\nDEMO_API_KEY=synthetic-secret\n");
  await self.onmessage({ data: bytes.buffer });
  assert.deepEqual(replies, [{ findings: [{ line: 2, kind: 2 }], truncated: false }]);
  assert.equal(fetch.mock.callCount(), 1);
});
