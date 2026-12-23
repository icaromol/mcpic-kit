import { type ChangeEvent, type ReactElement, useRef, useState } from "react";
import { invert } from "../core/invert.ts";

/** Self-contained: it needs nothing from the page around it, so it can move into an iframe. */
export function InvertEditor(): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");

  async function draw(file: File): Promise<void> {
    const bitmap = await createImageBitmap(file);
    const target = canvas.current;
    const context = target?.getContext("2d");
    if (!(target && context)) return;
    target.width = bitmap.width;
    target.height = bitmap.height;
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { width, height } = target;
    const source = context.getImageData(0, 0, width, height);
    const result = invert({ width, height, data: source.data });
    source.data.set(result.data);
    context.putImageData(source, 0, 0);
  }

  function onChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    draw(file).catch(() => setError("Could not read this image."));
  }

  return (
    <div>
      <label>
        Image <input type="file" accept="image/*" onChange={onChange} />
      </label>
      {error && <p role="alert">{error}</p>}
      <canvas ref={canvas} aria-label="Result" />
    </div>
  );
}
