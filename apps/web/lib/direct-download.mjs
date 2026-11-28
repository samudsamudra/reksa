export function prepareDownloadLink(input) {
  const value = input.trim();
  if (value.length > 16_384 || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\u007f\\]/u.test(value)) {
    throw new Error("Enter a valid HTTP or HTTPS link.");
  }
  const url = new URL(value);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use an HTTP or HTTPS link without embedded credentials.");
  }
  return { href: url.href, host: url.host, secure: url.protocol === "https:" };
}
