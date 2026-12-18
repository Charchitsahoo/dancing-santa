import type { Ctx2D } from "./ctx";
import { GRADIENTS, furLayers, type Fill, type Shape } from "./art";

/** Parsed SVG path strings, kept so a path is parsed once, not once per frame. */
const pathCache = new Map<string, Path2D>();

function pathFor(d: string): Path2D {
  let p = pathCache.get(d);
  if (!p) {
    p = new Path2D(d);
    pathCache.set(d, p);
  }
  return p;
}

/** Gradients belong to one canvas context, so each context keeps its own. */
const gradientCache = new WeakMap<object, Map<string, CanvasGradient>>();

function resolveFill(ctx: Ctx2D, fill: Fill): string | CanvasGradient {
  if (typeof fill === "string") return fill;
  let perCtx = gradientCache.get(ctx);
  if (!perCtx) {
    perCtx = new Map();
    gradientCache.set(ctx, perCtx);
  }
  const hit = perCtx.get(fill.gradient);
  if (hit) return hit;

  const spec = GRADIENTS[fill.gradient];
  if (!spec) throw new Error(`Unknown gradient: ${fill.gradient}`);
  const g =
    spec.kind === "linear"
      ? ctx.createLinearGradient(spec.x1, spec.y1, spec.x2, spec.y2)
      : ctx.createRadialGradient(spec.cx, spec.cy, 0, spec.cx, spec.cy, spec.r);
  for (const [offset, color] of spec.stops) g.addColorStop(offset, color);
  perCtx.set(fill.gradient, g);
  return g;
}

/** A rounded rectangle path using arcTo, which every browser's canvas supports. */
function roundedRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fillAndStroke(ctx: Ctx2D, shape: Shape) {
  if (shape.fill && shape.fill !== "none") {
    ctx.fillStyle = resolveFill(ctx, shape.fill);
    ctx.fill();
  }
  if (shape.stroke) {
    ctx.strokeStyle = shape.stroke;
    ctx.lineWidth = shape.strokeWidth ?? 1;
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

/** Draws one shape from the shared Santa artwork with the same fills and strokes as the SVG. */
export function drawShape(ctx: Ctx2D, shape: Shape): void {
  ctx.save();
  if (shape.opacity !== undefined) ctx.globalAlpha *= shape.opacity;

  switch (shape.kind) {
    case "rect":
      roundedRect(ctx, shape.x, shape.y, shape.width, shape.height, shape.rx ?? 0);
      fillAndStroke(ctx, shape);
      break;
    case "circle":
      ctx.beginPath();
      ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
      fillAndStroke(ctx, shape);
      break;
    case "ellipse":
      ctx.beginPath();
      ctx.ellipse(shape.cx, shape.cy, shape.rx, shape.ry, ((shape.rotate ?? 0) * Math.PI) / 180, 0, Math.PI * 2);
      fillAndStroke(ctx, shape);
      break;
    case "path": {
      const path = pathFor(shape.d);
      if (shape.fill && shape.fill !== "none") {
        ctx.fillStyle = resolveFill(ctx, shape.fill);
        ctx.fill(path);
      }
      if (shape.stroke) {
        ctx.strokeStyle = shape.stroke;
        ctx.lineWidth = shape.strokeWidth ?? 1;
        ctx.lineCap = "round";
        ctx.stroke(path);
      }
      break;
    }
    case "fur": {
      ctx.clip(pathFor(shape.clip));
      ctx.lineCap = "round";
      const baseAlpha = ctx.globalAlpha;
      for (const layer of furLayers(shape)) {
        ctx.globalAlpha = baseAlpha * layer.opacity;
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = layer.width;
        ctx.stroke(pathFor(layer.d));
      }
      break;
    }
  }
  ctx.restore();
}

export function drawShapes(ctx: Ctx2D, shapes: readonly Shape[]): void {
  for (const shape of shapes) drawShape(ctx, shape);
}
