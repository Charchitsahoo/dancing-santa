import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from "three";
import { fbm, makeRng } from "./util";

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): AnyCanvas {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}
export function ctxOf(c: AnyCanvas): Ctx {
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas is not available");
  return ctx as Ctx;
}

/** Turns a grey height map into a tangent-space normal map. Brighter = higher. */
export function heightToNormal(src: AnyCanvas, strength: number, repeat = false): CanvasTexture {
  const w = src.width;
  const h = src.height;
  const sctx = ctxOf(src);
  const hd = sctx.getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const octx = ctxOf(out);
  const od = octx.createImageData(w, h);
  const at = (x: number, y: number) => {
    const xx = repeat ? (x + w) % w : Math.min(w - 1, Math.max(0, x));
    const yy = repeat ? (y + h) % h : Math.min(h - 1, Math.max(0, y));
    return hd[(yy * w + xx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      od.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      od.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255; // canvas y points down, texture v points up
      od.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      od.data[i + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);
  return toTexture(out, false, repeat);
}

export function toTexture(c: AnyCanvas, srgb: boolean, repeat = false): CanvasTexture {
  const t = new CanvasTexture(c as HTMLCanvasElement);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Draws a soft, slightly uneven line, like a skin crease. */
function softLine(ctx: Ctx, pts: [number, number][], width: number, rgb: string, alpha: number) {
  const passes = [
    [3.2, 0.18],
    [1.9, 0.3],
    [1, 0.55],
  ];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [wm, am] of passes) {
    ctx.strokeStyle = `rgba(${rgb},${alpha * am})`;
    ctx.lineWidth = width * wm;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

/** Head ellipsoid radii in metres. Shared by the sculpt, the painting and the beard. */
export const HEAD_RADII = { x: 0.085, y: 0.12, z: 0.1 } as const;

/**
 * Maps a point on the front of the head (metres, head space) to a pixel on the head texture.
 * The head mesh uses the same layout: u = azimuth (face at 0.5, seam at the back), v = polar angle.
 */
export function headPixel(x: number, y: number, W: number, H: number): [number, number] {
  const r = HEAD_RADII;
  const nx = x / r.x;
  const ny = y / r.y;
  const nz = Math.sqrt(Math.max(0.0001, 1 - nx * nx - ny * ny));
  const len = Math.hypot(nx, ny, nz);
  const u = (Math.atan2(nx / len, nz / len) + Math.PI) / (Math.PI * 2); // front of the face is u = 0.5
  const v = Math.acos(Math.max(-1, Math.min(1, ny / len))) / Math.PI;
  return [u * W, v * H];
}

export interface SkinTextures {
  map: CanvasTexture;
  normalMap: CanvasTexture;
}

/** Paints Santa's own face: ruddy cheeks, crow's feet, brow lines, pores. */
export function paintSkin(W: number, seed = 7): SkinTextures {
  const H = W / 2;
  const rng = makeRng(seed);
  const P = (x: number, y: number) => headPixel(x, y, W, H);
  const sx = W / (Math.PI * 2 * 0.1); // pixels per metre, across
  const sy = H / (Math.PI * 0.12); // pixels per metre, up

  // ---- colour ----
  const col = makeCanvas(W, H);
  const c = ctxOf(col);
  c.fillStyle = "#e6a68c";
  c.fillRect(0, 0, W, H);

  const blob = (x: number, y: number, rm: number, rgba: string, squash = sy / sx) => {
    const [px, py] = P(x, y);
    const r = rm * sx;
    c.save();
    c.translate(px, py);
    c.scale(1, squash);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba);
    g.addColorStop(1, rgba.replace(/[\d.]+\)$/, "0)"));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  };

  // large mottled colour variation, so the skin never looks like one flat colour
  for (let i = 0; i < 260; i++) {
    const tone = rng.next();
    const rgba =
      tone < 0.45 ? "rgba(214,120,112,0.07)" : tone < 0.75 ? "rgba(235,200,160,0.08)" : "rgba(196,128,104,0.07)";
    const r = rng.range(40, 240);
    const x = rng.next() * W;
    const y = rng.next() * H;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba);
    g.addColorStop(1, rgba.replace(/[\d.]+\)$/, "0)"));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // forehead is a little paler, the face is flushed
  blob(0, 0.07, 0.07, "rgba(240,205,180,0.35)");
  blob(0.055, -0.026, 0.036, "rgba(222,86,78,0.62)"); // apple of the cheek
  blob(-0.055, -0.026, 0.036, "rgba(222,86,78,0.62)");
  blob(0.068, -0.01, 0.026, "rgba(222,110,100,0.3)");
  blob(-0.068, -0.01, 0.026, "rgba(222,110,100,0.3)");
  blob(0, -0.032, 0.024, "rgba(206,84,76,0.5)"); // nose
  blob(0.014, -0.034, 0.011, "rgba(196,70,66,0.45)");
  blob(-0.014, -0.034, 0.011, "rgba(196,70,66,0.45)");
  blob(0, 0.01, 0.014, "rgba(214,140,124,0.25)"); // bridge
  // eye sockets: warm shadow, a touch of violet under the eye
  for (const s of [-1, 1]) {
    blob(s * 0.036, 0.013, 0.026, "rgba(150,84,78,0.34)");
    blob(s * 0.035, -0.004, 0.022, "rgba(138,96,128,0.3)");
    blob(s * 0.04, 0.034, 0.02, "rgba(200,140,126,0.25)"); // under the brow
  }
  // nostrils and the shadow under the nose
  for (const s of [-1, 1]) blob(s * 0.0075, -0.0405, 0.0055, "rgba(66,24,24,0.8)");
  blob(0, -0.048, 0.016, "rgba(150,70,64,0.35)");
  // lips
  {
    const arcY = (x: number) => -0.0685 + 0.0095 * (x / 0.046) ** 2;
    const along = (dy: number, x0: number, x1: number) => {
      const out: [number, number][] = [];
      for (let k = 0; k <= 14; k++) {
        const x = x0 + ((x1 - x0) * k) / 14;
        out.push(P(x, arcY(x) + dy) as [number, number]);
      }
      return out;
    };
    // lips, then the dark opening with a row of teeth
    softLine(c, along(0.0072, -0.042, 0.042), 24, "176,86,88", 0.85);
    softLine(c, along(-0.0078, -0.042, 0.042), 30, "190,100,100", 0.85);
    c.save();
    c.beginPath();
    const top = along(0.0018, -0.046, 0.046);
    const bot = along(-0.0072, -0.046, 0.046).reverse();
    [...top, ...bot].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = "rgba(58,16,20,0.96)";
    c.fill();
    c.clip();
    c.beginPath();
    const th0 = along(0.0018, -0.038, 0.038);
    const th1 = along(-0.0034, -0.038, 0.038).reverse();
    [...th0, ...th1].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = "rgba(244,238,224,0.97)";
    c.fill();
    c.restore();
    softLine(c, along(-0.0072, -0.042, 0.042), 5, "70,24,28", 0.7);
  }
  // age spots and freckles
  for (let i = 0; i < 90; i++) {
    const x = rng.range(-0.075, 0.075);
    const y = rng.range(-0.06, 0.09);
    const [px, py] = P(x, y);
    c.fillStyle = `rgba(150,96,70,${rng.range(0.1, 0.26)})`;
    c.beginPath();
    c.ellipse(px, py, rng.range(1.5, 5), rng.range(1.5, 4.5), 0, 0, Math.PI * 2);
    c.fill();
  }
  // tiny broken capillaries on the cheeks and nose
  for (let i = 0; i < 70; i++) {
    const s = rng.next() < 0.5 ? -1 : 1;
    const bx = rng.next() < 0.3 ? 0 : s * rng.range(0.04, 0.066);
    const by = bx === 0 ? rng.range(-0.045, -0.02) : rng.range(-0.04, -0.005);
    const [px, py] = P(bx, by);
    const pts: [number, number][] = [];
    let x = px;
    let y = py;
    for (let k = 0; k < 4; k++) {
      pts.push([x, y]);
      x += rng.range(-6, 6);
      y += rng.range(-4, 6);
    }
    c.strokeStyle = "rgba(190,60,70,0.16)";
    c.lineWidth = 0.8;
    c.beginPath();
    pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.stroke();
  }

  // ---- height (pores + creases) ----
  const hc = makeCanvas(W, H);
  const h = ctxOf(hc);
  h.fillStyle = "#808080";
  h.fillRect(0, 0, W, H);
  // skin relief: pores and fine irregular bumps
  for (let i = 0; i < W * 14; i++) {
    const x = rng.next() * W;
    const y = rng.next() * H;
    h.fillStyle = `rgba(0,0,0,${rng.range(0.1, 0.34)})`;
    h.beginPath();
    h.arc(x, y, rng.range(0.5, 1.15), 0, Math.PI * 2);
    h.fill();
  }

  const crease = (pts: [number, number][], widthM: number, depth: number, tint = 0.5) => {
    const px = pts.map(([x, y]) => P(x, y));
    const wpx = widthM * sx;
    softLine(h, px, wpx, "0,0,0", depth);
    softLine(c, px, wpx * 0.9, "132,66,62", depth * tint);
  };
  const wobble = (ptsIn: [number, number][], amt: number) =>
    ptsIn.map(([x, y]) => [x + rng.range(-amt, amt), y + rng.range(-amt, amt) * 0.6] as [number, number]);
  const arc = (cx: number, cy: number, rxm: number, rym: number, a0: number, a1: number, n = 14) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + Math.cos(a) * rxm, cy + Math.sin(a) * rym] as [number, number];
    });

  // forehead lines: long, gently curved, a little broken
  for (let i = 0; i < 5; i++) {
    const y = 0.058 + i * 0.0105;
    const span = 0.052 - i * 0.004;
    const pts = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      const x = (t * 2 - 1) * span;
      return [x, y + Math.sin(t * Math.PI) * 0.0045 - x * x * 1.2] as [number, number];
    });
    crease(wobble(pts.slice(0, 5), 0.0004), 0.0016, 0.45);
    crease(wobble(pts.slice(5, 9), 0.0004), 0.0013, 0.35);
    crease(wobble(pts.slice(9), 0.0004), 0.0016, 0.45);
  }
  // frown lines between the brows
  for (const s of [-1, 1]) {
    crease(wobble([[s * 0.008, 0.044], [s * 0.0075, 0.034], [s * 0.0085, 0.026]], 0.0003), 0.0012, 0.42);
  }
  // crow's feet, fanning out from the outer corner of each eye
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = (-0.62 + i * 0.25) * (s > 0 ? 1 : 1);
      const x0 = s * 0.0635;
      const y0 = 0.011 + (i - 2.5) * 0.002;
      const len = 0.017 - Math.abs(i - 2.5) * 0.0018;
      const pts: [number, number][] = [
        [x0, y0],
        [x0 + s * Math.cos(a) * len * 0.5, y0 + Math.sin(a) * len * 0.5],
        [x0 + s * Math.cos(a) * len, y0 + Math.sin(a) * len + 0.001],
      ];
      crease(pts, 0.0012, 0.7);
    }
    // eye bags and the line under them
    crease(arc(s * 0.035, 0.011, 0.0185, 0.0085, Math.PI * 1.1, Math.PI * 1.9, 10).map(([x, y]) => [x, y - 0.0078] as [number, number]), 0.0014, 0.28);
    // laugh lines from the nose to the mouth corner
    crease(
      [[s * 0.0185, -0.032], [s * 0.026, -0.046], [s * 0.038, -0.051], [s * 0.0525, -0.0555]],
      0.0024,
      0.85,
    );
    crease([[s * 0.0235, -0.0425], [s * 0.0315, -0.0485], [s * 0.04, -0.0555]], 0.0015, 0.45);
    // cheek crease when smiling
    
  }
  // dimples at the mouth corners, under the lip, and the philtrum
  for (const s of [-1, 1]) crease([[s * 0.0525, -0.0555], [s * 0.0555, -0.0515]], 0.0022, 0.8);
  crease([[0, -0.0875], [0.006, -0.088], [-0.006, -0.088]], 0.0015, 0.3);
  crease([[-0.003, -0.0455], [-0.0035, -0.0555]], 0.0012, 0.4);
  crease([[0.003, -0.0455], [0.0035, -0.0555]], 0.0012, 0.4);

  return {
    map: toTexture(col, true),
    normalMap: heightToNormal(hc, 2.2),
  };
}

/** Sclera with veins, a fibrous iris, a dark limbal ring and a pupil. Front of the eye at u = 0.25, v = 0.5. */
export function paintEye(irisHex = "#4f8cc0"): CanvasTexture {
  const W = 1024;
  const H = 512;
  const cv = makeCanvas(W, H);
  const c = ctxOf(cv);
  const rng = makeRng(31);
  const cx = W * 0.25;
  const cy = H * 0.5;
  const R = 92; // iris radius in pixels

  c.fillStyle = "#f1ece6";
  c.fillRect(0, 0, W, H);
  // sclera shading towards the back, and a faint yellow tint
  const sh = c.createRadialGradient(cx, cy, R * 1.2, cx, cy, R * 4.2);
  sh.addColorStop(0, "rgba(255,255,255,0)");
  sh.addColorStop(1, "rgba(150,120,110,0.35)");
  c.fillStyle = sh;
  c.fillRect(0, 0, W, H);
  // fine red veins, more towards the corners
  for (let i = 0; i < 46; i++) {
    const a = rng.next() < 0.5 ? rng.range(-0.5, 0.5) : Math.PI + rng.range(-0.5, 0.5);
    let x = cx + Math.cos(a) * rng.range(R * 1.9, R * 3);
    let y = cy + Math.sin(a) * rng.range(R * 1.9, R * 3) * 0.6;
    c.strokeStyle = `rgba(190,70,70,${rng.range(0.1, 0.28)})`;
    c.lineWidth = rng.range(0.6, 1.3);
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      x += Math.cos(a + Math.PI) * 7 + rng.range(-4, 4);
      y += Math.sin(a + Math.PI) * 5 + rng.range(-4, 4);
      c.lineTo(x, y);
    }
    c.stroke();
  }
  // iris base
  const base = c.createRadialGradient(cx, cy, R * 0.25, cx, cy, R);
  base.addColorStop(0, "#b8803f");
  base.addColorStop(0.28, "#7d9bb0");
  base.addColorStop(0.7, irisHex);
  base.addColorStop(1, "#1d3550");
  c.fillStyle = base;
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fill();
  // radial fibres
  for (let i = 0; i < 380; i++) {
    const a = rng.next() * Math.PI * 2;
    const r0 = R * rng.range(0.28, 0.5);
    const r1 = R * rng.range(0.75, 0.98);
    const light = rng.next() < 0.55;
    c.strokeStyle = light ? `rgba(215,236,250,${rng.range(0.08, 0.3)})` : `rgba(18,36,52,${rng.range(0.1, 0.35)})`;
    c.lineWidth = rng.range(0.6, 1.8);
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    c.lineTo(cx + Math.cos(a + rng.range(-0.04, 0.04)) * r1, cy + Math.sin(a + rng.range(-0.04, 0.04)) * r1);
    c.stroke();
  }
  // collarette ring around the pupil
  c.strokeStyle = "rgba(210,170,110,0.45)";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(cx, cy, R * 0.42, 0, Math.PI * 2);
  c.stroke();
  // limbal ring
  const limb = c.createRadialGradient(cx, cy, R * 0.82, cx, cy, R * 1.04);
  limb.addColorStop(0, "rgba(10,20,30,0)");
  limb.addColorStop(0.7, "rgba(10,20,30,0.75)");
  limb.addColorStop(1, "rgba(10,20,30,0)");
  c.fillStyle = limb;
  c.beginPath();
  c.arc(cx, cy, R * 1.05, 0, Math.PI * 2);
  c.fill();
  // pupil
  c.fillStyle = "#050607";
  c.beginPath();
  c.arc(cx, cy, R * 0.36, 0, Math.PI * 2);
  c.fill();
  return toTexture(cv, true);
}

/** Tileable fine pile for velvet: a faint, dense speckle. */
export function fabricNormal(size = 256, strength = 1.6): CanvasTexture {
  const cv = makeCanvas(size, size);
  const c = ctxOf(cv);
  const rng = makeRng(5);
  c.fillStyle = "#808080";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.5; i++) {
    const v = rng.range(70, 190);
    c.fillStyle = `rgba(${v},${v},${v},0.5)`;
    c.fillRect(rng.next() * size, rng.next() * size, 1.4, 1.4);
  }
  // a very subtle woven direction
  c.globalAlpha = 0.07;
  for (let i = 0; i < size; i += 2) {
    c.fillStyle = i % 4 === 0 ? "#fff" : "#000";
    c.fillRect(0, i, size, 1);
  }
  return heightToNormal(cv, strength, true);
}

/** Pebbled leather grain with a few creases. Tileable. */
export function leatherNormal(size = 512, strength = 2.4): CanvasTexture {
  const cv = makeCanvas(size, size);
  const c = ctxOf(cv);
  const rng = makeRng(11);
  c.fillStyle = "#707070";
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 4200; i++) {
    const x = rng.next() * size;
    const y = rng.next() * size;
    const r = rng.range(3, 7);
    for (const [ox, oy] of [[0, 0], [size, 0], [-size, 0], [0, size], [0, -size]]) {
      const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, "rgba(220,220,220,0.55)");
      g.addColorStop(1, "rgba(220,220,220,0)");
      c.fillStyle = g;
      c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = rng.next() * size;
    const y = rng.next() * size;
    c.strokeStyle = "rgba(0,0,0,0.25)";
    c.lineWidth = rng.range(0.8, 1.6);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rng.range(-40, 40), y + rng.range(-8, 8));
    c.stroke();
  }
  return heightToNormal(cv, strength, true);
}

/** Soft cloudy noise for fur bases and wool. Tileable. */
export function furNormal(size = 256): CanvasTexture {
  const cv = makeCanvas(size, size);
  const c = ctxOf(cv);
  const img = c.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = fbm(x / 9, y / 9, 3, 3) * 255;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  return heightToNormal(cv, 2.2, true);
}
