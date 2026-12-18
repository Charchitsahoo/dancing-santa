"use client";

import { useEffect, useRef } from "react";

interface BitmapCanvasProps {
  bitmap: ImageBitmap;
  /** Part of the bitmap to show, in its pixels. Defaults to all of it. */
  region?: { x: number; y: number; width: number; height: number };
  /** Size of the canvas's own pixel buffer. */
  pixels?: number;
  label: string;
  className?: string;
}

/** Draws a square view of an ImageBitmap (or part of it). */
export function BitmapCanvas({ bitmap, region, pixels = 480, label, className }: BitmapCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { x = 0, y = 0, width = bitmap.width, height = bitmap.height } = region ?? {};

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    try {
      ctx.drawImage(bitmap, x, y, width, height, 0, 0, canvas.width, canvas.height);
    } catch {
      // The bitmap was released because the photo changed; the next render draws the new one.
    }
  }, [bitmap, x, y, width, height]);

  return <canvas ref={ref} width={pixels} height={pixels} role="img" aria-label={label} className={className} />;
}
