import Link from "next/link";

const groups = [
  {
    name: "Protect",
    tools: [
      { href: "/tools/url-cleaner", name: "URL Tracking Cleaner", detail: "Clean tracking parameters from up to 100 URLs at once." },
      { href: "/tools/exif", name: "File and EXIF Inspector", detail: "Read file signatures, SHA-256 hashes, and supported EXIF." },
      { href: "/tools/jpeg-privacy", name: "JPEG Metadata Inspector & Cleaner", detail: "Inspect JPEG metadata and remove supported segments." },
      { href: "/tools/file-encryption", name: "Local File Encryption", detail: "Encrypt and decrypt files with a passphrase." },
      { href: "/tools/secret-scanner", name: "Secret Scanner", detail: "Flag likely credentials and private key headers in text files." },
      { href: "/tools/redact", name: "Manual Image Redaction", detail: "Cover sensitive pixels and export a flattened PNG." },
    ],
  },
  {
    name: "Download",
    tools: [{ href: "/tools/download-link", name: "Private Download Link", detail: "Review and open a link without a referrer.", processing: "Direct browser connection" }, { href: "/tools/checksum", name: "SHA-256 File Checksum", detail: "Verify a file against a checksum from a trusted source." }],
    planned: { name: "Download Relay", processing: "Network-assisted", detail: "Retrieve public files through a controlled relay." },
  },
  {
    name: "Share",
    tools: [],
    planned: { name: "Secure Share", processing: "Encrypted cloud storage", detail: "Share temporary links to files encrypted on your device." },
  },
];

export default function ToolCatalog() {
  return (
    <div className="catalog-grid">
      {groups.map((group) => (
        <section key={group.name} className="catalog-panel">
          <h3>{group.name}</h3>
          <ul className="mt-2">
            {group.tools.map((tool) => (
              <li key={tool.href} className="catalog-item">
                <p className="eyebrow">{"processing" in tool ? tool.processing : "Local processing"}</p>
                <Link href={tool.href} className="catalog-link">{tool.name}</Link>
                <p className="catalog-detail">{tool.detail}</p>
              </li>
            ))}
            {group.planned && (
              <li className="catalog-item">
                <p className="eyebrow">{group.planned.processing} · Planned</p>
                <p className="font-semibold">{group.planned.name}</p>
                <p className="catalog-detail">{group.planned.detail}</p>
              </li>
            )}
          </ul>
          {group.name === "Share" && process.env.NEXT_PUBLIC_REKSA_LOCAL_SHARE === "1" && (
            <Link href="/share" className="mt-3 inline-block font-semibold underline">Open local Share preview</Link>
          )}
        </section>
      ))}
    </div>
  );
}
