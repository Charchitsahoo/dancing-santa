import { hash01 } from "@/lib/prng";
import type { Ctx2D } from "../ctx";

/** The stage is painted on a fixed 9:16 canvas; every scene uses these logical units. */
export const STAGE = { width: 360, height: 640, groundY: 548 } as const;

export interface BackgroundPainter {
  /** Everything that never moves. Painted once into a cache. */
  paintStatic(ctx: Ctx2D): void;
  /** Everything that moves, `t` seconds into the clip. Drawn on top of the cache every frame. */
  paintDynamic(ctx: Ctx2D, t: number): void;
}

export function verticalGradient(ctx: Ctx2D, stops: readonly string[], y0: number = 0, y1: number = STAGE.height): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

export function radialGlow(ctx: Ctx2D, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, withAlpha(color, alpha));
  g.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** "#rrggbb" to "rgba(r,g,b,a)". */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** A four-pointed sparkle. */
export function sparkle(ctx: Ctx2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

/** A pine of three overlapping triangle tiers on a short trunk, standing with its base at (x, baseY). */
export function pineTree(ctx: Ctx2D, x: number, baseY: number, h: number, color: string, snow?: string) {
  const trunkH = h * 0.1;
  const crownTop = baseY - h;
  for (let i = 0; i < 3; i++) {
    const top = crownTop + i * h * 0.24;
    const bottom = top + h * 0.42;
    const half = h * 0.25 * (0.6 + i * 0.22);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, bottom);
    ctx.lineTo(x - half, bottom);
    ctx.closePath();
    ctx.fill();
    if (snow) {
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + half * 0.5, top + h * 0.14);
      ctx.quadraticCurveTo(x, top + h * 0.1, x - half * 0.5, top + h * 0.14);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = color;
  ctx.fillRect(x - h * 0.035, baseY - trunkH, h * 0.07, trunkH);
}

/** Deterministic points scattered over a box, so scenes look the same every time. */
export function scatter(count: number, seed: number, box: { x: number; y: number; w: number; h: number }) {
  return Array.from({ length: count }, (_, i) => ({
    x: box.x + hash01(seed + i * 3.1) * box.w,
    y: box.y + hash01(seed + i * 5.7 + 1) * box.h,
    k: hash01(seed + i * 7.3 + 2),
  }));
}

/** Wraps `v` into [0, range). */
export const wrap = (v: number, range: number) => ((v % range) + range) % range;
