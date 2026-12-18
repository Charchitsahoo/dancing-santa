"use client";

import { useEffect, useRef } from "react";
import { startFireworks } from "./fireworks-engine";

/**
 * Fireworks layer. It sits above the page content but below the snow, never takes pointer events,
 * and is not started at all for people who prefer reduced motion.
 */
export function FireworksCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = mq.matches ? () => {} : startFireworks(canvas);
    const onChange = () => {
      stop();
      stop = mq.matches ? () => {} : startFireworks(canvas);
    };
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[25] h-full w-full" />;
}
