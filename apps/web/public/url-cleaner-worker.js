import init, { cleanTrackingUrl } from "./wasm/reksa_wasm.js";

let ready;

self.onmessage = async ({ data }) => {
  try {
    ready ??= init().catch((error) => {
      ready = undefined;
      throw error;
    });
    await ready;
    const result = cleanTrackingUrl(data);
    try {
      self.postMessage({ url: result.url, removed: result.removedParameters });
    } finally {
      result.free();
    }
  } catch (error) {
    self.postMessage({ error: typeof error === "string" ? error : "The local cleaner could not run. Please retry." });
  }
};
