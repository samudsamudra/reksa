import assert from "node:assert/strict";
import test from "node:test";
import { detectFormat, profileFile } from "../public/file-profile.mjs";
import { prepareDownloadLink } from "../lib/direct-download.mjs";

test("file profile identifies signatures and hashes arbitrary bytes", async () => {
  assert.equal(detectFormat(Buffer.from("%PDF-1.7")), "PDF");
  assert.equal(detectFormat(Buffer.from("RIFF1234WEBP")), "WebP");
  assert.equal(detectFormat(Buffer.from("RIFF")), "Unrecognized");
  assert.deepEqual(await profileFile(Buffer.from("abc")), {
    format: "Unrecognized", size: 3, header: "61 62 63",
    sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  });
});

test("direct links preserve signed query strings and reject credentials and unsafe schemes", () => {
  const href = "https://example.org/download?sig=a%2Fb&key=x+y#file";
  assert.deepEqual(prepareDownloadLink(href), { href, host: "example.org", secure: true });
  for (const input of ["javascript:alert(1)", "https://user:pass@example.org", "https://example.org\\evil", "https:///"]) {
    assert.throws(() => prepareDownloadLink(input));
  }
});
