import assert from "node:assert/strict";
import test from "node:test";
import { pngDimensions, redactionRect } from "../app/tools/redact/redaction.mjs";

function header(width, height) {
  const bytes = new ArrayBuffer(33);
  const view = new DataView(bytes);
  [0x89504e47, 0x0d0a1a0a, 13, 0x49484452, width, height].forEach((value, index) => view.setUint32(index * 4, value));
  return bytes;
}

test("PNG bounds are enforced before browser decode", () => {
  assert.deepEqual(pngDimensions(header(800, 600)), { width: 800, height: 600 });
  assert.throws(() => pngDimensions(header(4096, 4096)), /megapixels/);
  assert.throws(() => pngDimensions(new ArrayBuffer(33)), /valid PNG/);
});

test("redactions are nonempty integer rectangles inside the image", () => {
  const image = { width: 20, height: 10 };
  const rectangle = { x: 15, y: 5, width: 5, height: 5 };
  assert.deepEqual(redactionRect(image, rectangle), rectangle);
  assert.throws(() => redactionRect(image, { ...rectangle, width: 6 }), /fits/);
  assert.throws(() => redactionRect(image, { ...rectangle, x: 1.5 }), /fits/);
});
