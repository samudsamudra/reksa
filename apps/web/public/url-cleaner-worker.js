import init, { cleanTrackingUrl } from "./wasm/reksa_wasm.js";

const MAX_INPUT = 65_536;
const MAX_URLS = 100;
const MAX_URL_LENGTH = 16_384;
let ready;

function cleanRow({ line, url }) {
  if (url.length > MAX_URL_LENGTH) return { line, error: "This URL is too long." };
  try {
    const result = cleanTrackingUrl(url);
    try {
      return { line, url: result.url, removed: result.removedParameters };
    } finally {
      result.free();
    }
  } catch (error) {
    if (typeof error !== "string") throw error;
    return { line, error };
  }
}

self.onmessage = async ({ data }) => {
  if (typeof data !== "string" || data.length > MAX_INPUT) {
    self.postMessage({ error: "Enter up to 65,536 characters." });
    return;
  }
  const entries = data.split(/\r\n|\r|\n/)
    .map((text, index) => ({ line: index + 1, url: text.trim() }))
    .filter(({ url }) => url.length > 0);
  if (!entries.length || entries.length > MAX_URLS) {
    self.postMessage({ error: "Enter between 1 and 100 URLs, one per line." });
    return;
  }
  try {
    ready ??= init().catch((error) => {
      ready = undefined;
      throw error;
    });
    await ready;
    self.postMessage({ entries: entries.map(cleanRow) });
  } catch {
    self.postMessage({ error: "The local cleaner could not run. Please retry." });
  }
};
