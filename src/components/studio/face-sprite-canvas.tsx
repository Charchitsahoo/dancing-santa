"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/** Shows the face cut-out on a checkerboard so the soft, see-through edge is visible. */
export function FaceSpriteCanvas({ sprite, className }: { sprite: ImageBitmap; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    try {
      ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
    } catch {
      // The bitmap was released because the photo changed; the next render draws the new one.
    }
  }, [sprite]);

  return (
    <canvas
      ref={ref}
      width={320}
      height={320}
      role="img"
      aria-label="Cut-out of the face that will go on Santa"
      className={cn("checkerboard aspect-square w-full rounded-xl", className)}
    />
  );
}
