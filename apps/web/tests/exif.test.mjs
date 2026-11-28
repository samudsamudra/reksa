import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import init, { readExif } from "../public/wasm/reksa_wasm.js";

test("EXIF is read from TIFF and embedded WebP without decoding pixels", async () => {
  const wasm = await readFile(new URL("../public/wasm/reksa_wasm_bg.wasm", import.meta.url));
  await init({ module_or_path: wasm });
  const tiff = Buffer.from("49492a0008000000010012010300010000000100000000000000", "hex");
  const riff = Buffer.alloc(20);
  riff.write("RIFF");
  riff.writeUInt32LE(riff.length + tiff.length - 8, 4);
  riff.write("WEBPEXIF", 8);
  riff.writeUInt32LE(tiff.length, 16);
  for (const fixture of [tiff, Buffer.concat([riff, tiff])]) {
    const fields = readExif(fixture);
    assert.match(fields[0], /Orientation/);
    assert.match(fields[1], /row|top|1/i);
  }
  assert.throws(() => readExif(Buffer.from("unsupported")));
});
