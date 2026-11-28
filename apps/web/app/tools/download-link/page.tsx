"use client";

import { useState, type FormEvent } from "react";
import ToolLayout from "../../tool-layout";
import { prepareDownloadLink } from "../../../lib/direct-download.mjs";

export default function DownloadPage() {
  const [value, setValue] = useState("");
  const [link, setLink] = useState<ReturnType<typeof prepareDownloadLink>>();
  const [error, setError] = useState("");

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setLink(prepareDownloadLink(value));
      setError("");
    } catch (failure) {
      setLink(undefined);
      setError(failure instanceof Error ? failure.message : "Invalid download link.");
    }
  }

  return (
    <ToolLayout tool="download">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Private Download Link</h1>
      <p className="mt-4 max-w-prose">Open a download link without sending REKSA as the referrer. Preparing the link makes no request to the destination.</p>
      <form onSubmit={prepare} className="mt-7 grid max-w-xl gap-3">
        <label htmlFor="download-url" className="font-semibold">HTTP or HTTPS download URL</label>
        <input id="download-url" inputMode="url" autoComplete="off" spellCheck={false} required maxLength={16384} value={value} className="w-full border p-3" onChange={(event) => {
          setValue(event.target.value);
          setLink(undefined);
          setError("");
        }} />
        <button type="submit" className="cta justify-self-start px-5 py-3">Review destination</button>
      </form>
      <p role="status" className="mt-4">{error}</p>
      {link && (
        <section className="mt-4 max-w-xl rounded-xl border border-[var(--warm-taupe)] p-4">
          <h2 className="font-semibold">Destination: {link.host}</h2>
          {!link.secure && <p className="mt-2">This link uses HTTP. The connection may be unencrypted.</p>}
          <a href={link.href} target="_blank" rel="noreferrer noopener" referrerPolicy="no-referrer" className="mt-3 inline-block underline">Open download link in a new tab</a>
        </section>
      )}
      <p className="mt-7 max-w-prose">The destination can see your IP address and may receive its own browser cookies. REKSA does not proxy the request or override the site’s access rules.</p>
    </ToolLayout>
  );
}
