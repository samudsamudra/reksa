"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useState, type FormEvent } from "react";
import { decryptFile, encryptFile, MAX_FILE_BYTES } from "./local-crypto.mjs";

export default function FileEncryption() {
  const [file, setFile] = useState<File>();
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"encrypt" | "decrypt">("encrypt");
  const [result, setResult] = useState<{ blob: Blob; name: string }>();
  const [download, setDownload] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!result) return;
    const url = URL.createObjectURL(result.blob);
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  function clearResult() {
    setResult(undefined);
    setDownload("");
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    clearResult();
    if (!globalThis.crypto?.subtle) {
      setMessage("Open REKSA over HTTPS or on localhost to use file encryption.");
      return;
    }
    if (file.size > MAX_FILE_BYTES + (mode === "decrypt" ? 52 : 0)) {
      setMessage("This tool supports original files up to 16 MiB.");
      return;
    }
    setBusy(true);
    setPassword("");
    try {
      const bytes = await file.arrayBuffer();
      const output = mode === "encrypt"
        ? await encryptFile(bytes, password)
        : await decryptFile(bytes, password);
      setResult({
        blob: new Blob([output], { type: "application/octet-stream" }),
        name: mode === "encrypt" ? "protected.reksa" : "restored-file",
      });
      setMessage(mode === "encrypt" ? "File encrypted." : "File authenticated and decrypted.");
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : "Could not process this file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolLayout tool="encryption">
      <a className="underline" href="/#tools">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Local File Encryption</h1>
      <p className="mt-4 max-w-prose">Encrypt or decrypt a file on this device. REKSA does not upload the file or recover forgotten passphrases.</p>
      <form className="mt-8 grid max-w-xl gap-4" onSubmit={submit}>
        <fieldset disabled={busy} className="grid gap-3">
          <legend className="font-semibold">Operation</legend>
          <div className="flex gap-5">
            <label><input type="radio" name="operation" checked={mode === "encrypt"} onChange={() => { setMode("encrypt"); clearResult(); }} /> Encrypt</label>
            <label><input type="radio" name="operation" checked={mode === "decrypt"} onChange={() => { setMode("decrypt"); clearResult(); }} /> Decrypt</label>
          </div>
          <label htmlFor="file">File</label>
          <input id="file" type="file" required className="border p-3" onChange={(event) => { setFile(event.target.files?.[0]); clearResult(); }} />
          <label htmlFor="passphrase">Passphrase</label>
          <input id="passphrase" type="password" autoComplete="new-password" required minLength={12} maxLength={1024} className="border p-3" value={password} onChange={(event) => setPassword(event.target.value)} />
          <p className="text-sm">Use a long, unique passphrase. Keep it somewhere safe before encrypting.</p>
        </fieldset>
        <button disabled={busy} type="submit" className="cta justify-self-start px-5 py-3 font-semibold disabled:opacity-60">{mode === "encrypt" ? "Encrypt file" : "Decrypt file"}</button>
      </form>
      <p role="status" className="mt-6">{busy ? "Processing locally…" : message}</p>
      {result && download && <a className="mt-3 inline-block underline" href={download} download={result.name}>Download result</a>}
      <p className="mt-7 max-w-prose">Original file names are not stored. The encrypted file size reveals the original byte length. Restore the file extension manually after decrypting.</p>
    </ToolLayout>
  );
}
