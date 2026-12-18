import { hash01 } from "@/lib/prng";
import { getBackground } from "@/config/backgrounds";
import {
  pineTree,
  radialGlow,
  scatter,
  STAGE,
  verticalGradient,
  wrap,
  type BackgroundPainter,
} from "./helpers";

const FLAKES = Array.from({ length: 70 }, (_, i) => ({
  x: hash01(i * 1.7) * STAGE.width,
  y: hash01(i * 2.9 + 4) * (STAGE.height + 40),
  r: 1 + hash01(i * 4.1 + 7) * 2.2,
  speed: 28 + hash01(i * 5.3 + 9) * 40,
  sway: 6 + hash01(i * 6.1 + 2) * 14,
  phase: hash01(i * 3.3) * 6.28,
}));

const STARS = scatter(70, 11, { x: 0, y: 0, w: STAGE.width, h: 330 });

export function snowyNight(): BackgroundPainter {
  const { sky } = getBackground("snowy-night");
  return {
    paintStatic(ctx) {
      ctx.fillStyle = verticalGradient(ctx, sky, 0, STAGE.groundY);
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);

      for (const s of STARS) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + s.k * 0.6})`;
        ctx.fillRect(s.x, s.y, 1 + s.k * 1.2, 1 + s.k * 1.2);
      }

      // Moon, with a soft halo and a few craters.
      radialGlow(ctx, 282, 96, 90, "#cfe3ff", 0.35);
      ctx.fillStyle = "#f4f1df";
      ctx.beginPath();
      ctx.arc(282, 96, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(190,190,170,0.5)";
      for (const [x, y, r] of [[273, 90, 5], [290, 104, 4], [286, 84, 3]]) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Far hills.
      ctx.fillStyle = "#1c3a66";
      ctx.beginPath();
      ctx.moveTo(0, 470);
      ctx.bezierCurveTo(80, 430, 150, 460, 220, 450);
      ctx.bezierCurveTo(280, 440, 330, 455, 360, 440);
      ctx.lineTo(360, STAGE.groundY);
      ctx.lineTo(0, STAGE.groundY);
      ctx.fill();

      // Little houses with glowing windows.
      const houses = [
        { x: 18, w: 54, h: 40, roof: "#7a2a35" },
        { x: 282, w: 58, h: 44, roof: "#2f5d7a" },
        { x: 84, w: 36, h: 30, roof: "#8a5a2a" },
      ];
      for (const h of houses) {
        const base = 506;
        ctx.fillStyle = "#13233f";
        ctx.fillRect(h.x, base - h.h, h.w, h.h);
        ctx.fillStyle = h.roof;
        ctx.beginPath();
        ctx.moveTo(h.x - 5, base - h.h);
        ctx.lineTo(h.x + h.w / 2, base - h.h - 22);
        ctx.lineTo(h.x + h.w + 5, base - h.h);
        ctx.fill();
        ctx.fillStyle = "#fff3c4";
        ctx.fillRect(h.x + h.w * 0.2, base - h.h * 0.7, 9, 9);
        ctx.fillRect(h.x + h.w * 0.6, base - h.h * 0.7, 9, 9);
        ctx.fillStyle = "#f2f7ff";
        ctx.fillRect(h.x - 5, base - h.h - 2, h.w + 10, 4);
      }

      for (const [x, h] of [[8, 90], [58, 70], [310, 96], [346, 66], [112, 56]] as const) {
        pineTree(ctx, x, 520, h, "#0f2d3f", "#e8f1ff");
      }

      // Snowy ground.
      ctx.fillStyle = verticalGradient(ctx, ["#e8f1ff", "#c3d6f2", "#9db6dc"], STAGE.groundY - 14, STAGE.height);
      ctx.beginPath();
      ctx.moveTo(0, STAGE.groundY + 6);
      ctx.bezierCurveTo(90, STAGE.groundY - 14, 170, STAGE.groundY + 12, 250, STAGE.groundY - 4);
      ctx.bezierCurveTo(300, STAGE.groundY - 12, 340, STAGE.groundY, 360, STAGE.groundY - 6);
      ctx.lineTo(360, STAGE.height);
      ctx.lineTo(0, STAGE.height);
      ctx.fill();
    },

    paintDynamic(ctx, t) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (const f of FLAKES) {
        const y = wrap(f.y + t * f.speed, STAGE.height + 40) - 20;
        const x = f.x + Math.sin(t * 0.8 + f.phase) * f.sway;
        ctx.globalAlpha = 0.55 + f.r * 0.15;
        ctx.beginPath();
        ctx.arc(x, y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
