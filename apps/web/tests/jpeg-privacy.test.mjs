import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("JPEG worker reports and removes metadata without transferring the file", async (context) => {
  const wasm = new URL("../public/wasm/reksa_wasm_bg.wasm", import.meta.url);
  const responses = [];
  const fetch = context.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(String(url), String(wasm));
    return new Response(await readFile(wasm), { headers: { "Content-Type": "application/wasm" } });
  });
  globalThis.self = { postMessage: (response) => responses.push(response) };
  await import("../public/jpeg-worker.js");

  const scan = [255, 192, 0, 2, 255, 218, 0, 2, 1, 255, 217];
  const fixture = Uint8Array.from([255, 216, 255, 254, 0, 3, 65, ...scan]);
  await self.onmessage({ data: { bytes: fixture.buffer, clean: true } });
  assert.deepEqual([...responses[0].before], [0, 0, 0, 1, 0, 0, 0]);
  assert.ok(responses[0].after.every((count) => count === 0));
  assert.deepEqual([...responses[0].output], [255, 216, ...scan]);

  await self.onmessage({ data: { bytes: new ArrayBuffer(0), clean: false } });
  assert.deepEqual(responses[1], { error: "Select a JPEG file." });
  assert.equal(fetch.mock.callCount(), 1);
});
