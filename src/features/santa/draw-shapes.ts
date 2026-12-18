import type { Ctx2D } from "./ctx";
import type { Shape } from "./art";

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
        ctx.fillStyle = shape.fill;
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
  }
  ctx.restore();
}

function fillAndStroke(ctx: Ctx2D, shape: Shape) {
  if (shape.fill && shape.fill !== "none") {
    ctx.fillStyle = shape.fill;
    ctx.fill();
  }
  if (shape.stroke) {
    ctx.strokeStyle = shape.stroke;
    ctx.lineWidth = shape.strokeWidth ?? 1;
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

export function drawShapes(ctx: Ctx2D, shapes: readonly Shape[]): void {
  for (const shape of shapes) drawShape(ctx, shape);
}
