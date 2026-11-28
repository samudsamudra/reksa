import Link from "next/link";

const groups = [
  {
    name: "Protect",
    tools: [
      { href: "/tools/url-cleaner", name: "URL Tracking Cleaner", detail: "Remove known tracking parameters without opening the URL." },
      { href: "/tools/jpeg-privacy", name: "JPEG Metadata Inspector & Cleaner", detail: "Inspect JPEG metadata and remove supported segments." },
      { href: "/tools/file-encryption", name: "Local File Encryption", detail: "Encrypt and decrypt files with a passphrase." },
      { href: "/tools/redact", name: "Manual Image Redaction", detail: "Cover sensitive pixels and export a flattened PNG." },
    ],
  },
  {
    name: "Download",
    tools: [{ href: "/tools/checksum", name: "SHA-256 File Checksum", detail: "Verify a file against a checksum from a trusted source." }],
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
    <div className="mt-8 grid items-start gap-5 md:grid-cols-3">
      {groups.map((group) => (
        <section key={group.name} className="tool p-5">
          <h3 className="font-serif text-3xl">{group.name}</h3>
          <ul className="mt-4 grid gap-5">
            {group.tools.map((tool) => (
              <li key={tool.href}>
                <p className="eyebrow">Local processing</p>
                <Link href={tool.href} className="font-semibold underline underline-offset-4">{tool.name}</Link>
                <p className="mt-1 text-sm">{tool.detail}</p>
              </li>
            ))}
            {group.planned && (
              <li>
                <p className="eyebrow">{group.planned.processing} · Planned</p>
                <p className="font-semibold">{group.planned.name}</p>
                <p className="mt-1 text-sm">{group.planned.detail}</p>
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
