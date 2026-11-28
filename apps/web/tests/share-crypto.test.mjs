import assert from "node:assert/strict";
import test from "node:test";
import { createShareLink, decryptShare, encryptShare, parseShareFragment } from "../lib/share-crypto.mjs";

test("encrypts file bytes with a fresh key and rejects altered data", async () => {
  const source = Uint8Array.of(42, 0, 255);
  const original = await encryptShare(source.buffer);
  const second = await encryptShare(source.buffer);
  assert.notEqual(original.key, second.key);
  assert.notDeepEqual(original.ciphertext, second.ciphertext);
  assert.deepEqual(await decryptShare(original.ciphertext, original.key), source);
  await assert.rejects(decryptShare(original.ciphertext, second.key), /authenticate/);
  original.ciphertext[8] ^= 1;
  await assert.rejects(decryptShare(original.ciphertext, original.key), /authenticate/);
});

test("links keep both secrets out of the HTTP path and reject ambiguous fragments", async () => {
  const { key } = await encryptShare(new ArrayBuffer(0));
  const accessToken = Buffer.alloc(32, 31).toString("base64url");
  const id = "79b400df-a72b-4c8a-8bf8-c45a19a2cf85";
  const link = new URL(createShareLink("https://example.com", id, accessToken, key));
  assert.equal(link.pathname, `/share/${id}`);
  assert.equal(link.search, "");
  assert.deepEqual(parseShareFragment(link.hash), { accessToken, key });
  assert.throws(() => parseShareFragment(`${link.hash}&key=${key}`), /Invalid share link/);
  assert.throws(() => createShareLink("http://example.com", id, accessToken, key), /requires HTTPS/);
});
