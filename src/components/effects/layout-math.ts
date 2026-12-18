/**
 * Deterministic layout maths for the decorative effects.
 * No Math.random(): server and client must agree, and tests must be repeatable.
 */

export interface Flake {
  /** Horizontal start, percent of the viewport width. */
  left: number;
  /** Diameter in px. */
  size: number;
  /** Seconds for one fall. */
  duration: number;
  /** Negative delay so flakes are already mid-air on first paint. */
  delay: number;
  /** Horizontal drift over one fall, in px (can be negative). */
  drift: number;
  opacity: number;
}

/** Cheap, well-spread pseudo-random number in [0, 1) from an integer seed. */
function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function generateFlakes(count: number): Flake[] {
  return Array.from({ length: count }, (_, i) => {
    const size = 2 + hash01(i + 1) * 4;
    return {
      left: round((i / count) * 100 + (hash01(i + 101) - 0.5) * (100 / count)),
      size: round(size),
      // Bigger flakes are "closer", so they fall faster.
      duration: round(16 - size * 1.4 + hash01(i + 201) * 6),
      delay: round(-hash01(i + 301) * 20),
      drift: round((hash01(i + 401) - 0.5) * 120),
      opacity: round(0.35 + hash01(i + 501) * 0.55),
    };
  });
}

export interface Bulb {
  /** Horizontal position along one swag, percent. */
  left: number;
  /** Vertical sag in px below the wire's attachment points. */
  top: number;
  color: string;
  /** Twinkle animation delay in seconds. */
  delay: number;
}

export const BULB_COLORS = ["#ff4d5e", "#f5c451", "#4ade80", "#60a5fa", "#fff1c9"] as const;

/**
 * Positions bulbs along one sagging wire. The wire is the lower half of an ellipse,
 * so the sag is 0 at both ends and `sag` px at the middle.
 */
export function generateSwag(bulbCount: number, sag: number, seedOffset = 0): Bulb[] {
  return Array.from({ length: bulbCount }, (_, i) => {
    const t = (i + 0.5) / bulbCount; // 0..1 along the wire
    const k = (t - 0.5) / 0.5; // -1..1
    return {
      left: round(t * 100),
      top: round(sag * Math.sqrt(1 - k * k)),
      color: BULB_COLORS[(i + seedOffset) % BULB_COLORS.length],
      delay: round(hash01(i + seedOffset * 31 + 7) * 2.4),
    };
  });
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
