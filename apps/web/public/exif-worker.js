import init, { readExif } from "./wasm/reksa_wasm.js";

self.onmessage = async ({ data }) => {
  try {
    await init();
    const values = readExif(new Uint8Array(data));
    const truncated = values.length % 2 === 1;
    const fields = [];
    for (let index = 0; index + 1 < values.length; index += 2) {
      fields.push({ name: values[index], value: values[index + 1] });
    }
    self.postMessage({ fields, truncated });
  } catch (error) {
    self.postMessage({ error: typeof error === "string" ? error : "Could not start local EXIF inspection." });
  }
};
