"use client";

import { useEffect, useRef } from "react";
import { startWinter } from "./winter-engine";

/**
 * Full-screen winter scene: layered snow with wind gusts, a swirl around the cursor, a glitter trail,
 * click bursts and shooting stars. Decorative only, and it never captures pointer events.
 * With "reduce motion" on, it paints a single still frame of snow instead.
 */
export function WinterCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = startWinter(canvas, { still: mq.matches });
    const onChange = () => {
      stop();
      stop = startWinter(canvas, { still: mq.matches });
    };
    mq.addEventListener("change", onChange);
    return () => {
      mq.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-30 h-full w-full" />;
}
