"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useRef, useState } from "react";

type Report = { before: Uint32Array; after?: Uint32Array; output?: Uint8Array<ArrayBuffer> };
const labels = ["EXIF", "XMP", "Photoshop metadata", "JPEG comments"];

export default function JpegPrivacy() {
  const active = useRef<Worker | null>(null);
  const [file, setFile] = useState<File>();
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [download, setDownload] = useState("");

  useEffect(() => () => active.current?.terminate(), []);
  useEffect(() => {
    if (!report?.output) return;
    const url = URL.createObjectURL(new Blob([report.output], { type: "image/jpeg" }));
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [report]);

  async function process(clean: boolean) {
    if (!file || busy) return;
    setReport(undefined);
    setDownload("");
    setError("");
    if (file.size > 16 * 1024 * 1024) {
      setError("Select a JPEG file no larger than 16 MiB.");
      return;
    }
    setBusy(true);
    try {
      const bytes = await file.arrayBuffer();
      const worker = new Worker("/jpeg-worker.js", { type: "module" });
      active.current = worker;
      function finish() {
        worker.terminate();
        active.current = null;
        setBusy(false);
      }
      worker.onmessage = ({ data }: MessageEvent<Report | { error: string }>) => {
        if ("error" in data) setError(data.error);
        else setReport(data);
        finish();
      };
      worker.onerror = () => {
        setError("Could not start local JPEG processing.");
        finish();
      };
      worker.postMessage({ bytes, clean }, [bytes]);
    } catch {
      active.current?.terminate();
      active.current = null;
      setBusy(false);
      setError("Could not read or process this file.");
    }
  }

  return (
    <ToolLayout tool="jpeg">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">JPEG Metadata Inspector &amp; Cleaner</h1>
      <p className="mt-4 max-w-prose">Inspect and remove supported metadata on your device. REKSA does not upload your file.</p>
      <div className="mt-8 grid max-w-xl gap-4">
        <label htmlFor="jpeg" className="font-semibold">JPEG file (up to 16 MiB)</label>
        <input id="jpeg" type="file" accept="image/jpeg,.jpg,.jpeg" disabled={busy} className="border p-3" onChange={(event) => {
          setFile(event.target.files?.[0]);
          setReport(undefined);
          setDownload("");
          setError("");
        }} />
        <div className="flex flex-wrap gap-3">
          <button disabled={!file || busy} className="cta px-5 py-3 disabled:opacity-50" onClick={() => process(false)}>Inspect</button>
          <button disabled={!file || busy} className="cta px-5 py-3 disabled:opacity-50" onClick={() => process(true)}>Clean metadata</button>
        </div>
      </div>
      <p role="status" className="mt-5">{busy ? "Processing locally…" : error || (report ? "Privacy report ready." : "")}</p>
      {report && (
        <section className="mt-5" aria-labelledby="report-title">
          <h2 id="report-title" className="font-serif text-3xl">Privacy report</h2>
          <ul className="mt-3 list-disc pl-5">
            {labels.map((label, index) => <li key={label}>{label}: {report.before[index]}{report.after ? ` to ${report.after[index]}` : ""}</li>)}
            <li>EXIF GPS fields: {report.before[4] ? "Detected in the original" : "None detected"}</li>
            {!!report.before[5] && <li>This file has a non-default EXIF orientation.</li>}
            {!!report.before[6] && <li>Some EXIF could not be parsed, so GPS detection is incomplete.</li>}
          </ul>
          {download && <a href={download} download="reksa-cleaned.jpg" className="mt-4 inline-block underline">Download cleaned JPEG</a>}
        </section>
      )}
      <p className="mt-8 max-w-prose">Supports baseline, single-scan JPEGs. Cleaning preserves the compressed image and other segments, including color profiles. Progressive files, trailing data, and EXIF that could change displayed orientation are not supported for cleaning. The report does not inspect image pixels or all possible metadata.</p>
    </ToolLayout>
  );
}
