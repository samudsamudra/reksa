export const MAX_PROFILE_BYTES = 16 * 1024 * 1024;

const signatures = [
  ["JPEG", [255, 216, 255]], ["PNG", [137, 80, 78, 71, 13, 10, 26, 10]],
  ["TIFF", "II*\0"], ["TIFF", "MM\0*"], ["GIF", "GIF87a"], ["GIF", "GIF89a"],
  ["PDF", "%PDF-"], ["ZIP container", "PK\x03\x04"], ["ZIP container", "PK\x05\x06"],
  ["Gzip", [31, 139, 8]], ["7-Zip", [55, 122, 188, 175, 39, 28]],
  ["RAR", [82, 97, 114, 33, 26, 7, 0]], ["RAR", [82, 97, 114, 33, 26, 7, 1, 0]],
  ["MP3 with ID3", "ID3"], ["FLAC", "fLaC"], ["Ogg", "OggS"],
  ["Windows executable candidate", "MZ"], ["ELF executable", [127, 69, 76, 70]],
];

function matches(bytes, signature, offset = 0) {
  const expected = typeof signature === "string" ? new TextEncoder().encode(signature) : signature;
  return expected.every((value, index) => bytes[offset + index] === value);
}

export function detectFormat(bytes) {
  for (const [name, signature] of signatures) {
    if (matches(bytes, signature)) return name;
  }
  if (matches(bytes, "RIFF")) {
    if (matches(bytes, "WEBP", 8)) return "WebP";
    if (matches(bytes, "WAVE", 8)) return "WAV";
    if (matches(bytes, "AVI ", 8)) return "AVI";
  }
  if (matches(bytes, "ftyp", 4) && bytes.length >= 12) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));
    if (["avif", "avis"].includes(brand)) return "AVIF";
    if (["heic", "heix", "mif1", "msf1", "hevc", "hevx"].includes(brand)) return "HEIF";
    return "ISO media container";
  }
  return bytes.length ? "Unrecognized" : "Empty file";
}

export async function profileFile(bytes) {
  if (bytes.byteLength > MAX_PROFILE_BYTES) throw new Error("Select a file no larger than 16 MiB.");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = (data, separator = "") => Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join(separator);
  return {
    format: detectFormat(bytes),
    size: bytes.length,
    sha256: hex(digest),
    header: hex(bytes.subarray(0, 32), " "),
  };
}
