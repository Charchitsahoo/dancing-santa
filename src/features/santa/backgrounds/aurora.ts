import { getBackground } from "@/config/backgrounds";
import { pineTree, scatter, STAGE, verticalGradient, withAlpha, type BackgroundPainter } from "./helpers";
import type { Ctx2D } from "../ctx";

const STARS = scatter(90, 21, { x: 0, y: 0, w: STAGE.width, h: 380 });

const RIBBONS = [
  { color: "#3dffb0", base: 150, amp: 34, speed: 0.35, phase: 0, height: 190 },
  { color: "#5ab0ff", base: 190, amp: 28, speed: 0.28, phase: 2, height: 150 },
  { color: "#b57bff", base: 120, amp: 24, speed: 0.42, phase: 4, height: 130 },
];

function ribbon(ctx: Ctx2D, r: (typeof RIBBONS)[number], t: number) {
  // A curtain: a wavy top edge with a vertical gradient that fades to nothing below it.
  const top = (x: number) =>
    r.base + Math.sin(x / 55 + t * r.speed * 2 + r.phase) * r.amp + Math.sin(x / 23 + t * r.speed * 3) * 8;
  const g = ctx.createLinearGradient(0, r.base - r.amp, 0, r.base + r.height);
  g.addColorStop(0, withAlpha(r.color, 0.0));
  g.addColorStop(0.15, withAlpha(r.color, 0.55));
  g.addColorStop(1, withAlpha(r.color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, top(0));
  for (let x = 0; x <= STAGE.width; x += 12) ctx.lineTo(x, top(x));
  for (let x = STAGE.width; x >= 0; x -= 12) ctx.lineTo(x, top(x) + r.height * (0.7 + 0.3 * Math.sin(x / 40 + t * 0.6)));
  ctx.closePath();
  ctx.fill();
}

export function aurora(): BackgroundPainter {
  const { sky } = getBackground("aurora");
  return {
    paintStatic(ctx) {
      ctx.fillStyle = verticalGradient(ctx, sky, 0, STAGE.groundY);
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);
      for (const s of STARS) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + s.k * 0.6})`;
        ctx.fillRect(s.x, s.y, 1 + s.k, 1 + s.k);
      }
      // Mountains.
      ctx.fillStyle = "#0b2433";
      ctx.beginPath();
      ctx.moveTo(0, 470);
      for (const [x, y] of [[40, 420], [90, 462], [150, 400], [210, 458], [270, 410], [320, 452], [360, 425]]) ctx.lineTo(x, y);
      ctx.lineTo(360, STAGE.groundY);
      ctx.lineTo(0, STAGE.groundY);
      ctx.fill();
      ctx.fillStyle = "rgba(220,240,255,0.75)";
      for (const [x, y] of [[150, 400], [270, 410], [40, 420]]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 16, y + 26);
        ctx.lineTo(x - 16, y + 26);
        ctx.fill();
      }
      for (const [x, h] of [[12, 110], [52, 80], [96, 62], [262, 70], [312, 104], [348, 76], [20, 60]] as const) {
        pineTree(ctx, x, 540, h, "#06161f", "#cfe4f2");
      }
      ctx.fillStyle = verticalGradient(ctx, ["#d6ecf5", "#9cc3d8", "#6d95b4"], STAGE.groundY - 12, STAGE.height);
      ctx.beginPath();
      ctx.moveTo(0, STAGE.groundY + 4);
      ctx.bezierCurveTo(100, STAGE.groundY - 14, 220, STAGE.groundY + 10, 360, STAGE.groundY - 8);
      ctx.lineTo(360, STAGE.height);
      ctx.lineTo(0, STAGE.height);
      ctx.fill();
    },

    paintDynamic(ctx, t) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const r of RIBBONS) ribbon(ctx, r, t);
      ctx.restore();
      // A few stars twinkle.
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 12; i++) {
        const s = STARS[i * 7];
        ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.4 + i));
        ctx.fillRect(s.x - 0.5, s.y - 0.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    },
  };
}
