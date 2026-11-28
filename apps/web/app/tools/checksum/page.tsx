"use client";

import ToolLayout from "../../tool-layout";

import { useState, type FormEvent } from "react";

const MAX_BYTES = 64 * 1024 * 1024;

export default function Checksum() {
  const [file, setFile] = useState<File>();
  const [expected, setExpected] = useState("");
  const [digest, setDigest] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setDigest("");
    const reference = expected.trim().toLowerCase();
    if (reference && !/^[0-9a-f]{64}$/.test(reference)) {
      setStatus("Enter exactly 64 hexadecimal characters for the expected SHA-256.");
      return;
    }
    if (file.size > MAX_BYTES || !globalThis.crypto?.subtle) {
      setStatus("Use HTTPS or localhost and select a file up to 64 MiB.");
      return;
    }
    setBusy(true);
    setStatus("Calculating locally…");
    try {
      const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const value = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
      setDigest(value);
      setStatus(!reference ? "Checksum calculated." : reference === value ? "Checksum matches." : "Checksum does not match.");
    } catch {
      setStatus("Could not read the file or calculate its checksum.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolLayout tool="checksum">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">SHA-256 File Checksum</h1>
      <p className="mt-4 max-w-prose">Calculate a checksum on your device and optionally compare it with one from a trusted source.</p>
      <form onSubmit={calculate} className="mt-8 grid max-w-xl gap-4">
        <label htmlFor="checksum-file">File (up to 64 MiB)</label>
        <input id="checksum-file" className="border p-3" type="file" disabled={busy} required onChange={(event) => { setFile(event.target.files?.[0]); setDigest(""); setStatus(""); }} />
        <label htmlFor="expected">Expected SHA-256 (optional)</label>
        <input id="expected" className="border p-3" disabled={busy} autoComplete="off" spellCheck={false} value={expected} onChange={(event) => { setExpected(event.target.value); setDigest(""); setStatus(""); }} />
        <button type="submit" disabled={busy} className="cta justify-self-start px-5 py-3 disabled:opacity-60">Calculate checksum</button>
      </form>
      <p role="status" className="mt-6">{status}</p>
      {digest && <output aria-label="SHA-256 checksum" className="mt-3 block break-all font-mono">{digest}</output>}
      <p className="mt-7 max-w-prose">A match confirms the file corresponds to the supplied checksum. Check that the source is trustworthy before relying on it.</p>
    </ToolLayout>
  );
}
