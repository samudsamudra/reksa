import init, { readExif } from "./wasm/reksa_wasm.js";
import { profileFile } from "./file-profile.mjs";

self.onmessage = async ({ data }) => {
  try {
    const bytes = new Uint8Array(data);
    const profile = await profileFile(bytes);
    const fields = [];
    let truncated = false;
    let exifStatus = "not-found";
    try {
      await init();
      const values = readExif(bytes);
      truncated = values.length % 2 === 1;
      for (let index = 0; index + 1 < values.length; index += 2) {
        fields.push({ name: values[index], value: values[index + 1] });
      }
      if (fields.length) exifStatus = "found";
    } catch {
      exifStatus = "unreadable";
    }
    self.postMessage({ profile, fields, truncated, exifStatus });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "Could not profile the file locally." });
  }
};
