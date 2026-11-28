import init, { cleanJpeg, inspectJpeg } from "./wasm/reksa_wasm.js";

let ready;

self.onmessage = async ({ data }) => {
  try {
    await (ready ??= init());
    const input = new Uint8Array(data.bytes);
    const before = inspectJpeg(input);
    if (data.clean) {
      const output = cleanJpeg(input);
      const after = inspectJpeg(output);
      if (after.some(Boolean)) throw "Verification detected remaining targeted metadata.";
      self.postMessage({ before, after, output }, [output.buffer]);
    } else {
      self.postMessage({ before });
    }
  } catch (error) {
    self.postMessage({ error: typeof error === "string" ? error : "JPEG processing failed." });
  }
};
