import type { CSSProperties } from "react";
import { generateFlakes } from "./layout-math";

const FLAKES = generateFlakes(34);

/**
 * Pure-CSS snowfall: a Server Component that ships no JavaScript.
 * Each flake animates only `transform`, which the browser runs on the compositor,
 * so it never blocks the main thread. The layer ignores pointer events.
 */
export function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--drift": `${f.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
