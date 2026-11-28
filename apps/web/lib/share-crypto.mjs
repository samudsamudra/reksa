const MAX_BYTES = 16 * 1024 * 1024;
const MAGIC = new TextEncoder().encode("RKSASH01");
const HEADER_BYTES = 20;
const TAG_BYTES = 16;
const CAPABILITY = /^[A-Za-z0-9_-]{43}$/;
const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decode(value) {
  if (typeof value !== "string" || !CAPABILITY.test(value)) throw new Error("Invalid share capability.");
  const bytes = Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/") + "="), (character) => character.charCodeAt(0));
  if (bytes.length !== 32 || encode(bytes) !== value) throw new Error("Invalid share capability.");
  return bytes;
}

export async function encryptShare(input) {
  if (!(input instanceof ArrayBuffer) || input.byteLength > MAX_BYTES) {
    throw new Error("Share files must be 16 MiB or smaller.");
  }
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC);
  crypto.getRandomValues(header.subarray(MAGIC.length));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: header.subarray(MAGIC.length), additionalData: header, tagLength: 128 },
    key, input,
  );
  const ciphertext = new Uint8Array(HEADER_BYTES + encrypted.byteLength);
  ciphertext.set(header);
  ciphertext.set(new Uint8Array(encrypted), HEADER_BYTES);
  return { ciphertext, key: encode(new Uint8Array(await crypto.subtle.exportKey("raw", key))) };
}

export async function decryptShare(input, encodedKey) {
  if (!(input instanceof Uint8Array) || input.length < HEADER_BYTES + TAG_BYTES ||
      input.length > MAX_BYTES + HEADER_BYTES + TAG_BYTES ||
      !MAGIC.every((byte, index) => input[index] === byte)) {
    throw new Error("Unsupported encrypted share.");
  }
  const key = await crypto.subtle.importKey("raw", decode(encodedKey), "AES-GCM", false, ["decrypt"]);
  const header = input.subarray(0, HEADER_BYTES);
  try {
    return new Uint8Array(await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: header.subarray(MAGIC.length), additionalData: header, tagLength: 128 },
      key, input.subarray(HEADER_BYTES),
    ));
  } catch {
    throw new Error("Could not authenticate the shared file.");
  }
}

export function createShareLink(origin, id, accessToken, key) {
  if (!SHARE_ID.test(id)) throw new Error("Invalid share ID.");
  const base = new URL(origin);
  if (!(base.protocol === "https:" || (base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))) ||
      base.username || base.password) {
    throw new Error("Secure Share requires HTTPS or localhost.");
  }
  decode(accessToken);
  decode(key);
  const link = new URL(`/share/${id}`, base.origin);
  link.hash = new URLSearchParams({ token: accessToken, key }).toString();
  return link.href;
}

export function parseShareFragment(fragment) {
  const values = new URLSearchParams(fragment.replace(/^#/, ""));
  const tokens = values.getAll("token");
  const keys = values.getAll("key");
  if (values.size !== 2 || tokens.length !== 1 || keys.length !== 1) {
    throw new Error("Invalid share link.");
  }
  decode(tokens[0]);
  decode(keys[0]);
  return { accessToken: tokens[0], key: keys[0] };
}
