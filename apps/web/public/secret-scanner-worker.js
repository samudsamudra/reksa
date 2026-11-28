import init, { scanSecrets } from "./wasm/reksa_wasm.js";

self.onmessage = async ({ data }) => {
  try {
    await init();
    const result = scanSecrets(new Uint8Array(data));
    const findings = [];
    for (let index = 1; index < result.length; index += 2) {
      findings.push({ line: result[index], kind: result[index + 1] });
    }
    self.postMessage({ findings, truncated: Boolean(result[0]) });
  } catch (error) {
    self.postMessage({ error: typeof error === "string" ? error : "Could not scan this file locally." });
  }
};
