export const MAX_PNG_BYTES = 16 * 1024 * 1024;

export function pngDimensions(bytes) {
  if (bytes.byteLength < 33 || bytes.byteLength > MAX_PNG_BYTES) throw new Error("Select a PNG up to 16 MiB.");
  const view = new DataView(bytes);
  if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a ||
      view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) {
    throw new Error("Select a valid PNG image.");
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (!width || !height || width > 4096 || height > 4096 || width * height > 8_000_000) {
    throw new Error("PNG must be at most 4096 pixels per side and 8 megapixels.");
  }
  return { width, height };
}

export function redactionRect(image, rectangle) {
  const { x, y, width, height } = rectangle;
  if (![x, y, width, height].every(Number.isSafeInteger) || x < 0 || y < 0 ||
      width < 1 || height < 1 || x + width > image.width || y + height > image.height) {
    throw new Error("Enter a redaction area that fits inside the image.");
  }
  return rectangle;
}
