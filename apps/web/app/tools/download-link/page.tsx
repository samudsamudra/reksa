"use client";

import { useEffect, useState, type FormEvent } from "react";
import ToolLayout from "../../tool-layout";
import { prepareDownloadLink } from "../../../lib/direct-download.mjs";

import { fetchPrivateFile } from "../../../lib/private-fetch.mjs";

export default function DownloadPage() {
  const [value, setValue] = useState("");
  const [link, setLink] = useState<ReturnType<typeof prepareDownloadLink>>();
  const [error, setError] = useState("");

  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<Blob>();
  const [savedUrl, setSavedUrl] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSavedUrl(url);
    async function download() {
    if (!link || busy) return;
    setFile(undefined);
    setSavedUrl("");
    setBusy(true);
    setError("Downloading…");
    try {
      const blob = await fetchPrivateFile(link.href, AbortSignal.timeout(45_000));
      setFile(blob);
      setError("File ready to save.");
    } catch (failure) {
      setError(failure instanceof Error && !(failure instanceof TypeError)
        ? failure.message
        : "Download blocked. The site may restrict browser access, redirect, or be unreachable.");
    } finally {
      setBusy(false);
    }
  }


  return () => URL.revokeObjectURL(url);
  }, [file]);

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFile(undefined);
    setSavedUrl("");
    try {
      setLink(prepareDownloadLink(value));
      setError("");
    } catch (failure) {
      setLink(undefined);
      setError(failure instanceof Error ? failure.message : "Invalid download link.");
    }
  }

  async function download() {
    if (!link || busy) return;
    setFile(undefined);
    setSavedUrl("");
    setBusy(true);
    setError("Downloading…");
    try {
      const blob = await fetchPrivateFile(link.href, AbortSignal.timeout(45_000));
      setFile(blob);
      setError("File ready to save.");
    } catch (failure) {
      setError(failure instanceof Error && !(failure instanceof TypeError)
        ? failure.message
        : "Download blocked. The site may restrict browser access, redirect, or be unreachable.");
    } finally {
      setBusy(false);
    }
  }


  return (
    <ToolLayout tool="download">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Private Download Link</h1>
      <p className="mt-4 max-w-prose">Open a download link without sending REKSA as the referrer. Preparing the link makes no request to the destination.</p>
      <form onSubmit={prepare} className="mt-7 grid max-w-xl gap-3">
        <label htmlFor="download-url" className="font-semibold">HTTP or HTTPS download URL</label>
        <input id="download-url" inputMode="url" autoComplete="off" spellCheck={false} required disabled={busy} maxLength={16384} value={value} className="w-full border p-3" onChange={(event) => {
          setValue(event.target.value);
          setLink(undefined);
          setFile(undefined);
          setSavedUrl("");
          setError("");
        }} />
        <button type="submit" disabled={busy} className="cta justify-self-start px-5 py-3">Review destination</button>
      </form>
      <p role="status" className="mt-4">{error}</p>
      {link && (
        <section className="mt-4 max-w-xl rounded-xl border border-[var(--warm-taupe)] p-4">
          <h2 className="font-semibold">Destination: {link.host}</h2>
          {!link.secure && <p className="mt-2">This link uses HTTP. The connection may be unencrypted.</p>}
          {link.secure && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" disabled={busy} onClick={download} className="cta px-4 py-2">Download without cookies</button>
              {savedUrl && <a href={savedUrl} download="reksa-download" className="underline">Save file</a>}
            </div>
          )}
          <a href={link.href} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer" className="mt-3 inline-block underline">Open download link in a new tab</a>
        </section>
      )}
      <p className="mt-7 max-w-prose">HTTPS downloads are capped at 32 MiB. The host can see your IP and browser request metadata. The site must allow cross-origin reads without redirects. Opening a separate tab may send site cookies.</p>
    </ToolLayout>
  );
}
