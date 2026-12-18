import { DANCES } from "@/config/dances";
import { emitMagic, getMagicState, setMagicState } from "./magic-bus";
import { music } from "./music-engine";

/**
 * The Santa Surprise show: a timed sequence that cycles Santa through his dances, launches
 * fireworks and confetti, floods the page with snow and golden light, and ends on
 * "MERRY CHRISTMAS!". It stays on that screen until the person chooses to go back.
 *
 * Everything the show starts is tracked here, so exitSurprise() can stop it all cleanly.
 */

let timers: ReturnType<typeof setTimeout>[] = [];
let loop: ReturnType<typeof setInterval> | null = null;
let startedMusic = false;

/** The middle of Santa on screen, so bursts come out of him. */
export function santaCenter(): { x: number; y: number } {
  const el = document.querySelector("[data-santa-hit]");
  if (el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * 0.42 };
  }
  return { x: window.innerWidth * 0.7, y: window.innerHeight * 0.4 };
}

const at = (ms: number, fn: () => void) => {
  timers.push(setTimeout(fn, ms));
};

export function isSurpriseActive(): boolean {
  return getMagicState().mode === "surprise";
}

/** Must be called from a click or key press: it starts the music, which needs a user gesture. */
export function startSurprise(): void {
  if (isSurpriseActive()) return;

  // Sound first and synchronously: browsers only allow it inside the click's call stack.
  if (!music.getState().playing) {
    startedMusic = true;
    void music.start();
  }

  setMagicState({ mode: "surprise", phase: "show" });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // bring Santa into view: the top on wide screens, his own spot on a phone where he sits lower
  const hit = document.querySelector("[data-santa-hit]");
  if (window.innerWidth < 768 && hit) hit.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });

  const burstAtSanta = (power: number) => {
    const c = santaCenter();
    emitMagic({ type: "explode", x: c.x, y: c.y, power });
  };
  const dance = (i: number) => emitMagic({ type: "dance", id: DANCES[i % DANCES.length].id });

  // 0 s: the lights go up
  emitMagic({ type: "flash", strength: 1 });
  emitMagic({ type: "snow-boost", level: 2.4, ms: 9800 });
  dance(0);
  at(250, () => {
    burstAtSanta(2);
    emitMagic({ type: "confetti", count: 110 });
    emitMagic({ type: "fireworks", count: 3 });
  });

  // 2 s to 9 s: a different dance every ~2 seconds, each with its own fireworks
  const beats: [number, number, number][] = [
    [2000, 1, 2],
    [4000, 2, 3],
    [6000, 3, 3],
    [8000, 4, 4],
  ];
  for (const [ms, i, n] of beats) {
    at(ms, () => {
      dance(i);
      burstAtSanta(1);
      emitMagic({ type: "fireworks", count: n });
      if (i % 2 === 0) emitMagic({ type: "confetti", count: 70 });
    });
  }

  // 10 s: the finale
  at(10000, () => {
    emitMagic({ type: "flash", strength: 1 });
    emitMagic({ type: "snow-boost", level: 2.8, ms: 7000 });
    emitMagic({ type: "fireworks", count: 9, big: true });
    emitMagic({ type: "confetti", count: 220 });
    burstAtSanta(2.6);
    dance(4);
    setMagicState({ phase: "merry" });
  });
  at(11800, () => emitMagic({ type: "fireworks", count: 5, big: true }));

  // afterwards the celebration keeps going gently until the person leaves
  at(14000, () => {
    loop = setInterval(() => {
      if (document.hidden) return;
      emitMagic({ type: "fireworks", count: 2 + Math.floor(Math.random() * 2) });
      if (Math.random() < 0.45) emitMagic({ type: "confetti", count: 50 });
    }, 4200);
  });
}

/** Back to the normal page: stops every timer, resets Santa and the snow, and ends any music the show started. */
export function exitSurprise(): void {
  timers.forEach(clearTimeout);
  timers = [];
  if (loop) clearInterval(loop);
  loop = null;
  if (!isSurpriseActive()) return;
  setMagicState({ mode: "normal", phase: "idle" });
  emitMagic({ type: "dance", id: "disco" });
  emitMagic({ type: "snow-boost", level: 1, ms: 0 });
  emitMagic({ type: "flash", strength: 0.4 });
  if (startedMusic) music.stop();
  startedMusic = false;
}
