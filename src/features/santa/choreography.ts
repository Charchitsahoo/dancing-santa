import { mirrorPose, NEUTRAL_POSE, POSE_KEYS, type Pose } from "./pose";

/**
 * The timing side of dancing. A routine is a list of key poses at beat numbers; this file works out
 * everything between them: winding up before a move, arriving on the beat, overshooting a little and
 * settling, stepping (not sliding) from foot to foot, and jumping along a proper arc.
 */

/**
 * How a pose is arrived at.
 * - hit: wind up, land on the beat, settle. The default.
 * - flow: keep moving through it, for waves, glides and circles.
 * - snap: wait, then get there fast. Popping, drops.
 * - even: constant speed, for spins and slides.
 */
export type Ease = "hit" | "flow" | "snap" | "even";

export interface Key {
  at: number;
  pose: Pose;
  ease: Ease;
  /** Height of a jump that lands on this key. */
  hop?: number;
  /** Feet slide here instead of stepping. */
  slide?: boolean;
}

export interface Routine {
  /** Beats before it repeats. */
  beats: number;
  keys: readonly Key[];
  /** Small movement that never stops (bounce, hips), added on top. Must repeat every `beats`. */
  groove: (beat: number) => Partial<Pose>;
}

type Options = { ease?: Ease; hop?: number; slide?: boolean };

export const key = (at: number, pose: Partial<Pose>, options: Options = {}): Key => ({
  at,
  pose: { ...NEUTRAL_POSE, ...pose },
  ease: options.ease ?? "hit",
  hop: options.hop,
  slide: options.slide,
});

/** The same moves mirrored, `later` beats on. */
export const flip = (keys: readonly Key[], later: number): Key[] =>
  keys.map((k) => ({ ...k, at: k.at + later, pose: mirrorPose(k.pose) }));

/** The same moves again, `later` beats on. */
export const again = (keys: readonly Key[], later: number): Key[] => keys.map((k) => ({ ...k, at: k.at + later }));

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** 0 to 1 with a small wind-up and a small overshoot. Starts and ends at rest, so moves join smoothly. */
export function hitCurve(u: number): number {
  if (u <= 0.2) return -0.05 * smooth(u / 0.2);
  if (u <= 0.78) return -0.05 + 1.1 * smooth((u - 0.2) / 0.58);
  return 1.05 - 0.05 * smooth(clamp01((u - 0.78) / 0.22));
}

/** Values that must not overshoot: they are contacts, weights or whole turns. */
const STEADY = new Set<keyof Pose>([
  "yaw", "roll", "ground", "jump", "groove", "pointL", "pointR", "openL", "openR", "overL", "overR", "plantL", "plantR",
  "plantXL", "plantXR", "footL", "footR", "liftL", "liftR", "nearL", "nearR", "heelL", "heelR", "airL", "airR",
]);

interface Span {
  from: Key;
  to: Key;
  start: number;
  length: number;
  index: number;
}

function findSpan(r: Routine, beat: number): Span {
  const { keys, beats } = r;
  let i = keys.length - 1;
  for (let k = 0; k < keys.length; k++) if (keys[k].at <= beat) i = k;
  if (beat < keys[0].at) {
    const from = keys[keys.length - 1];
    return { from, to: keys[0], start: from.at - beats, length: keys[0].at + beats - from.at, index: keys.length - 1 };
  }
  const from = keys[i];
  const last = i === keys.length - 1;
  const to = last ? keys[0] : keys[i + 1];
  return { from, to, start: from.at, length: (last ? to.at + beats : to.at) - from.at, index: i };
}

/** Speed through a key for "flow": the harmonic mean of the slopes on either side, or rest at a turning point. */
function slopeAt(r: Routine, i: number, k: keyof Pose): number {
  const n = r.keys.length;
  const me = r.keys[(i + n) % n];
  const prev = r.keys[(i - 1 + n) % n];
  const next = r.keys[(i + 1) % n];
  if ((me.ease !== "flow" && me.ease !== "even") || (next.ease !== "flow" && next.ease !== "even")) return 0;
  const before = (me.at - prev.at + r.beats) % r.beats;
  const after = (next.at - me.at + r.beats) % r.beats;
  if (before === 0 || after === 0) return 0;
  const a = (me.pose[k] - prev.pose[k]) / before;
  const b = (next.pose[k] - me.pose[k]) / after;
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
}

/** The routine at `beat` (0 <= beat < beats), without follow-through. */
export function sampleRoutine(r: Routine, beat: number): Pose {
  const { from, to, start, length, index } = findSpan(r, beat);
  const u = length > 0 ? clamp01((beat - start) / length) : 1;
  const out = { ...NEUTRAL_POSE };
  const late = to.ease === "snap" ? clamp01((u - 0.4) / 0.5) : u;

  for (const k of POSE_KEYS) {
    const a = from.pose[k];
    const b = to.pose[k];
    if (a === b) {
      out[k] = a;
    } else if (to.ease === "even") {
      out[k] = a + (b - a) * u;
    } else if (to.ease === "flow") {
      const m0 = slopeAt(r, index, k) * length;
      const m1 = slopeAt(r, index + 1, k) * length;
      const u2 = u * u;
      const u3 = u2 * u;
      out[k] = a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * (u3 - u2);
    } else {
      out[k] = a + (b - a) * (STEADY.has(k) ? smooth(clamp01(late / 0.9)) : hitCurve(late));
    }
  }

  // a foot that changes place picks itself up on the way
  if (!to.slide) {
    const step = Math.sin(Math.PI * clamp01(late / 0.9));
    const lift = (d: number) => (d > 5 ? step * Math.min(13, 3 + d * 0.25) : 0);
    out.liftL += lift(Math.abs(to.pose.footL - from.pose.footL) + Math.abs(to.pose.nearL - from.pose.nearL) * 0.5) * (1 - out.airL);
    out.liftR += lift(Math.abs(to.pose.footR - from.pose.footR) + Math.abs(to.pose.nearR - from.pose.nearR) * 0.5) * (1 - out.airR);
  }
  if (to.hop) {
    const t = clamp01((late - 0.12) / 0.86);
    out.jump += to.hop * 4 * t * (1 - t);
  }

  const g = r.groove(beat);
  for (const k of Object.keys(g) as (keyof Pose)[]) out[k] += g[k]! * out.groove;
  return out;
}

const wrap = (b: number, n: number) => ((b % n) + n) % n;

/**
 * The finished pose: the routine plus follow-through. Forearms and hands trail the shoulders by a
 * moment, and the hat, beard and belly swing with how the body has just been moving.
 */
export function danceAt(r: Routine, beat: number): Pose {
  const b = wrap(beat, r.beats);
  const now = sampleRoutine(r, b);
  const trail = sampleRoutine(r, wrap(b - 0.07, r.beats));
  const before = sampleRoutine(r, wrap(b - 0.16, r.beats));
  const earlier = sampleRoutine(r, wrap(b - 0.32, r.beats));
  for (const k of ["reachL", "reachR", "elbowL", "elbowR", "frontL", "frontR", "nod", "headTilt"] as const) now[k] = trail[k];

  const sideways = (p: Pose) => p.x * 0.5 + p.hipX * 0.3 + p.lean * 1.2 + p.headTilt + Math.sin((p.roll * Math.PI) / 180) * 30;
  const height = (p: Pose) => p.y - p.jump;
  const limit = (v: number, m: number) => m * Math.tanh(v / m);
  now.drag = limit(sideways(now) - sideways(before), 16);
  now.belly = limit((height(now) - 2 * height(before) + height(earlier)) * 0.12, 1.4);
  return now;
}
