"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Reply = { url: string; removed: number } | { error: string };

export default function UrlCleaner() {
  const worker = useRef<Worker | null>(null);
  const [input, setInput] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => () => worker.current?.terminate(), []);

  function clean(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setReply(null);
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
      worker.current.postMessage(input.trim());
    } catch {
      setReply({ error: "This browser could not start the local cleaner." });
      setBusy(false);
    }
  }

  return (
    <main className="shell py-12">
      <a className="underline" href="/#tools">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">URL Tracking Cleaner</h1>
      <p className="mt-4 max-w-prose">Remove known tracking parameters. The URL stays in your browser and REKSA does not visit it.</p>
      <form className="mt-8 grid max-w-2xl gap-3" onSubmit={clean}>
        <label htmlFor="url" className="font-semibold">HTTP or HTTPS URL</label>
        <textarea id="url" inputMode="url" autoComplete="off" spellCheck={false} required maxLength={16384} rows={3} className="w-full border p-3" value={input} onChange={(event) => setInput(event.target.value)} />
        <button type="submit" disabled={busy} className="cta justify-self-start px-5 py-3 font-semibold disabled:opacity-60">{busy ? "Cleaning…" : "Clean URL"}</button>
      </form>
      <p role="status" className="mt-6">
        {reply && ("error" in reply ? reply.error : `Tracking parameters removed: ${reply.removed}`)}
      </p>
      {reply && "url" in reply && (
        <div className="mt-3 grid max-w-2xl gap-2">
          <label htmlFor="result" className="font-semibold">Cleaned URL</label>
          <textarea id="result" readOnly rows={3} className="w-full border p-3" value={reply.url} />
        </div>
      )}
      <p className="mt-8 max-w-prose">Tracking in the hostname, path, or fragment is outside this tool’s scope. Changing query parameters can invalidate signed links.</p>
    </main>
  );
}
