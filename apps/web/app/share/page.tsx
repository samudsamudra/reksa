"use client";

import ToolLayout from "../tool-layout";

import { useEffect, useState, type FormEvent } from "react";
import { localShareEnabled, revokeShare, uploadShare } from "../../lib/share-client.mjs";

export default function SharePage() {
  const [enabled, setEnabled] = useState(false);
  const [file, setFile] = useState<File>();
  const [share, setShare] = useState<Awaited<ReturnType<typeof uploadShare>>>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setEnabled(localShareEnabled()), []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy || share) return;
    setBusy(true);
    setStatus("Encrypting and uploading ciphertext…");
    try {
      setShare(await uploadShare(file));
      setStatus("Local share link created.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to create the share.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(share.link);
      setStatus("Share link copied. It contains the decryption key.");
    } catch {
      document.getElementById("share-link")?.focus();
      setStatus("Clipboard unavailable. Select and copy the link manually.");
    }
  }


  async function revoke() {
    if (!share || busy) return;
    setBusy(true);
    try {
      await revokeShare(share.id, share.revokeToken);
      setShare(undefined);
      setStatus("Share revoked.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to revoke the share.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolLayout tool="share">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Secure Share</h1>
      {enabled ? (
        <>
          <p className="mt-4 max-w-prose">Local development preview. This link works only on this machine. The browser encrypts the file before upload.</p>
          <form onSubmit={send} className="mt-8 grid max-w-xl gap-4">
            <label htmlFor="share-file">File (up to 16 MiB)</label>
            <input id="share-file" type="file" required disabled={busy || !!share} className="border p-3" onChange={(event) => setFile(event.target.files?.[0])} />
            <button type="submit" disabled={busy || !!share} className="cta justify-self-start px-5 py-3 disabled:opacity-60">Create share link</button>
          </form>
          <p role="status" className="mt-5">{status}</p>
          {share && (
            <section className="mt-4 grid max-w-xl gap-3">
              <label htmlFor="share-link">Share link</label>
              <textarea id="share-link" readOnly rows={3} value={share.link} className="border p-3" />
              <button type="button" onClick={copyLink} disabled={busy} className="cta justify-self-start px-5 py-3">Copy share link</button>
              <p>Expires after {share.expiresInSeconds / 60} minutes and allows {share.maxDownloads} download attempts. Keep the entire link private.</p>
              <p>Keep this page open to revoke access. Recipients can keep any file they already downloaded.</p>
              <button disabled={busy} onClick={revoke} className="cta justify-self-start px-5 py-3">Revoke share</button>
            </section>
          )}
        </>
      ) : <p className="mt-4">Secure Share is available only in the opted-in local development environment.</p>}
    </ToolLayout>
  );
}
