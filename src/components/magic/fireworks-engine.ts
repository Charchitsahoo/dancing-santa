import { seeded } from "@/components/effects/winter-engine";
import { getMagicMode, onMagic } from "./magic-bus";

/**
 * Christmas fireworks that feel three-dimensional: every shell is a real sphere, ring or willow of
 * particles with x, y and depth, projected through a perspective camera that sways gently. Nearer
 * bursts look bigger and farther ones smaller, and the sky parallax shifts as the camera moves.
 *
 * Cost control: a fixed pool of particles (never grows), pre-rendered glow sprites, trails made by
 * fading the canvas instead of storing history, and the loop stops itself when the sky is empty.
 */

export const FOCAL = 900;

/** Perspective projection with a small yaw of the camera around the screen centre. */
export function project(
  x: number, y: number, z: number, cx: number, cy: number, cosY: number, sinY: number,
  out: { sx: number; sy: number; s: number },
) {
  const dx = x - cx;
  const rx = dx * cosY + z * sinY;
  const rz = -dx * sinY + z * cosY;
  const s = FOCAL / Math.max(80, FOCAL + rz);
  out.sx = cx + rx * s;
  out.sy = cy + (y - cy) * s;
  out.s = s;
  return out;
}

/** Gold, red, green, white and purple, each as a [core, glow] pair. */
export const PALETTE: Record<string, [string, string]> = {
  gold: ["#fff1b8", "#ffc13d"],
  red: ["#ffd0d4", "#ff3b4f"],
  green: ["#d4ffe4", "#2fe07a"],
  white: ["#ffffff", "#bcd8ff"],
  purple: ["#f0dcff", "#a56bff"],
};
export const COLOR_NAMES = Object.keys(PALETTE);

/** Two-colour combinations that look good together. */
const COMBOS: [string, string][] = [
  ["gold", "white"], ["red", "gold"], ["green", "white"], ["purple", "gold"],
  ["red", "white"], ["green", "gold"], ["purple", "white"], ["gold", "red"],
];

type Kind = 0 | 1 | 2 | 3; // 0 spark, 1 willow, 2 trail, 3 flash
type Shape = "peony" | "ring" | "willow";

interface Rocket {
  x: number; y: number; z: number; vy: number; targetY: number;
  shape: Shape; combo: number; big: boolean; alive: boolean; trailAt: number;
}

export function startFireworks(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => {};

  const rand = seeded(777);
  const mobile = () => window.innerWidth < 640;
  /** Sprites are drawn smaller on phones, where the same burst would fill the whole screen. */
  const szK = mobile() ? 0.68 : 1;
  const CAP = mobile() ? 640 : 1500;

  // struct-of-arrays pool
  const px = new Float32Array(CAP), py = new Float32Array(CAP), pz = new Float32Array(CAP);
  const vx = new Float32Array(CAP), vy = new Float32Array(CAP), vz = new Float32Array(CAP);
  const life = new Float32Array(CAP), maxLife = new Float32Array(CAP), size = new Float32Array(CAP);
  const drag = new Float32Array(CAP), grav = new Float32Array(CAP);
  const col = new Uint8Array(CAP), kind = new Uint8Array(CAP), alive = new Uint8Array(CAP);
  let cursor = 0;
  let liveCount = 0;

  // one soft glow sprite per colour
  const sprites: HTMLCanvasElement[] = COLOR_NAMES.map((n) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 48;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, PALETTE[n][0]);
    g.addColorStop(0.22, PALETTE[n][0]);
    g.addColorStop(0.5, PALETTE[n][1]);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 48, 48);
    return cv;
  });
  const idx = (name: string) => COLOR_NAMES.indexOf(name);

  const rockets: Rocket[] = Array.from({ length: 10 }, () => ({
    x: 0, y: 0, z: 0, vy: 0, targetY: 0, shape: "peony", combo: 0, big: false, alive: false, trailAt: 0,
  }));

  let w = 0, h = 0, dpr = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let idleFrames = 0;
  let groundY = -1;
  let refH = 0;
  let groundDirty = true;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let ambientTimer: ReturnType<typeof setTimeout> | null = null;
  let lastPeakShell = 0;

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, mobile() ? 1 : 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    groundDirty = true;
  };

  /** Finds the snowy ridge in the hero, so bursts can be reflected on it. */
  const findGround = () => {
    groundDirty = false;
    const el = document.querySelector("[data-fw-ground]");
    if (!el) {
      groundY = -1;
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h) {
      groundY = -1;
      return;
    }
    groundY = r.top + r.height * 0.28;
    refH = Math.min(70, r.bottom - groundY);
  };

  const alloc = (): number => {
    for (let n = 0; n < CAP; n++) {
      const i = (cursor + n) % CAP;
      if (!alive[i]) {
        cursor = (i + 1) % CAP;
        alive[i] = 1;
        liveCount++;
        return i;
      }
    }
    return -1;
  };

  const unit = (out: number[]) => {
    // a uniformly random direction on a sphere
    const u = rand() * 2 - 1;
    const t = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    out[0] = r * Math.cos(t);
    out[1] = u;
    out[2] = r * Math.sin(t);
  };

  const put = (
    x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number,
    l: number, sz: number, color: number, k: Kind, dr: number, g: number,
  ) => {
    const i = alloc();
    if (i < 0) return;
    px[i] = x; py[i] = y; pz[i] = z;
    vx[i] = dx * speed; vy[i] = dy * speed; vz[i] = dz * speed;
    life[i] = maxLife[i] = l;
    size[i] = sz;
    col[i] = color;
    kind[i] = k;
    drag[i] = dr;
    grav[i] = g;
  };

  const explode = (r: Rocket) => {
    const scale = (mobile() ? 0.6 : 1) * (r.big ? 1.35 : 1);
    const [a, b] = COMBOS[r.combo % COMBOS.length];
    const ca = idx(a), cb = idx(b);
    const v = [0, 0, 0];
    put(r.x, r.y, r.z, 0, 0, 0, 0, 0.26, (r.big ? 300 : 190) * szK, idx("white"), 3, 0, 0); // flash of light
    if (r.shape === "peony") {
      const n = Math.round(130 * scale);
      for (let i = 0; i < n; i++) {
        unit(v);
        put(r.x, r.y, r.z, v[0], v[1], v[2], (150 + rand() * 130) * (r.big ? 1.25 : 1),
          1.3 + rand() * 0.7, (15 + rand() * 7) * szK, rand() < 0.68 ? ca : cb, 0, 1.5, 95);
      }
    } else if (r.shape === "ring") {
      // a ring in a random 3D plane: build two perpendicular axes from a random normal
      unit(v);
      const nx = v[0], ny = v[1], nz = v[2];
      let ux = -nz;
      const uy = 0;
      let uz = nx;
      const ul = Math.hypot(ux, uz) || 1;
      ux /= ul; uz /= ul;
      const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
      const n = Math.round(84 * scale);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const c = Math.cos(t), s = Math.sin(t);
        put(r.x, r.y, r.z, ux * c + wx * s, uy * c + wy * s, uz * c + wz * s,
          (250 + rand() * 25) * (r.big ? 1.2 : 1), 1.4 + rand() * 0.3, (16 + rand() * 4) * szK, i % 2 ? ca : cb, 0, 1.7, 80);
      }
      // a small core burst inside the ring
      for (let i = 0; i < Math.round(30 * scale); i++) {
        unit(v);
        put(r.x, r.y, r.z, v[0], v[1], v[2], 60 + rand() * 60, 1 + rand() * 0.5, 12 * szK, ca, 0, 2, 60);
      }
    } else {
      // willow: slow, heavy, golden streamers that hang in the air
      const n = Math.round(105 * scale);
      const gold = idx("gold");
      for (let i = 0; i < n; i++) {
        unit(v);
        put(r.x, r.y, r.z, v[0], v[1], v[2], 90 + rand() * 120, 2.4 + rand() * 0.9, (13 + rand() * 5) * szK,
          rand() < 0.82 ? gold : cb, 1, 2.3, 160);
      }
    }
  };

  const launch = (big = false, xFrac?: number) => {
    const rk = rockets.find((r) => !r.alive);
    if (!rk) return;
    const surprise = getMagicMode() === "surprise";
    rk.alive = true;
    rk.x = w * (xFrac ?? 0.08 + rand() * 0.84);
    rk.y = h + 12;
    rk.z = -320 + rand() * 560;
    rk.targetY = h * (surprise ? 0.1 + rand() * 0.38 : 0.12 + rand() * 0.32);
    rk.vy = (rk.y - rk.targetY) / 0.95;
    const roll = rand();
    rk.shape = roll < 0.5 ? "peony" : roll < 0.78 ? "ring" : "willow";
    rk.combo = Math.floor(rand() * COMBOS.length);
    rk.big = big;
    rk.trailAt = 0;
    start();
  };

  const volley = (count: number, big: boolean) => {
    const slots = Array.from({ length: Math.max(1, count) }, (_, i) => (i + 0.5) / Math.max(1, count));
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    slots.slice(0, mobile() ? Math.ceil(count * 0.6) : count).forEach((f, i) =>
      later(() => launch(big, 0.1 + f * 0.8), i * (140 + rand() * 180)),
    );
  };

  const scheduleAmbient = () => {
    const surprise = getMagicMode() === "surprise";
    const wait = surprise ? 500 + rand() * 900 : 2600 + rand() * 3400;
    ambientTimer = setTimeout(() => {
      // only while the top of the page is in view and the tab is visible
      if (!document.hidden && window.scrollY < window.innerHeight * 1.1) launch(false);
      scheduleAmbient();
    }, wait);
  };

  const offMagic = onMagic((e) => {
    if (e.type === "fireworks") volley(Math.min(10, e.count), !!e.big);
    else if (e.type === "beat" && e.peak) {
      const now = performance.now();
      if (now - lastPeakShell > 1100) {
        lastPeakShell = now;
        launch(false);
      }
    }
  });

  const out = { sx: 0, sy: 0, s: 1 };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;
    if (groundDirty || (Math.round(clock * 60) % 20 === 0)) findGround();

    // the camera sways, so bursts slowly rotate around you
    const yaw = Math.sin(clock * 0.21) * 0.11;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cx = w / 2, cy = h * 0.45;

    // fade what is already there: this is what leaves the trails
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * 5.5)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";

    let active = 0;

    for (const r of rockets) {
      if (!r.alive) continue;
      active++;
      const dy = r.vy * dt;
      r.y -= dy;
      r.vy *= 1 - dt * 0.35;
      // a spark every ~7px travelled, so the trail is continuous at any frame rate
      r.trailAt += dy;
      while (r.trailAt > 7) {
        r.trailAt -= 7;
        put(r.x + (rand() - 0.5) * 3, r.y + r.trailAt, r.z, rand() - 0.5, 0.6, 0, 24, 0.5, 7 * szK, idx("gold"), 2, 2, 20);
      }
      project(r.x, r.y, r.z, cx, cy, cosY, sinY, out);
      const sz = 20 * Math.min(out.s, 1.2) * szK;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(sprites[idx("white")], out.sx - sz / 2, out.sy - sz / 2, sz, sz);
      if (r.y <= r.targetY) {
        r.alive = false;
        explode(r);
      }
    }

    const reflect = groundY > 0 && !mobile();
    for (let i = 0; i < CAP; i++) {
      if (!alive[i]) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        alive[i] = 0;
        liveCount--;
        continue;
      }
      const d = Math.exp(-drag[i] * dt);
      vx[i] *= d; vy[i] *= d; vz[i] *= d;
      vy[i] += grav[i] * dt;
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      const k = life[i] / maxLife[i];
      let a = k < 0.5 ? k * 2 : 1;
      a = Math.pow(a, 0.8);
      if (kind[i] === 1) a *= 0.72 + 0.28 * Math.sin(clock * 38 + i);
      if (kind[i] === 3) a = k * 0.55;
      project(px[i], py[i], pz[i], cx, cy, cosY, sinY, out);
      const s = size[i] * Math.min(out.s, 1.2) * (kind[i] === 3 ? 1 : 0.55 + 0.45 * k);
      ctx.globalAlpha = a * 0.88;
      ctx.drawImage(sprites[col[i]], out.sx - s / 2, out.sy - s / 2, s, s);
    }

    // soft reflections in the snow: mirror whatever is above the ridge, faintly
    if (reflect && liveCount > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundY, w, refH);
      ctx.clip();
      for (let i = 0; i < CAP; i += 2) {
        if (!alive[i] || kind[i] === 3 || kind[i] === 2) continue;
        project(px[i], py[i], pz[i], cx, cy, cosY, sinY, out);
        if (out.sy >= groundY) continue;
        const ry = 2 * groundY - out.sy;
        if (ry > groundY + refH) continue;
        const k = life[i] / maxLife[i];
        const s = size[i] * out.s * 0.9;
        ctx.globalAlpha = Math.min(1, k * 1.4) * 0.2 * (1 - (ry - groundY) / refH);
        ctx.drawImage(sprites[col[i]], out.sx - s / 2, ry - s / 2, s, s * 0.55);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // nothing left: let the last trails fade out, then stop the loop until the next launch
    if (liveCount === 0 && active === 0) {
      if (++idleFrames > 45) {
        ctx.globalCompositeOperation = "source-over";
        ctx.clearRect(0, 0, w, h);
        stopLoop();
      }
    } else idleFrames = 0;
  };

  function start() {
    if (running || document.hidden) return;
    running = true;
    last = 0;
    idleFrames = 0;
    raf = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
  }
  const onVis = () => {
    if (document.hidden) stopLoop();
    else if (liveCount > 0 || rockets.some((r) => r.alive)) start();
  };
  const onResize = () => resize();
  const onScroll = () => (groundDirty = true);

  resize();
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  // the first shell appears a moment after load
  later(() => {
    if (window.scrollY < window.innerHeight) launch(false, 0.7);
  }, 2600);
  scheduleAmbient();

  return () => {
    stopLoop();
    offMagic();
    if (ambientTimer) clearTimeout(ambientTimer);
    timers.forEach(clearTimeout);
    timers.clear();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVis);
  };
}
