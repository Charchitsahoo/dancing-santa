import type { CSSProperties } from "react";
import { generateSwag } from "./layout-math";

const SWAG_COUNT = 4;
const SWAGS = Array.from({ length: SWAG_COUNT }, (_, i) => generateSwag(7, 26, i * 2));

/**
 * A garland of twinkling Christmas lights. Decorative only (hidden from assistive tech).
 * Twinkling animates the opacity of a glow layer, which is cheap; no box-shadow animation.
 */
export function StringLights({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-beat
      className={`pointer-events-none flex w-full overflow-hidden ${className ?? ""}`}
    >
      {SWAGS.map((bulbs, swagIndex) => (
        <div
          key={swagIndex}
          // Fewer swags on small screens so bulbs stay a sensible size.
          className={`light-swag relative h-[44px] flex-1 ${swagIndex >= 2 ? "hidden sm:block" : ""}`}
        >
          {bulbs.map((b, i) => (
            <span
              key={i}
              className="bulb"
              style={
                {
                  left: `${b.left}%`,
                  top: `${b.top}px`,
                  "--bulb": b.color,
                  "--twinkle-delay": `${b.delay}s`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ))}
    </div>
  );
}
