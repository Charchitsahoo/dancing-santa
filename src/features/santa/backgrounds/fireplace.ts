import { getBackground } from "@/config/backgrounds";
import { radialGlow, STAGE, verticalGradient, type BackgroundPainter } from "./helpers";

const FIRE = { x: 180, y: 548, w: 190 };

const STOCKINGS = [
  { x: 40, color: "#d7263d", cuff: "#f7f4ec" },
  { x: 92, color: "#2e8b57", cuff: "#f7f4ec" },
  { x: 268, color: "#2e8b57", cuff: "#f7f4ec" },
  { x: 320, color: "#d7263d", cuff: "#f7f4ec" },
];

export function fireplace(): BackgroundPainter {
  const { sky } = getBackground("fireplace");
  return {
    paintStatic(ctx) {
      // Wall, with faint vertical stripes of wallpaper.
      ctx.fillStyle = verticalGradient(ctx, sky);
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      for (let x = 0; x < STAGE.width; x += 36) ctx.fillRect(x, 0, 18, 330);

      // Chimney breast: brick wall behind the mantel.
      ctx.fillStyle = "#6b2c1c";
      ctx.fillRect(40, 190, 280, STAGE.groundY - 190);
      for (let row = 0; row < 18; row++) {
        const y = 200 + row * 20;
        ctx.fillStyle = "#3e150c";
        ctx.fillRect(40, y + 19, 280, 1.5);
        const off = row % 2 ? 0 : 20;
        for (let x = 40 + off; x < 320; x += 40) ctx.fillRect(x, y, 1.5, 20);
      }

      // Firebox.
      ctx.fillStyle = "#120805";
      ctx.beginPath();
      ctx.moveTo(FIRE.x - FIRE.w / 2, FIRE.y);
      ctx.lineTo(FIRE.x - FIRE.w / 2, 420);
      ctx.quadraticCurveTo(FIRE.x, 370, FIRE.x + FIRE.w / 2, 420);
      ctx.lineTo(FIRE.x + FIRE.w / 2, FIRE.y);
      ctx.fill();
      // Logs.
      ctx.fillStyle = "#3a2214";
      for (const [x, y, w, rot] of [[-50, 530, 100, -0.1], [-10, 520, 100, 0.12]] as const) {
        ctx.save();
        ctx.translate(FIRE.x + x, y);
        ctx.rotate(rot);
        ctx.fillRect(0, 0, w, 16);
        ctx.restore();
      }

      // Mantel with a garland and lights.
      ctx.fillStyle = "#4a2a14";
      ctx.fillRect(18, 168, 324, 24);
      ctx.fillStyle = "#6d4122";
      ctx.fillRect(18, 168, 324, 6);
      ctx.strokeStyle = "#1f6b3a";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(24, 164);
      ctx.quadraticCurveTo(110, 186, 180, 164);
      ctx.quadraticCurveTo(250, 186, 336, 164);
      ctx.stroke();
      for (const [x, y, c] of [[60, 175, "#f5c451"], [120, 176, "#d7263d"], [180, 164, "#f5c451"], [240, 176, "#d7263d"], [300, 175, "#f5c451"]] as const) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stockings, hung from the mantel.
      for (const s of STOCKINGS) {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.x - 11, 194);
        ctx.lineTo(s.x + 11, 194);
        ctx.lineTo(s.x + 11, 236);
        ctx.quadraticCurveTo(s.x + 12, 258, s.x - 6, 258);
        ctx.quadraticCurveTo(s.x - 22, 258, s.x - 18, 244);
        ctx.lineTo(s.x - 11, 244);
        ctx.fill();
        ctx.fillStyle = s.cuff;
        ctx.fillRect(s.x - 13, 192, 26, 12);
      }

      // Hearth, floorboards and rug.
      ctx.fillStyle = "#3a2214";
      ctx.fillRect(0, STAGE.groundY, STAGE.width, STAGE.height - STAGE.groundY);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      for (let x = 0; x < STAGE.width; x += 45) ctx.fillRect(x, STAGE.groundY, 2, STAGE.height - STAGE.groundY);
      ctx.fillStyle = "#8c1d2c";
      ctx.beginPath();
      ctx.ellipse(180, 600, 160, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f5c451";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(180, 600, 140, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    },

    paintDynamic(ctx, t) {
      // Flames: three overlapping tongues that flicker out of step.
      const flicker = 0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 5.1);
      radialGlow(ctx, FIRE.x, 470, 190, "#ff9a3c", 0.38 * flicker);
      radialGlow(ctx, FIRE.x, 560, 260, "#ff6a1f", 0.18 * flicker);

      const tongues = [
        { dx: -50, h: 78, w: 34, color: "#e8531c", s: 0 },
        { dx: 0, h: 104, w: 44, color: "#ff8a1f", s: 1.7 },
        { dx: 50, h: 70, w: 32, color: "#e8531c", s: 3.1 },
        { dx: -20, h: 62, w: 26, color: "#ffd24a", s: 2.2 },
        { dx: 24, h: 56, w: 24, color: "#ffd24a", s: 4.4 },
      ];
      for (const f of tongues) {
        const h = f.h * (0.82 + 0.22 * Math.sin(t * 9 + f.s) * Math.cos(t * 4.3 + f.s));
        const lean = Math.sin(t * 5 + f.s) * 7;
        const x = FIRE.x + f.dx;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.moveTo(x - f.w / 2, 536);
        ctx.quadraticCurveTo(x - f.w * 0.6, 536 - h * 0.5, x + lean, 536 - h);
        ctx.quadraticCurveTo(x + f.w * 0.6, 536 - h * 0.5, x + f.w / 2, 536);
        ctx.fill();
      }
    },
  };
}
