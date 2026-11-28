import assert from "node:assert/strict";
import test from "node:test";
import { DOWNLOAD_LIMIT, fetchPrivateFile } from "../lib/private-fetch.mjs";

test("downloads file bytes without browser credentials or referral metadata", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://example.org/file");
    for (const [key, value] of Object.entries({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store", mode: "cors" })) {
      assert.equal(init[key], value);
    }
    return new Response("file contents");
  });
  assert.equal(await (await fetchPrivateFile("https://example.org/file")).text(), "file contents");
  await assert.rejects(fetchPrivateFile("http://example.org/file"), /require HTTPS/);
  assert.equal(fetch.mock.callCount(), 1);
});

test("rejects partial and oversized downloads", async (context) => {
  const fetch = context.mock.method(globalThis, "fetch", async () => new Response("partial", { status: 206 }));
  await assert.rejects(fetchPrivateFile("https://example.org/file"), /complete file/);
  fetch.mock.mockImplementation(async () => new Response("oversized", { headers: { "Content-Length": String(DOWNLOAD_LIMIT + 1) } }));
  await assert.rejects(fetchPrivateFile("https://example.org/file"), /32 MiB/);
});
