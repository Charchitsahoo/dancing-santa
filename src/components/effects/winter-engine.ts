/**
 * The winter scene: layered snowfall with wind gusts, a swirl around the cursor, a glitter trail,
 * click bursts and the odd shooting star. Plain canvas 2D, no dependencies.
 *
 * Cost control: every flake is a pre-rendered sprite blitted with drawImage, the loop pauses when
 * the tab is hidden, and the flake count drops by itself if frames get slow.
 * Everything runs in the browser and nothing here touches user photos.
 */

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
  gold: boolean;
  gravity: number;
  star: boolean;
  alive: boolean;
}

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
  const sparks: Spark[] = Array.from({ length: 140 }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 8, gold: false, gravity: 0, star: true, alive: false,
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
    const s = sparks.find((p) => !p.alive);
    if (!s) return;
    s.alive = true;
    s.x = x;
    s.y = y;
    s.vx = vx;
    s.vy = vy;
    s.max = s.life = o.max ?? 0.8;
    s.size = o.size ?? 10;
    s.gold = o.gold ?? Math.random() < 0.55;
    s.gravity = o.gravity ?? 40;
    s.star = o.star ?? true;
  };

  const burst = (x: number, y: number) => {
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 + Math.random() * 0.2;
      const sp = 90 + Math.random() * 260;
      spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, {
        max: 0.9 + Math.random() * 0.8,
        size: 7 + Math.random() * 12,
        gravity: 320,
        star: Math.random() < 0.7,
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
    for (const p of sparks) {
      if (!p.alive) continue;
      const k = p.life / p.max;
      const s = p.size * (0.4 + k * 0.8);
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.drawImage(p.star ? (p.gold ? goldStar : whiteStar) : dot, p.x - s / 2, p.y - s / 2, s, s);
    }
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
      setTimeout(() => (gustTarget = 0), 2400 + Math.random() * 1800);
    }
    gust += (gustTarget - gust) * Math.min(1, dt * 1.4);
    scrollWind *= Math.exp(-dt * 3);
    scrollSpeed *= Math.exp(-dt * 2.5);
    const wind = windAt(clock) + gust + scrollWind;
    const fall = 1 + clamp(scrollSpeed / 1400, 0, 1.4);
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
        f.y = -30;
        f.x = Math.random() * w;
        f.ox = f.oy = 0;
      }
      if (f.x < -40) f.x = w + 30;
      else if (f.x > w + 40) f.x = -30;
      drawFlake(f);
    }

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

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  start();

  return () => {
    stop();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
