"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MAX_PNG_BYTES, pngDimensions, redactionRect } from "./redaction.mjs";

type Rectangle = { x: number; y: number; width: number; height: number };

export default function RedactImage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<ImageBitmap>();
  const [rectangles, setRectangles] = useState<Rectangle[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<Blob>();
  const [download, setDownload] = useState("");

  useEffect(() => () => image?.close(), [image]);
  useEffect(() => {
    if (!output) return;
    const url = URL.createObjectURL(output);
    setDownload(url);
    return () => URL.revokeObjectURL(url);
  }, [output]);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || !image) return;
    context.clearRect(0, 0, image.width, image.height);
    context.drawImage(image, 0, 0);
    context.fillStyle = "#000";
    for (const area of rectangles) context.fillRect(area.x, area.y, area.width, area.height);
  }, [image, rectangles]);

  function clearDownload() {
    setDownload("");
    setOutput(undefined);
  }

  async function load(file?: File) {
    setImage(undefined);
    setRectangles([]);
    clearDownload();
    setMessage("");
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > MAX_PNG_BYTES) throw new Error("Select a PNG up to 16 MiB.");
      const dimensions = pngDimensions(await file.slice(0, 33).arrayBuffer());
      const bitmap = await createImageBitmap(file, { imageOrientation: "none" });
      if (bitmap.width !== dimensions.width || bitmap.height !== dimensions.height) {
        bitmap.close();
        throw new Error("The decoded image dimensions do not match the PNG header.");
      }
      setImage(bitmap);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not decode the PNG.");
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!image || rectangles.length >= 100) return;
    const data = new FormData(event.currentTarget);
    try {
      const area = redactionRect(image, {
        x: Number(data.get("x")), y: Number(data.get("y")),
        width: Number(data.get("width")), height: Number(data.get("height")),
      });
      clearDownload();
      setRectangles([...rectangles, area]);
      setMessage("Redaction added.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Invalid rectangle.");
    }
  }

  function exportImage() {
    if (!canvas.current || !rectangles.length || busy) return;
    clearDownload();
    setBusy(true);
    canvas.current.toBlob((blob) => {
      if (blob) setOutput(blob);
      setMessage(blob ? "Redacted PNG ready." : "Could not export the redacted PNG.");
      setBusy(false);
    }, "image/png");
  }

  return (
    <main className="shell py-12">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Manual Image Redaction</h1>
      <p className="mt-4 max-w-prose">Cover sensitive pixels with opaque rectangles and export a new PNG. Processing stays on your device.</p>
      <label htmlFor="png" className="mt-7 block font-semibold">PNG image (up to 16 MiB)</label>
      <input id="png" type="file" accept="image/png,.png" disabled={busy} className="mt-2 max-w-full border p-3" onChange={(event) => load(event.target.files?.[0])} />
      {image && (
        <section className="mt-6">
          <h2 className="font-serif text-3xl">Preview</h2>
          <p className="my-2">{image.width} × {image.height} pixels. Coordinates start at the top-left corner.</p>
          <canvas ref={canvas} width={image.width} height={image.height} role="img" aria-label="Image preview with applied redactions" className="h-auto max-w-full border" />
          <form onSubmit={add} className="mt-5 flex flex-wrap items-end gap-3">
            {(["x", "y", "width", "height"] as const).map((field) => (
              <label key={field} className="grid gap-1 capitalize">{field}
                <input name={field} type="number" disabled={busy} min={field.length === 1 ? 0 : 1} step={1} required className="w-24 border p-2" />
              </label>
            ))}
            <button type="submit" disabled={busy || rectangles.length >= 100} className="cta px-4 py-2">Add redaction</button>
          </form>
          {rectangles.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-4">
              <button disabled={busy} className="underline" onClick={() => { clearDownload(); setRectangles(rectangles.slice(0, -1)); setMessage("Last redaction removed."); }}>Undo last redaction</button>
              <button disabled={busy} className="cta px-4 py-2" onClick={exportImage}>Export PNG</button>
            </div>
          )}
        </section>
      )}
      <p role="status" className="mt-5">{busy ? "Processing locally…" : message}</p>
      {download && <a href={download} download="reksa-redacted.png" className="inline-block underline">Download redacted PNG</a>}
      <p className="mt-7 max-w-prose">Review the full preview before sharing. Uncovered pixels remain visible. Animated PNGs are flattened to one frame.</p>
    </main>
  );
}
