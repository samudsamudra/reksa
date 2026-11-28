"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useRef, useState } from "react";

const labels: Record<number, string> = {
  1: "Private key header",
  2: "Credential-like assignment",
  3: "Credentials embedded in a URL",
};

type Report = { findings: { line: number; kind: number }[]; truncated: boolean };

export default function SecretScanner() {
  const workerRef = useRef<Worker | null>(null);
  const [file, setFile] = useState<File>();
  const [report, setReport] = useState<Report>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => () => workerRef.current?.terminate(), []);

  async function scan() {
    if (!file || busy) return;
    setReport(undefined);
    if (file.size > 2 * 1024 * 1024) {
      setStatus("Select a UTF-8 text file up to 2 MiB.");
      return;
    }
    setBusy(true);
    setStatus("Scanning locally…");
    try {
      const bytes = await file.arrayBuffer();
      const worker = new Worker("/secret-scanner-worker.js", { type: "module" });
      workerRef.current = worker;
      function finish() {
        worker.terminate();
        workerRef.current = null;
        setBusy(false);
      }
      worker.onmessage = ({ data }: MessageEvent<Report | { error: string }>) => {
        if ("error" in data) setStatus(data.error);
        else {
          setReport(data);
          setStatus(data.findings.length ? "Scan complete. Review the flagged lines." : "No supported patterns were detected.");
        }
        finish();
      };
      worker.onerror = () => {
        setStatus("Could not start the local scanner.");
        finish();
      };
      worker.postMessage(bytes, [bytes]);
    } catch {
      workerRef.current?.terminate();
      workerRef.current = null;
      setBusy(false);
      setStatus("Could not read or scan this file.");
    }
  }

  return (
    <ToolLayout tool="secrets">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Secret Scanner</h1>
      <p className="mt-4 max-w-prose">Check a text file for private key headers, credential assignments, and URLs with embedded credentials. The file stays in your browser.</p>
      <div className="mt-8 grid max-w-xl gap-4">
        <label htmlFor="secret-file" className="font-semibold">UTF-8 text file (up to 2 MiB)</label>
        <input id="secret-file" type="file" disabled={busy} className="border p-3" onChange={(event) => {
          setFile(event.target.files?.[0]);
          setReport(undefined);
          setStatus("");
        }} />
        <button type="button" disabled={!file || busy} onClick={scan} className="cta justify-self-start px-5 py-3 font-semibold disabled:opacity-60">Scan file</button>
      </div>
      <p role="status" className="mt-6">{status}</p>
      {!!report?.findings.length && (
        <section className="mt-5 max-w-xl" aria-labelledby="findings-title">
          <h2 id="findings-title" className="font-serif text-3xl">Possible secrets</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {report.findings.map(({ line, kind }) => <li key={`${line}-${kind}`}>Line {line}: {labels[kind]}</li>)}
          </ul>
          {report.truncated && <p className="mt-4">Showing the first 200 findings. More patterns were detected.</p>}
        </section>
      )}
      <p className="mt-8 max-w-prose">This scan uses a limited set of patterns and does not verify whether credentials are valid. Review files manually before sharing and rotate any credential you know was exposed.</p>
    </ToolLayout>
  );
}
