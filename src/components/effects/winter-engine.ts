/**
 * The winter scene: layered snowfall with wind gusts, a swirl around the cursor, a glitter trail,
 * click bursts and the odd shooting star. Plain canvas 2D, no dependencies.
 *
 * Cost control: every flake is a pre-rendered sprite blitted with drawImage, the loop pauses when
 * the tab is hidden, and the flake count drops by itself if frames get slow.
 * Everything runs in the browser and nothing here touches user photos.
 */

import { onMagic } from "@/components/magic/magic-bus";

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const wrap = (v: number, lo: number, hi: number) => {
  const span = hi - lo;
  return ((((v - lo) % span) + span) % span) + lo;
};

/** Small seeded generator so the first frame is the same on every load. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gentle ambient wind in px/s: a few slow sine waves that never quite repeat. */
export function windAt(t: number): number {
  return Math.sin(t * 0.23) * 16 + Math.sin(t * 0.071 + 2) * 24 + Math.sin(t * 0.53 + 1) * 6;
}

/** How many flakes a viewport gets. Phones get fewer. */
export function flakeCountFor(width: number, height: number): number {
  const base = clamp((width * height) / 8500, 70, 260);
  return Math.round(width < 640 ? base * 0.55 : base);
}

interface Flake {
  x: number;
  y: number;
  /** 0 = far away, 1 = right in front of the camera. */
  z: number;
  size: number;
  vy: number;
  phase: number;
  sway: number;
  spin: number;
  angle: number;
  alpha: number;
  crystal: boolean;
  /** Velocity from the cursor and click shockwaves; it fades out on its own. */
  ox: number;
  oy: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  /** 0 gold star, 1 white star, 2 snowflake, 3 glow dot */
  kind: number;
  gravity: number;
  alive: boolean;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  speed: number;
  /** Seconds to wait before the ring appears, so two rings can chase each other. */
  delay: number;
  life: number;
  alive: boolean;
}

interface Confetto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  phase: number;
  color: string;
  alive: boolean;
}

const CONFETTI_COLORS = ["#ffd166", "#ff4d5e", "#3ddc84", "#ffffff", "#b57bff", "#5ec8ff", "#ff9ecb"];

function sprite(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d");
  if (c) draw(c, size);
  return cv;
}

const softDot = () =>
  sprite(64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.85)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });

const crystal = () =>
  sprite(96, (c, s) => {
    c.translate(s / 2, s / 2);
    c.strokeStyle = "rgba(255,255,255,0.95)";
    c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * Math.PI) / 3);
      c.lineWidth = 3.4;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -s * 0.42);
      c.stroke();
      c.lineWidth = 2.4;
      for (const k of [0.55, 0.3]) {
        c.beginPath();
        c.moveTo(0, -s * 0.42 * k);
        c.lineTo(s * 0.11, -s * 0.42 * k - s * 0.1);
        c.moveTo(0, -s * 0.42 * k);
        c.lineTo(-s * 0.11, -s * 0.42 * k - s * 0.1);
        c.stroke();
      }
      c.restore();
    }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.18);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(-s / 2, -s / 2, s, s);
  });

const star4 = (color: string) =>
  sprite(64, (c, s) => {
    const m = s / 2;
    const g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.globalAlpha = 0.5;
    c.beginPath();
    c.arc(m, m, m * 0.5, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(m, 1);
    c.quadraticCurveTo(m, m, s - 1, m);
    c.quadraticCurveTo(m, m, m, s - 1);
    c.quadraticCurveTo(m, m, 1, m);
    c.quadraticCurveTo(m, m, m, 1);
    c.fill();
  });

export interface WinterOptions {
  /** Draw one still frame and stop. For people who asked for less motion. */
  still: boolean;
}

/** Starts the scene on a canvas. Returns a function that stops it and removes its listeners. */
export function startWinter(canvas: HTMLCanvasElement, opts: WinterOptions): () => void {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => {};

  const dot = softDot();
  const flakeSprite = crystal();
  const goldStar = star4("rgba(255,214,120,1)");
  const whiteStar = star4("rgba(255,255,255,1)");
  const rand = seeded(20241225);

  let w = 0;
  let h = 0;
  let dpr = 1;
  const flakes: Flake[] = [];
  // fixed pools: effects can never pile up, however fast someone clicks
  const small = window.innerWidth < 640;
  const sparks: Spark[] = Array.from({ length: small ? 240 : 460 }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 8, kind: 0, gravity: 0, alive: false,
  }));
  const rings: Ring[] = Array.from({ length: 6 }, () => ({
    x: 0, y: 0, r: 0, max: 1, speed: 0, delay: 0, life: 0, alive: false,
  }));
  const confetti: Confetto[] = Array.from({ length: small ? 110 : 240 }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, w: 8, h: 5, phase: 0, color: "#fff", alive: false,
  }));

  // input state
  let px = -9999;
  let py = -9999;
  let lastMove = -99;
  let lastTrail = { x: 0, y: 0 };
  let scrollY = window.scrollY;
  let scrollWind = 0;
  let scrollSpeed = 0;
  let lastScrollT = performance.now();

  // wind gusts, quality, shooting star
  let gust = 0;
  let gustTarget = 0;
  let nextGust = 5;
  let quality = 1;
  let slowFrames = 0;
  // Surprise mode and the music push these: `boost` is a steady snow multiplier, `pulse` a short
  // beat-driven extra that fades, `kick` speeds the fall for a moment.
  let boost = 1;
  let boostTarget = 1;
  let pulse = 0;
  let kick = 0;
  let lastPeakBurst = 0;
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  let needSort = false;
  const shoot = { on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, next: 4 };

  const makeFlake = (spread: boolean): Flake => {
    const z = Math.pow(rand(), 1.6);
    const big = z > 0.78 && rand() < 0.4;
    return {
      x: rand() * w,
      y: spread ? rand() * h : -20 - rand() * 60,
      z,
      size: big ? 18 + z * 16 : 3 + z * 11 * (0.6 + rand() * 0.8),
      vy: 14 + z * 62 * (0.7 + rand() * 0.6),
      phase: rand() * Math.PI * 2,
      sway: 6 + rand() * 16,
      spin: (rand() - 0.5) * 1.6,
      angle: rand() * Math.PI * 2,
      alpha: 0.35 + z * 0.55,
      crystal: big,
      ox: 0,
      oy: 0,
    };
  };

  const resize = () => {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, w < 640 ? 1.5 : 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = Math.round(flakeCountFor(w, h) * quality);
    if (flakes.length > want) flakes.length = want;
    while (flakes.length < want) flakes.push(makeFlake(true));
    // far flakes first, so near ones are painted on top
    flakes.sort((a, b) => a.z - b.z);
  };

  const spawn = (x: number, y: number, vx: number, vy: number, o: Partial<Spark> = {}) => {
    const sp = sparks.find((p) => !p.alive);
    if (!sp) return;
    sp.alive = true;
    sp.x = x;
    sp.y = y;
    sp.vx = vx;
    sp.vy = vy;
    sp.max = sp.life = o.max ?? 0.8;
    sp.size = o.size ?? 10;
    sp.kind = o.kind ?? (Math.random() < 0.55 ? 0 : 1);
    sp.gravity = o.gravity ?? 40;
  };

  const addRing = (x: number, y: number, max: number, delay: number) => {
    const r = rings.find((q) => !q.alive);
    if (!r) return;
    Object.assign(r, { x, y, r: 0, max, speed: max / 0.85, delay, life: 0.85 + delay, alive: true });
  };

  const shockFlakes = (x: number, y: number, radius: number, force: number) => {
    for (const f of flakes) {
      const dx = f.x - x;
      const dy = f.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const k = (1 - d / radius) * force;
        f.ox += (dx / d) * k;
        f.oy += (dy / d) * k;
      }
    }
  };

  /** The big one: golden and white stars, snowflakes and glow dots, plus two expanding shockwaves. */
  let lastExplode = 0;
  const explode = (x: number, y: number, power = 1) => {
    const now = performance.now();
    if (now - lastExplode < 90) return;
    lastExplode = now;
    const n = Math.round((small ? 70 : 140) * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (80 + Math.pow(Math.random(), 0.6) * 560) * Math.min(1.5, power);
      const roll = Math.random();
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 80, {
        max: 0.9 + Math.random() * 1.3,
        size: (roll < 0.22 ? 20 : 8) + Math.random() * 16,
        gravity: 140 + Math.random() * 200,
        kind: roll < 0.4 ? 0 : roll < 0.62 ? 1 : roll < 0.8 ? 2 : 3,
      });
    }
    const reach = Math.min(Math.max(w, h) * 0.7, 520 * Math.min(1.6, power));
    addRing(x, y, reach, 0);
    addRing(x, y, reach * 0.72, 0.13);
    shockFlakes(x, y, 460 * Math.min(1.5, power), 760 * Math.min(1.5, power));
  };

  const spawnConfetti = (count: number) => {
    let made = 0;
    for (const c of confetti) {
      if (made >= count) break;
      if (c.alive) continue;
      // two cannons at the bottom corners fire up and inwards, the rest drifts down from above
      const cannon = made % 5;
      if (cannon < 4) {
        const left = cannon % 2 === 0;
        c.x = left ? -6 : w + 6;
        c.y = h * (0.78 + Math.random() * 0.2);
        c.vx = (left ? 1 : -1) * (180 + Math.random() * 520);
        c.vy = -(620 + Math.random() * 620);
      } else {
        c.x = Math.random() * w;
        c.y = -20 - Math.random() * 120;
        c.vx = (Math.random() - 0.5) * 120;
        c.vy = 60 + Math.random() * 120;
      }
      c.rot = Math.random() * Math.PI * 2;
      c.vr = (Math.random() - 0.5) * 12;
      c.w = 6 + Math.random() * 8;
      c.h = 3 + Math.random() * 5;
      c.phase = Math.random() * 6.28;
      c.color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      c.alive = true;
      made++;
    }
  };

  const burst = (x: number, y: number) => {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 90 + Math.random() * 260;
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, {
        max: 0.9 + Math.random() * 0.8,
        size: 7 + Math.random() * 12,
        gravity: 320,
        kind: Math.random() < 0.7 ? (Math.random() < 0.55 ? 0 : 1) : 3,
      });
    }
    for (const f of flakes) {
      const dx = f.x - x;
      const dy = f.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 300) {
        const k = (1 - d / 300) * 520;
        f.ox += (dx / d) * k;
        f.oy += (dy / d) * k;
      }
    }
  };

  const onMove = (e: PointerEvent) => {
    px = e.clientX;
    py = e.clientY;
    lastMove = performance.now() / 1000;
    if (e.pointerType === "touch") return;
    const d = Math.hypot(px - lastTrail.x, py - lastTrail.y);
    if (d > 14) {
      lastTrail = { x: px, y: py };
      spawn(px + (Math.random() - 0.5) * 8, py + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 50, 20 + Math.random() * 50, {
        max: 0.6 + Math.random() * 0.6,
        size: 5 + Math.random() * 9,
        gravity: 90,
      });
    }
  };
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    burst(e.clientX, e.clientY);
  };
  const onScroll = () => {
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastScrollT) / 1000);
    const dy = window.scrollY - scrollY;
    scrollY = window.scrollY;
    lastScrollT = now;
    // a fast scroll whips the snow sideways and speeds up its fall
    scrollSpeed = clamp(Math.abs(dy / dt), 0, 3000);
    scrollWind = clamp(dy / dt, -1500, 1500) * 0.12;
  };

  const drawFlake = (f: Flake) => {
    const s = f.size;
    ctx.globalAlpha = f.alpha;
    if (f.crystal) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      ctx.drawImage(flakeSprite, -s / 2, -s / 2, s, s);
      ctx.restore();
    } else {
      ctx.drawImage(dot, f.x - s / 2, f.y - s / 2, s, s);
    }
  };

  const drawSparks = () => {
    const sprites = [goldStar, whiteStar, flakeSprite, dot];
    for (const p of sparks) {
      if (!p.alive) continue;
      const k = p.life / p.max;
      const s = p.size * (0.4 + k * 0.8);
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.drawImage(sprites[p.kind] ?? dot, p.x - s / 2, p.y - s / 2, s, s);
    }
  };

  /** Expanding golden shockwaves: a soft glow, a bright leading edge and a thin white core. */
  const drawRings = () => {
    ctx.globalCompositeOperation = "lighter";
    for (const q of rings) {
      if (!q.alive || q.delay > 0) continue;
      const k = Math.max(0, q.life / 0.85); // 1 at the start, 0 at the end
      const a = k * k;
      const r = Math.max(2, q.r);
      const g = ctx.createRadialGradient(q.x, q.y, r * 0.78, q.x, q.y, r * 1.04);
      g.addColorStop(0, "rgba(255,200,90,0)");
      g.addColorStop(0.7, `rgba(255,214,120,${0.5 * a})`);
      g.addColorStop(1, "rgba(255,214,120,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r * 1.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,248,225,${0.9 * a})`;
      ctx.lineWidth = 1 + 4 * k;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const drawConfetti = () => {
    for (const c of confetti) {
      if (!c.alive) continue;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      // squashing one side with the sine of the spin makes each piece look like it is tumbling
      ctx.scale(1, Math.cos(c.phase * 2));
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.95;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  const drawShootingStar = () => {
    if (!shoot.on) return;
    const k = clamp(shoot.life / 0.9, 0, 1);
    const tail = 150;
    const mag = Math.hypot(shoot.vx, shoot.vy);
    const tx = shoot.x - (shoot.vx / mag) * tail;
    const ty = shoot.y - (shoot.vy / mag) * tail;
    const g = ctx.createLinearGradient(shoot.x, shoot.y, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * k})`);
    g.addColorStop(0.3, `rgba(190,225,255,${0.45 * k})`);
    g.addColorStop(1, "rgba(190,225,255,0)");
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(shoot.x, shoot.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.globalAlpha = k;
    ctx.drawImage(whiteStar, shoot.x - 9, shoot.y - 9, 18, 18);
  };

  const renderStill = () => {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) drawFlake(f);
    ctx.globalAlpha = 1;
  };

  let raf = 0;
  let last = 0;
  let clock = 0;
  let frames = 0;
  let acc = 0;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    clock += dt;

    // adapt: if the average frame takes too long, thin the snow out (never adds it back)
    acc += dt;
    frames++;
    if (frames === 90) {
      const avg = acc / frames;
      slowFrames = avg > 0.026 ? slowFrames + 1 : 0;
      if (slowFrames >= 2 && quality > 0.4) {
        quality = Math.max(0.4, quality - 0.25);
        flakes.length = Math.round(flakeCountFor(w, h) * quality);
      }
      frames = 0;
      acc = 0;
    }

    // gusts: every so often the wind ramps up, blows for a few seconds, then dies down
    if (clock > nextGust) {
      gustTarget = (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 90);
      nextGust = clock + 7 + Math.random() * 8;
      const id = setTimeout(() => {
        timeouts.delete(id);
        gustTarget = 0;
      }, 2400 + Math.random() * 1800);
      timeouts.add(id);
    }
    gust += (gustTarget - gust) * Math.min(1, dt * 1.4);
    scrollWind *= Math.exp(-dt * 3);
    scrollSpeed *= Math.exp(-dt * 2.5);
    boost += (boostTarget - boost) * Math.min(1, dt * 1.6);
    pulse *= Math.exp(-dt * 3.2);
    kick *= Math.exp(-dt * 4);
    const wind = windAt(clock) + gust + scrollWind + (boost - 1) * 22 * Math.sin(clock * 1.7);
    const fall = 1 + clamp(scrollSpeed / 1400, 0, 1.4) + (boost - 1) * 0.3 + kick * 0.9;
    const alphaK = 1 + pulse * 0.3;
    // how many flakes we want right now; more snow is added at the top and trimmed off the bottom
    const cap = quality < 0.7 ? 1.5 : 2.6;
    const want = Math.min(520, Math.round(flakeCountFor(w, h) * quality * Math.min(cap, boost + pulse)));
    for (let n = 0; n < 5 && flakes.length < want; n++) {
      flakes.push({ ...makeFlake(false), y: -20 - Math.random() * 80 });
      needSort = true;
    }
    if (needSort && frames % 30 === 0) {
      flakes.sort((a, b) => a.z - b.z);
      needSort = false;
    }
    const pointerLive = clock - lastMove < 2.5 && lastMove > 0;
    const damp = Math.exp(-dt * 2.2);

    ctx.clearRect(0, 0, w, h);

    for (const f of flakes) {
      f.phase += dt * (0.6 + f.z);
      if (pointerLive) {
        const dx = f.x - px;
        const dy = f.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < 22500) {
          const d = Math.sqrt(d2) || 1;
          const k = (1 - d / 150) ** 2;
          // push away from the cursor and curl around it
          f.ox += ((dx / d) * 900 - (dy / d) * 650) * k * dt;
          f.oy += ((dy / d) * 900 + (dx / d) * 650) * k * dt;
        }
      }
      f.ox *= damp;
      f.oy *= damp;
      f.x += (wind * (0.35 + f.z * 0.9) + Math.sin(f.phase) * f.sway + f.ox) * dt;
      f.y += (f.vy * fall + f.oy) * dt;
      f.angle += f.spin * dt;
      if (f.y > h + 30) {
        if (flakes.length > want + 8) {
          // too many for now: drop this one instead of recycling it
          flakes.splice(flakes.indexOf(f), 1);
          continue;
        }
        f.y = -30;
        f.x = Math.random() * w;
        f.ox = f.oy = 0;
      }
      if (f.x < -40) f.x = w + 30;
      else if (f.x > w + 40) f.x = -30;
      if (alphaK > 1.01) {
        const keep = f.alpha;
        f.alpha = Math.min(1, keep * alphaK);
        drawFlake(f);
        f.alpha = keep;
      } else drawFlake(f);
    }

    // shockwaves, particles and confetti from the magic effects
    for (const q of rings) {
      if (!q.alive) continue;
      if (q.delay > 0) {
        q.delay -= dt;
        continue;
      }
      q.life -= dt;
      q.r += q.speed * dt * Math.max(0.15, q.life / 0.85);
      if (q.life <= 0) q.alive = false;
    }
    for (const c of confetti) {
      if (!c.alive) continue;
      c.phase += dt * 7;
      c.vy += 380 * dt;
      c.vx += Math.sin(c.phase) * 90 * dt;
      c.vx *= Math.exp(-dt * 0.9);
      c.vy *= Math.exp(-dt * 0.7);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      if (c.y > h + 30 || c.x < -60 || c.x > w + 60) c.alive = false;
    }
    drawRings();
    drawConfetti();

    // sparkles
    for (const p of sparks) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-dt * 1.2);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    drawSparks();

    // a shooting star every so often, only while the top of the page is on screen
    if (!shoot.on && clock > shoot.next && window.scrollY < h) {
      shoot.on = true;
      shoot.life = 0.9;
      shoot.x = w * (0.25 + Math.random() * 0.6);
      shoot.y = h * (0.04 + Math.random() * 0.2);
      shoot.vx = -(380 + Math.random() * 260);
      shoot.vy = 150 + Math.random() * 130;
      shoot.next = clock + 9 + Math.random() * 9;
    }
    if (shoot.on) {
      shoot.life -= dt;
      shoot.x += shoot.vx * dt;
      shoot.y += shoot.vy * dt;
      if (shoot.life <= 0) shoot.on = false;
    }
    drawShootingStar();
    ctx.globalAlpha = 1;
  };

  const start = () => {
    if (!raf && !document.hidden) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const onResize = () => {
    resize();
    if (opts.still) renderStill();
  };

  resize();
  window.addEventListener("resize", onResize);

  if (opts.still) {
    renderStill();
    return () => window.removeEventListener("resize", onResize);
  }

  const offMagic = onMagic((e) => {
    if (e.type === "explode") explode(e.x, e.y, e.power ?? 1);
    else if (e.type === "confetti") spawnConfetti(e.count);
    else if (e.type === "snow-boost") {
      boostTarget = clamp(e.level, 1, 3);
      const id = setTimeout(() => {
        timeouts.delete(id);
        boostTarget = 1;
      }, e.ms);
      timeouts.add(id);
    } else if (e.type === "beat") {
      pulse = Math.max(pulse, e.strength * 0.7);
      kick = Math.max(kick, e.strength);
      gust += (Math.random() < 0.5 ? -1 : 1) * e.strength * 40;
      const now = performance.now();
      if (e.peak && now - lastPeakBurst > 1300) {
        // on a peak, a small burst of stars somewhere in the upper half
        lastPeakBurst = now;
        explode(w * (0.15 + Math.random() * 0.7), h * (0.15 + Math.random() * 0.35), 0.55);
      }
    }
  });

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  start();

  return () => {
    stop();
    offMagic();
    timeouts.forEach(clearTimeout);
    timeouts.clear();
    for (const p of sparks) p.alive = false;
    for (const c of confetti) c.alive = false;
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
