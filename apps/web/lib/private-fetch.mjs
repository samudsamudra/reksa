import { prepareDownloadLink } from "./direct-download.mjs";

export const DOWNLOAD_LIMIT = 32 * 1024 * 1024;

export async function fetchPrivateFile(input, signal) {
  const link = prepareDownloadLink(input);
  if (!link.secure) throw new Error("Private downloads require HTTPS.");
  const response = await fetch(link.href, {
    mode: "cors", credentials: "omit", referrerPolicy: "no-referrer",
    redirect: "error", cache: "no-store", signal,
  });
  if (!response.ok || response.status === 206 || !response.body) {
    throw new Error("The destination did not return a complete file.");
  }
  const reader = response.body.getReader();
  const pieces = [];
  let size = 0;
  try {
    if (Number(response.headers.get("content-length")) > DOWNLOAD_LIMIT) {
      throw new Error("The file exceeds the 32 MiB limit.");
    }
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > DOWNLOAD_LIMIT) throw new Error("The file exceeds the 32 MiB limit.");
      pieces.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  return new Blob(pieces, { type: "application/octet-stream" });
}
