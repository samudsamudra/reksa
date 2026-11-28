"use client";

import { useEffect, useRef, useState } from "react";
import ToolLayout from "../../tool-layout";

type Report = { fields: { name: string; value: string }[]; truncated: boolean; exifStatus: string; profile: { format: string; size: number; sha256: string; header: string } };

export default function ExifInspector() {
  const worker = useRef<Worker | null>(null);
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [report, setReport] = useState<Report>();
  useEffect(() => () => worker.current?.terminate(), []);

  async function inspect() {
    if (!file || busy) return;
    setReport(undefined);
    if (file.size > 16 * 1024 * 1024) {
      setStatus("Select a file no larger than 16 MiB.");
      return;
    }
    setBusy(true);
    setStatus("Inspecting file locally…");
    function finish(message: string) {
      worker.current?.terminate();
      worker.current = null;
      setStatus(message);
      setBusy(false);
    }
    try {
      const bytes = await file.arrayBuffer();
      const active = new Worker("/exif-worker.js", { type: "module" });
      worker.current = active;
      active.onmessage = ({ data }: MessageEvent<Report | { error: string }>) => {
        if ("error" in data) finish(data.error);
        else {
          setReport(data);
          finish(data.exifStatus === "found" ? "File profile and EXIF ready." : data.exifStatus === "not-found" ? "File profile ready. No readable EXIF was found." : "File profile ready. EXIF could not be read for this file.");
        }
      };
      active.onerror = () => finish("Could not start local EXIF inspection.");
      active.postMessage(bytes, [bytes]);
    } catch {
      finish("Could not read the selected file.");
    }
  }

  return (
    <ToolLayout tool="exif">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">File and EXIF Inspector</h1>
      <p className="mt-4 max-w-prose">Inspect any file up to 16 MiB using its bytes. Read embedded EXIF from supported JPEG, TIFF, PNG, WebP, HEIF, and AVIF files.</p>
      <div className="mt-7 grid max-w-xl gap-3">
        <label htmlFor="exif-file" className="font-semibold">File (up to 16 MiB)</label>
        <input id="exif-file" type="file" disabled={busy} className="max-w-full border p-3" onChange={(event) => {
          setFile(event.target.files?.[0]);
          setReport(undefined);
          setStatus("");
        }} />
        <button type="button" onClick={inspect} disabled={!file || busy} className="cta justify-self-start px-5 py-3 disabled:opacity-60">Inspect file</button>
      </div>
      <p role="status" className="mt-5">{status}</p>
      {report && (
        <section className="mt-5 rounded-xl border border-[var(--warm-taupe)] p-4" aria-labelledby="file-profile">
          <h2 id="file-profile" className="font-serif text-2xl">File profile</h2>
          <dl className="mt-3 grid gap-2">
            <div><dt className="font-semibold">Detected signature</dt><dd>{report.profile.format}</dd></div>
            <div><dt className="font-semibold">Size</dt><dd>{report.profile.size.toLocaleString()} bytes</dd></div>
            <div><dt className="font-semibold">SHA-256</dt><dd className="break-all font-mono text-sm">{report.profile.sha256}</dd></div>
            <div><dt className="font-semibold">First 32 bytes</dt><dd className="font-mono text-sm">{report.profile.header || "Empty"}</dd></div>
          </dl>
        </section>
      )}
      {!!report?.fields.length && (
        <section className="mt-5" aria-label="EXIF fields">
          <dl className="divide-y divide-[var(--latte-sand)]">
            {report.fields.map(({ name, value }, index) => (
              <div key={index} className="grid gap-1 py-2 sm:grid-cols-2">
                <dt className="font-semibold">{name}</dt>
                <dd className="whitespace-pre-wrap">{value}</dd>
              </div>
            ))}
          </dl>
          {report.truncated && <p className="mt-3">Showing the first 200 fields.</p>}
        </section>
      )}
      <p className="mt-7 max-w-prose">A signature is a clue, not a format or safety guarantee. Archives are not opened, files are never executed, and the report does not cover every metadata type.</p>
    </ToolLayout>
  );
}
