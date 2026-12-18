import { getBackground } from "@/config/backgrounds";
import type { Ctx2D } from "../ctx";
import { hash01 } from "@/lib/prng";
import { radialGlow, STAGE, verticalGradient, type BackgroundPainter } from "./helpers";

const BULB_COLORS = ["#ff4d5e", "#ffd24a", "#5ee08a", "#59b8ff"];
const BULBS = Array.from({ length: 13 }, (_, i) => {
  const x = 12 + i * 28;
  return { x, y: 40 + Math.sin(i * 0.9) * 0 + 22 * Math.sin((i / 12) * Math.PI), color: BULB_COLORS[i % 4], phase: hash01(i * 2.3) * 6.28 };
});

function shelf(ctx: Ctx2D, y: number, seed: number) {
  ctx.fillStyle = "#5a3a1e";
  ctx.fillRect(0, y, STAGE.width, 10);
  ctx.fillStyle = "#7b5230";
  ctx.fillRect(0, y, STAGE.width, 3);
  // Toys, packed along the shelf. Santa hides the middle, so the sides carry the detail.
  let x = 8 + hash01(seed) * 10;
  let i = 0;
  while (x < STAGE.width - 20) {
    const kind = Math.floor(hash01(seed + i * 3.7) * 4);
    const hue = ["#d7263d", "#f5c451", "#59b8ff", "#5ee08a", "#ff8fb1"][Math.floor(hash01(seed + i * 9.1) * 5)];
    if (kind === 0) {
      ctx.fillStyle = hue; // Block with a ribbon.
      ctx.fillRect(x, y - 28, 28, 28);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.fillRect(x + 12, y - 28, 4, 28);
      ctx.fillRect(x, y - 16, 28, 4);
      x += 36;
    } else if (kind === 1) {
      ctx.fillStyle = hue; // Ball.
      ctx.beginPath();
      ctx.arc(x + 14, y - 14, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + 14, y - 14, 9, 0.3, 2.6);
      ctx.stroke();
      x += 36;
    } else if (kind === 2) {
      ctx.fillStyle = "#a9713f"; // Teddy.
      ctx.beginPath();
      ctx.arc(x + 14, y - 12, 12, 0, Math.PI * 2);
      ctx.arc(x + 14, y - 32, 9, 0, Math.PI * 2);
      ctx.arc(x + 7, y - 39, 4, 0, Math.PI * 2);
      ctx.arc(x + 21, y - 39, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#222";
      ctx.fillRect(x + 10, y - 34, 2, 2);
      ctx.fillRect(x + 16, y - 34, 2, 2);
      x += 36;
    } else {
      ctx.fillStyle = hue; // Little train.
      ctx.fillRect(x, y - 16, 40, 12);
      ctx.fillRect(x + 26, y - 26, 14, 10);
      ctx.fillStyle = "#222";
      for (const dx of [8, 20, 33]) {
        ctx.beginPath();
        ctx.arc(x + dx, y - 3, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      x += 48;
    }
    i++;
  }
}

export function workshop(): BackgroundPainter {
  const { sky } = getBackground("workshop");
  return {
    paintStatic(ctx) {
      ctx.fillStyle = verticalGradient(ctx, sky);
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);
      // Wall planks.
      ctx.fillStyle = "rgba(0,0,0,0.14)";
      for (let x = 0; x < STAGE.width; x += 40) ctx.fillRect(x, 0, 2, STAGE.groundY);

      shelf(ctx, 190, 1);
      shelf(ctx, 330, 7);
      shelf(ctx, 470, 13);

      // Window with the night outside.
      ctx.fillStyle = "#5a3a1e";
      ctx.fillRect(250, 70, 90, 80);
      ctx.fillStyle = "#12304f";
      ctx.fillRect(255, 75, 80, 70);
      ctx.fillStyle = "#5a3a1e";
      ctx.fillRect(293, 75, 4, 70);
      ctx.fillRect(255, 108, 80, 4);
      ctx.fillStyle = "#fff";
      for (const [x, y] of [[268, 90], [310, 126], [322, 88], [272, 130]]) ctx.fillRect(x, y, 2, 2);

      // Floor.
      ctx.fillStyle = "#6b4426";
      ctx.fillRect(0, STAGE.groundY, STAGE.width, STAGE.height - STAGE.groundY);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      for (let x = 0; x < STAGE.width; x += 52) ctx.fillRect(x, STAGE.groundY, 2, STAGE.height - STAGE.groundY);
      ctx.fillRect(0, STAGE.groundY, STAGE.width, 3);

      // The string of lights hangs over everything: its wire is static.
      ctx.strokeStyle = "#1a1a1a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      BULBS.forEach((b, i) => (i === 0 ? ctx.moveTo(b.x, b.y - 8) : ctx.lineTo(b.x, b.y - 8)));
      ctx.stroke();
    },

    paintDynamic(ctx, t) {
      for (const b of BULBS) {
        const glow = 0.55 + 0.45 * Math.sin(t * 3 + b.phase);
        radialGlow(ctx, b.x, b.y + 4, 24, b.color, 0.5 * glow);
        ctx.globalAlpha = 0.55 + 0.45 * glow;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 4, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
}
