"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { downloadShare, localShareEnabled } from "../../../lib/share-client.mjs";

export default function ShareRecipient() {
  const { id } = useParams<{ id: string }>();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [blob, setBlob] = useState<Blob>();
  const [download, setDownload] = useState("");
  useEffect(() => setEnabled(localShareEnabled()), []);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  async function retrieve() {
    if (busy || blob) return;
    setBusy(true);
    setStatus("Retrieving ciphertext and decrypting locally…");
    try {
      const bytes = await downloadShare(id, window.location.hash);
      setBlob(new Blob([bytes], { type: "application/octet-stream" }));
      setStatus("File authenticated and decrypted.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to open the share.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolLayout tool="recipient">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Open a shared file</h1>
      {enabled ? (
        <>
          <p className="mt-4 max-w-prose">The file decrypts in this browser. Selecting retrieve uses one download attempt.</p>
          <button disabled={busy || !!blob} onClick={retrieve} className="cta mt-6 px-5 py-3 disabled:opacity-60">Retrieve and decrypt</button>
          <p role="status" className="mt-4">{status}</p>
          {download && <a href={download} download="restored-file" className="mt-3 inline-block underline">Download decrypted file</a>}
        </>
      ) : <p className="mt-4">Local Secure Share is disabled.</p>}
    </ToolLayout>
  );
}
