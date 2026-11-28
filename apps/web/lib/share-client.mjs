import { createShareLink, decryptShare, encryptShare, parseShareFragment } from "./share-crypto.mjs";

const API = "http://127.0.0.1:8080/v1/shares";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const MAX_SHARE_BYTES = 16 * 1024 * 1024;

export function localShareEnabled() {
  return process.env.NEXT_PUBLIC_REKSA_LOCAL_SHARE === "1" &&
    typeof window !== "undefined" &&
    ["http://127.0.0.1:3000", "http://localhost:3000"].includes(window.location.origin);
}

async function request(url, init) {
  if (!localShareEnabled()) throw new Error("Local Secure Share is disabled.");
  try {
    return await fetch(url, {
      ...init, credentials: "omit", cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("Could not reach the local Secure Share API.");
  }
}

export async function uploadShare(file) {
  if (file.size > MAX_SHARE_BYTES) throw new Error("Select a file up to 16 MiB.");
  const { ciphertext, key } = await encryptShare(await file.arrayBuffer());
  const response = await request(API, {
    method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: ciphertext,
  });
  if (!response.ok) throw new Error("The encrypted upload failed.");
  const { id, accessToken, revokeToken, expiresInSeconds, maxDownloads } = await response.json();
  return {
    id, revokeToken, expiresInSeconds, maxDownloads,
    link: createShareLink(window.location.origin, id, accessToken, key),
  };
}

export async function downloadShare(id, fragment) {
  if (!ID.test(id)) throw new Error("Invalid share link.");
  const { accessToken, key } = parseShareFragment(fragment);
  const response = await request(`${API}/${id}/download`, {
    method: "POST", headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (response.status === 404) throw new Error("This share is unavailable, expired, revoked, or out of downloads.");
  if (!response.ok) throw new Error("Could not retrieve the encrypted file.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing encrypted file.");
  const parts = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_SHARE_BYTES + 36) throw new Error("The encrypted share exceeds the size limit.");
      parts.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const ciphertext = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    ciphertext.set(part, offset);
    offset += part.byteLength;
  }
  return decryptShare(ciphertext, key);
}

export async function revokeShare(id, token) {
  if (!ID.test(id)) throw new Error("Invalid share ID.");
  const response = await request(`${API}/${id}`, {
    method: "DELETE", headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Could not revoke the link.");
}
