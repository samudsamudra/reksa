"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Cleaned = { line: number; url: string; removed: number };
type Rejected = { line: number; error: string };
type Reply = { entries: (Cleaned | Rejected)[] } | { error: string };

export default function UrlCleaner() {
  const worker = useRef<Worker | null>(null);
  const [input, setInput] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const entries = reply && "entries" in reply ? reply.entries : [];
  const cleaned = entries.filter((entry): entry is Cleaned => "url" in entry);
  const rejected = entries.filter((entry): entry is Rejected => "error" in entry);
  const result = cleaned.map(({ url }) => url).join("\n");
  const removed = cleaned.reduce((total, entry) => total + entry.removed, 0);

  useEffect(() => () => worker.current?.terminate(), []);

  function clean(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setReply(null);
    setCopyStatus("");
    setBusy(true);
    try {
      worker.current ??= new Worker("/url-cleaner-worker.js", { type: "module" });
      worker.current.onmessage = (message: MessageEvent<Reply>) => {
        setReply(message.data);
        setBusy(false);
      };
      worker.current.onerror = () => {
        worker.current?.terminate();
        worker.current = null;
        setReply({ error: "The local cleaner could not start. Please retry." });
        setBusy(false);
      };
      worker.current.postMessage(input);
    } catch {
      setReply({ error: "This browser could not start the local cleaner." });
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result);
      setCopyStatus("Cleaned URLs copied.");
    } catch {
      document.getElementById("result")?.focus();
      setCopyStatus("Clipboard unavailable. Select and copy the results manually.");
    }
  }

  function download() {
    const blob = new Blob([result], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "reksa-cleaned-urls.txt";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }


  return (
    <ToolLayout tool="url">
      <a className="underline" href="/#tools">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">URL Tracking Cleaner</h1>
      <p className="mt-4 max-w-prose">Remove known tracking parameters from up to 100 URLs. REKSA processes the list in your browser without opening the links.</p>
      <form className="mt-8 grid max-w-2xl gap-3" onSubmit={clean}>
        <label htmlFor="url" className="font-semibold">HTTP or HTTPS URLs</label>
        <p id="url-help" className="text-sm">Enter one URL per line. Blank lines are skipped.</p>
        <textarea id="url" aria-describedby="url-help" autoComplete="off" spellCheck={false} required disabled={busy} maxLength={65536} rows={5} className="w-full border p-3" value={input} onChange={(event) => {
          setInput(event.target.value);
          setReply(null);
          setCopyStatus("");
        }} />
        <button type="submit" disabled={busy} className="cta justify-self-start px-5 py-3 font-semibold disabled:opacity-60">{busy ? "Cleaning…" : "Clean URLs"}</button>
      </form>
      <p role="status" className="mt-6">
        {reply && ("error" in reply ? reply.error : `URLs processed: ${cleaned.length}. Parameters removed: ${removed}. Lines skipped: ${rejected.length}.`)}
      </p>
      {!!cleaned.length && (
        <div className="mt-3 grid max-w-2xl gap-2">
          <label htmlFor="result" className="font-semibold">Cleaned URLs</label>
          <textarea id="result" readOnly rows={5} className="w-full border p-3" value={result} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="cta px-4 py-2" onClick={copy}>Copy cleaned URLs</button>
            <button type="button" className="cta px-4 py-2" onClick={download}>Download cleaned URLs</button>
          </div>
          <p role="status">{copyStatus}</p>
        </div>
      )}
      {!!rejected.length && (
        <section className="mt-5" aria-labelledby="skipped-lines">
          <h2 id="skipped-lines" className="font-semibold">Skipped lines</h2>
          <ul className="mt-2 list-disc pl-5">
            {rejected.map(({ line, error }) => <li key={line}>Line {line}: {error}</li>)}
          </ul>
        </section>
      )}
      <p className="mt-8 max-w-prose">Tracking in the hostname, path, or fragment is outside this tool’s scope. Changing query parameters can invalidate signed links.</p>
    </ToolLayout>
  );
}
