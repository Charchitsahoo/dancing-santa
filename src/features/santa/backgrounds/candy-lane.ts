import { getBackground } from "@/config/backgrounds";
import { hash01 } from "@/lib/prng";
import { sparkle, scatter, STAGE, verticalGradient, wrap, type BackgroundPainter } from "./helpers";
import type { Ctx2D } from "../ctx";

const SPARKLES = scatter(26, 5, { x: 0, y: 20, w: STAGE.width, h: 500 });
const SPRINKLES = Array.from({ length: 34 }, (_, i) => ({
  x: hash01(i * 1.9) * STAGE.width,
  y: hash01(i * 3.7 + 2) * STAGE.height,
  speed: 14 + hash01(i * 5.1) * 18,
  color: ["#ffffff", "#ffd24a", "#7ee8c5", "#ffb3c7"][i % 4],
  rot: hash01(i * 7.7) * 3,
}));

/** A candy cane: a striped pole with a hooked top. Drawn in a clipped path so stripes follow the curve. */
function candyCane(ctx: Ctx2D, x: number, baseY: number, h: number, flip: 1 | -1) {
  const width = 16;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  const path = new Path2D();
  path.moveTo(x, baseY);
  path.lineTo(x, baseY - h);
  path.arc(x + flip * 28, baseY - h, 28, Math.PI, flip === 1 ? 0 : Math.PI * 2, flip === -1);
  ctx.strokeStyle = "#fbf6ee";
  ctx.stroke(path);
  ctx.setLineDash([12, 14]);
  ctx.strokeStyle = "#d7263d";
  ctx.stroke(path);
  ctx.restore();
}

function lollipop(ctx: Ctx2D, x: number, y: number, r: number, c1: string, c2: string) {
  ctx.fillStyle = "#fbf6ee";
  ctx.fillRect(x - 2.5, y, 5, r * 3);
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = c2;
  ctx.lineWidth = r * 0.28;
  ctx.beginPath();
  for (let a = 0; a < 12.5; a += 0.2) {
    const rr = (a / 12.5) * r * 0.9;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function sugarTree(ctx: Ctx2D, x: number, baseY: number, h: number, color: string) {
  ctx.fillStyle = "#8a5a2a";
  ctx.fillRect(x - 4, baseY - 12, 8, 12);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const top = baseY - h + i * h * 0.26;
    const half = h * 0.2 * (0.7 + i * 0.3);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + half, top + h * 0.42);
    ctx.lineTo(x - half, top + h * 0.42);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(x + (hash01(x + i) - 0.5) * h * 0.4, baseY - h * 0.2 - hash01(x + i * 2) * h * 0.65, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function candyLane(): BackgroundPainter {
  const { sky } = getBackground("candy-lane");
  return {
    paintStatic(ctx) {
      ctx.fillStyle = verticalGradient(ctx, sky, 0, STAGE.groundY);
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);

      // Swirly candy hills.
      ctx.fillStyle = "#ff9ab3";
      ctx.beginPath();
      ctx.moveTo(0, 470);
      ctx.bezierCurveTo(70, 420, 140, 470, 210, 450);
      ctx.bezierCurveTo(270, 432, 320, 462, 360, 440);
      ctx.lineTo(360, STAGE.groundY);
      ctx.lineTo(0, STAGE.groundY);
      ctx.fill();

      lollipop(ctx, 60, 330, 30, "#ffe27a", "#e0527a");
      lollipop(ctx, 300, 290, 36, "#8ff0d0", "#ff5d8f");
      lollipop(ctx, 330, 420, 22, "#fff", "#d7263d");

      sugarTree(ctx, 36, 540, 150, "#4fc4a0");
      sugarTree(ctx, 328, 540, 170, "#3aa68a");
      sugarTree(ctx, 100, 530, 100, "#6fdcb8");

      candyCane(ctx, 18, 548, 250, 1);
      candyCane(ctx, 342, 548, 210, -1);

      // Sugar-dusted ground.
      ctx.fillStyle = verticalGradient(ctx, ["#fff7fb", "#ffd6e4", "#f5a9c3"], STAGE.groundY - 10, STAGE.height);
      ctx.beginPath();
      ctx.moveTo(0, STAGE.groundY + 4);
      ctx.bezierCurveTo(100, STAGE.groundY - 12, 200, STAGE.groundY + 10, 360, STAGE.groundY - 6);
      ctx.lineTo(360, STAGE.height);
      ctx.lineTo(0, STAGE.height);
      ctx.fill();
      ctx.strokeStyle = "rgba(215,38,61,0.35)";
      ctx.lineWidth = 6;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-10, 580 + i * 18);
        ctx.quadraticCurveTo(180, 560 + i * 18, 370, 585 + i * 18);
        ctx.stroke();
      }
    },

    paintDynamic(ctx, t) {
      ctx.fillStyle = "#fff";
      for (const s of SPARKLES) {
        const tw = Math.max(0, Math.sin(t * (1.5 + s.k * 2) + s.k * 20));
        ctx.globalAlpha = tw * 0.9;
        sparkle(ctx, s.x, s.y, 3 + s.k * 5 * tw);
      }
      ctx.globalAlpha = 1;
      for (const p of SPRINKLES) {
        const y = wrap(p.y + t * p.speed, STAGE.height + 20) - 10;
        ctx.save();
        ctx.translate(p.x + Math.sin(t + p.rot * 5) * 6, y);
        ctx.rotate(p.rot + t * 0.8);
        ctx.fillStyle = p.color;
        ctx.fillRect(-4, -1.2, 8, 2.4);
        ctx.restore();
      }
    },
  };
}
