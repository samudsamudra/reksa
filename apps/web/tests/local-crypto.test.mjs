import assert from "node:assert/strict";
import test from "node:test";
import { decryptFile, encryptFile } from "../app/tools/file-encryption/local-crypto.mjs";

const phrase = "correct horse battery staple";

test("files round trip and each encryption uses fresh randomness", async () => {
  const input = Uint8Array.of(0, 13, 255, 5).buffer;
  const first = await encryptFile(input, phrase);
  const second = await encryptFile(input, phrase);
  assert.notDeepEqual(first, second);
  assert.deepEqual(await decryptFile(first.buffer, phrase), new Uint8Array(input));
});

test("rejects wrong passwords, modified ciphertext, and unsupported containers", async () => {
  const encrypted = await encryptFile(new ArrayBuffer(0), phrase);
  await assert.rejects(decryptFile(encrypted.buffer, "another long passphrase"), /Decryption failed/);
  encrypted[encrypted.length - 1] ^= 1;
  await assert.rejects(decryptFile(encrypted.buffer, phrase), /Decryption failed/);
  await assert.rejects(decryptFile(new ArrayBuffer(8), phrase), /supported REKSA/);
});
