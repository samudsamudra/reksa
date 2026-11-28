export const MAX_FILE_BYTES = 16 * 1024 * 1024;

const MAGIC = new TextEncoder().encode("REKSA001");
const HEADER_BYTES = 36;
const TAG_BYTES = 16;
const ITERATIONS = 600_000;

async function deriveKey(password, salt, usage) {
  if (password.length < 12 || password.length > 1024) {
    throw new Error("Enter a passphrase between 12 and 1024 characters.");
  }
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material, { name: "AES-GCM", length: 256 }, false, [usage],
  );
}

export async function encryptFile(input, password) {
  if (input.byteLength > MAX_FILE_BYTES) throw new Error("Files must be 16 MiB or smaller.");
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC);
  crypto.getRandomValues(header.subarray(8));
  const key = await deriveKey(password, header.subarray(8, 24), "encrypt");
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: header.subarray(24), additionalData: header, tagLength: 128 },
    key, input,
  );
  const output = new Uint8Array(header.length + encrypted.byteLength);
  output.set(header);
  output.set(new Uint8Array(encrypted), header.length);
  return output;
}

export async function decryptFile(input, password) {
  const bytes = new Uint8Array(input);
  if (
    bytes.length < HEADER_BYTES + TAG_BYTES ||
    bytes.length > MAX_FILE_BYTES + HEADER_BYTES + TAG_BYTES ||
    !MAGIC.every((byte, index) => bytes[index] === byte)
  ) {
    throw new Error("Select a supported REKSA encrypted file.");
  }
  const header = bytes.subarray(0, HEADER_BYTES);
  const key = await deriveKey(password, header.subarray(8, 24), "decrypt");
  try {
    return new Uint8Array(await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: header.subarray(24), additionalData: header, tagLength: 128 },
      key, bytes.subarray(HEADER_BYTES),
    ));
  } catch {
    throw new Error("Decryption failed. Check the passphrase and file integrity.");
  }
}
