"use client";

import { useEffect, useState } from "react";
import { allFurShapes, furLayers } from "@/features/santa/art";
import { clipId, furId } from "./santa-ids";

/** How much of the studio version's fur the SVG draws. Small figures don't need every hair. */
const SVG_FUR_DETAIL = 0.5;

/**
 * The fur on the landing page's Santas: thousands of tiny strokes, drawn once and shared by every
 * figure. It is added right after the page loads instead of being sent as HTML, which keeps the first
 * download small. Until then (or without JavaScript) Santa shows his plain white trim, and the fur
 * fades in when it arrives.
 */
export function SantaFur() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Wait for the browser to be idle so the fur never competes with the first paint.
    const start = () => setReady(true);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(start, 200);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (ready) document.documentElement.dataset.fur = "on";
    return () => {
      delete document.documentElement.dataset.fur;
    };
  }, [ready]);

  if (!ready) return null;
  return (
    <svg width="0" height="0" aria-hidden focusable="false" style={{ position: "absolute" }}>
      <defs>
        {allFurShapes().map((shape) => (
          <g key={shape.id}>
            <clipPath id={clipId(shape.id)}>
              <path d={shape.clip} />
            </clipPath>
            <g id={furId(shape.id)} fill="none" strokeLinecap="round">
              {furLayers(shape, SVG_FUR_DETAIL).map((layer, i) => (
                <path key={i} d={layer.d} stroke={layer.color} strokeWidth={layer.width} opacity={layer.opacity} />
              ))}
            </g>
          </g>
        ))}
      </defs>
    </svg>
  );
}
