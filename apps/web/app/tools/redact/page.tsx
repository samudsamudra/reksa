"use client";

import ToolLayout from "../../tool-layout";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { MAX_PNG_BYTES, pngDimensions, redactionRect } from "./redaction.mjs";

type Rectangle = { x: number; y: number; width: number; height: number };

export default function RedactImage() {
  const nextAreaId = useRef(1);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ pointer: number; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Rectangle>();
  const [image, setImage] = useState<ImageBitmap>();
  const [rectangles, setRectangles] = useState<(Rectangle & { id: number })[]>([]);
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
    if (draft) {
      context.fillStyle = "rgba(0, 0, 0, 0.65)";
      context.fillRect(draft.x, draft.y, draft.width, draft.height);
    }
  }, [image, rectangles, draft]);

  function clearDownload() {
    setDownload("");
    setOutput(undefined);
  }

  async function load(file?: File) {
    drag.current = null;
    setDraft(undefined);
    setImage(undefined);
    nextAreaId.current = 1;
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

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const target = event.currentTarget;
    const bounds = target.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(target.width, (event.clientX - bounds.left) * target.width / bounds.width)),
      y: Math.max(0, Math.min(target.height, (event.clientY - bounds.top) * target.height / bounds.height)),
    };
  }

  function areaBetween(start: { x: number; y: number }, end: { x: number; y: number }) {
    const x = Math.floor(Math.min(start.x, end.x));
    const y = Math.floor(Math.min(start.y, end.y));
    return {
      x, y,
      width: Math.ceil(Math.max(start.x, end.x)) - x,
      height: Math.ceil(Math.max(start.y, end.y)) - y,
    };
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (busy || drag.current || event.button !== 0 || rectangles.length >= 100) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, ...point(event) };
  }

  function moveDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.pointer === event.pointerId) setDraft(areaBetween(drag.current, point(event)));
  }

  function endDrag(event: PointerEvent<HTMLCanvasElement>, cancelled = false) {
    if (drag.current?.pointer !== event.pointerId) return;
    const start = drag.current;
    drag.current = null;
    setDraft(undefined);
    if (cancelled || !image) return;
    const end = point(event);
    if (Math.abs(end.x - start.x) < 1 || Math.abs(end.y - start.y) < 1) return;
    const area = redactionRect(image, areaBetween(start, end));
    addArea(area);
  }


  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!image || drag.current || rectangles.length >= 100) return;
    const data = new FormData(event.currentTarget);
    try {
      const area = redactionRect(image, {
        x: Number(data.get("x")), y: Number(data.get("y")),
        width: Number(data.get("width")), height: Number(data.get("height")),
      });
      addArea(area);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Invalid rectangle.");
    }
  }

  function addArea(area: Rectangle) {
    const id = nextAreaId.current++;
    clearDownload();
    setRectangles((previous) => [...previous, { ...area, id }]);
    setMessage(`Area ${id} added.`);
  }

  function removeArea(id: number) {
    if (busy || drag.current) return;
    clearDownload();
    setRectangles((previous) => previous.filter((area) => area.id !== id));
    setMessage(`Area ${id} removed. Review the preview before exporting.`);
  }


  function exportImage() {
    if (!canvas.current || !rectangles.length || busy || drag.current || draft) return;
    clearDownload();
    setBusy(true);
    canvas.current.toBlob((blob) => {
      if (blob) setOutput(blob);
      setMessage(blob ? "Redacted PNG ready." : "Could not export the redacted PNG.");
      setBusy(false);
    }, "image/png");
  }

  return (
    <ToolLayout tool="redact">
      <a href="/#tools" className="underline">Back to tools</a>
      <h1 className="mt-6 font-serif text-5xl">Manual Image Redaction</h1>
      <p className="mt-4 max-w-prose">Cover sensitive pixels with opaque rectangles and export a new PNG. Processing stays on your device.</p>
      <label htmlFor="png" className="mt-7 block font-semibold">PNG image (up to 16 MiB)</label>
      <input id="png" type="file" accept="image/png,.png" disabled={busy} className="mt-2 max-w-full border p-3" onChange={(event) => load(event.target.files?.[0])} />
      {image && (
        <section className="mt-6">
          <h2 className="font-serif text-3xl">Preview</h2>
          <p className="my-2">{image.width} × {image.height} pixels. Drag to cover an area or enter coordinates below.</p>
          <canvas ref={canvas} width={image.width} height={image.height} role="img" aria-label="Image preview with applied redactions" className="redaction-canvas" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={(event) => endDrag(event)} onPointerCancel={(event) => endDrag(event, true)} onLostPointerCapture={(event) => endDrag(event, true)} />
          <form onSubmit={add} className="mt-5 flex flex-wrap items-end gap-3">
            {(["x", "y", "width", "height"] as const).map((field) => (
              <label key={field} className="grid gap-1 capitalize">{field}
                <input name={field} type="number" disabled={busy} min={field.length === 1 ? 0 : 1} step={1} required className="w-24 border p-2" />
              </label>
            ))}
            <button type="submit" disabled={busy || rectangles.length >= 100} className="cta px-4 py-2">Add redaction</button>
          </form>
          {rectangles.length > 0 && (
            <section className="mt-6 max-w-xl rounded-xl border border-[var(--warm-taupe)] p-4" aria-labelledby="redaction-areas">
              <h3 id="redaction-areas" className="font-semibold">Redaction areas ({rectangles.length})</h3>
              <ol className="mt-2 divide-y divide-[var(--latte-sand)]">
                {rectangles.map((area) => (
                  <li key={area.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium">Area {area.id}</p>
                      <p className="text-sm text-[var(--muted)]">Position {area.x}, {area.y}. Size {area.width} by {area.height} pixels.</p>
                    </div>
                    <button type="button" disabled={busy || !!draft} aria-label={`Remove area ${area.id}`} className="px-2 py-1 underline underline-offset-4" onClick={() => removeArea(area.id)}>Remove</button>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex flex-wrap gap-4">
                <button type="button" disabled={busy || !!draft} className="underline" onClick={() => removeArea(rectangles[rectangles.length - 1].id)}>Undo last redaction</button>
                <button type="button" disabled={busy || !!draft} className="cta px-4 py-2" onClick={exportImage}>Export PNG</button>
              </div>
            </section>
          )}
        </section>
      )}
      <p role="status" className="mt-5">{busy ? "Processing locally…" : message}</p>
      {download && <a href={download} download="reksa-redacted.png" className="inline-block underline">Download redacted PNG</a>}
      <p className="mt-7 max-w-prose">Review the full preview before sharing. Uncovered pixels remain visible. Animated PNGs are flattened to one frame.</p>
    </ToolLayout>
  );
}
