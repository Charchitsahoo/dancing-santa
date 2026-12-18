import { getDance } from "@/config/dances";
import type { DanceId } from "@/types/dance";
import { mixPoses, NEUTRAL_POSE, type Pose } from "./pose";

/**
 * Choreography. Each dance is a pure function of the beat: a base groove that repeats, plus
 * "moves" that fade in for a few beats (like the big finish) and fade back out. Every
 * dance is built so that its pose at the end of the clip equals its pose at the start,
 * which makes the preview loop seamlessly.
 */

const PI = Math.PI;
const TAU = Math.PI * 2;

/** 0 on every beat, 1 half-way between beats. Bodies are lowest on the beat. */
const bounce = (b: number) => Math.abs(Math.sin(PI * b));
const sin = Math.sin;

/** 0 outside [start, end], 1 inside, with `ramp` beats of smooth fade at each edge. */
function window(b: number, start: number, end: number, ramp = 0.5): number {
  const up = Math.min(1, Math.max(0, (b - start) / ramp));
  const down = Math.min(1, Math.max(0, (end - b) / ramp));
  const s = Math.min(up, down);
  return s * s * (3 - 2 * s);
}

const pose = (p: Partial<Pose>): Pose => ({ ...NEUTRAL_POSE, armL: 0, armR: 0, ...p });

interface Move {
  start: number;
  end: number;
  pose: (b: number) => Pose;
}

interface Choreography {
  base: (b: number) => Pose;
  moves: readonly Move[];
}

const CHOREOGRAPHY: Record<DanceId, Choreography> = {
  // Finger points that swap sides every two beats, then a double arm pump.
  disco: {
    base: (b) => {
      const u = sin((PI * b) / 2);
      return pose({
        y: -5 * bounce(b),
        sway: 5 * u,
        headTilt: -7 * u,
        armL: 80 + 70 * u,
        armR: -80 + 70 * u,
        legL: 7 * sin(PI * b),
        legR: -7 * sin(PI * b),
      });
    },
    moves: [
      {
        start: 12,
        end: 16,
        pose: (b) =>
          pose({
            y: -8 * bounce(b),
            sway: 3 * sin(PI * b),
            armL: 140 + 22 * sin(TAU * b),
            armR: -140 - 22 * sin(TAU * b),
            legL: 8 * sin(PI * b),
            legR: -8 * sin(PI * b),
          }),
      },
    ],
  },

  // Head nods and bent-arm swings, finishing with a big jump and both arms up.
  "hip-hop": {
    base: (b) =>
      pose({
        y: -9 * bounce(b),
        sway: 4 * sin((PI * b) / 2),
        headTilt: 9 * sin(PI * b),
        armL: 45 + 30 * sin(PI * b),
        armR: -45 + 30 * sin(PI * b),
        legL: 5 * sin((PI * b) / 2),
        legR: -5 * sin((PI * b) / 2),
      }),
    moves: [
      {
        start: 9,
        end: 12,
        pose: (b) =>
          pose({
            y: -16 * bounce(b),
            sway: 0,
            headTilt: 0,
            armL: 150 + 10 * sin(TAU * b),
            armR: -150 - 10 * sin(TAU * b),
            legL: 6 * sin(PI * b),
            legR: -6 * sin(PI * b),
          }),
      },
    ],
  },

  // Hands up and circling, quick shoulder shimmies, and a point to each side.
  bollywood: {
    base: (b) =>
      pose({
        y: -4 * bounce(b),
        sway: 5 * sin(TAU * 2 * b),
        headTilt: 12 * sin((PI * b) / 2),
        armL: 125 + 28 * sin(PI * b),
        armR: -125 - 28 * sin(PI * b + PI / 2),
        legL: 5 * sin((PI * b) / 2),
        legR: -5 * sin((PI * b) / 2),
      }),
    moves: [
      {
        start: 4,
        end: 8,
        pose: (b) =>
          pose({
            y: -5 * bounce(b),
            sway: 6 * sin(TAU * 2 * b),
            headTilt: 14,
            armL: 150 + 8 * sin(TAU * b),
            armR: -25 + 10 * sin(PI * b),
            legL: 6 * sin(PI * b),
            legR: -6 * sin(PI * b),
          }),
      },
      {
        start: 12,
        end: 16,
        pose: (b) =>
          pose({
            y: -5 * bounce(b),
            sway: 6 * sin(TAU * 2 * b),
            headTilt: -14,
            armL: 25 + 10 * sin(PI * b),
            armR: -150 - 8 * sin(TAU * b),
            legL: 6 * sin(PI * b),
            legR: -6 * sin(PI * b),
          }),
      },
    ],
  },

  // Slides side to side with alternating legs, a hand raised to the head, then up on tiptoes.
  moonwalk: {
    base: (b) =>
      pose({
        x: -12 * Math.cos((TAU * b) / 16),
        y: -2 * bounce(b),
        sway: -3 + 2 * sin((PI * b) / 2),
        headTilt: 3 * sin((PI * b) / 2),
        armL: 20 + 15 * sin(PI * b),
        armR: -20 - 15 * sin(PI * b),
        legL: 14 * sin(PI * b),
        legR: -14 * sin(PI * b),
      }),
    moves: [
      {
        start: 12,
        end: 14.5,
        pose: (b) =>
          pose({
            x: -12 * Math.cos((TAU * b) / 16),
            y: -2,
            sway: -2,
            headTilt: 8,
            armL: 15,
            armR: -160 + 4 * sin(TAU * 2 * b),
            legL: 3 * sin(PI * b),
            legR: -3 * sin(PI * b),
          }),
      },
      {
        start: 14.5,
        end: 16,
        pose: (b) =>
          pose({
            x: -12 * Math.cos((TAU * b) / 16),
            y: -10,
            sway: 0,
            headTilt: 0,
            armL: 60,
            armR: -60,
            legL: 0,
            legR: 0,
          }),
      },
    ],
  },

  // Jumping claps, a belly wiggle in the middle, and a high-kick finish.
  "christmas-party": {
    base: (b) =>
      pose({
        y: -16 * bounce(b),
        sway: 3 * sin(PI * b),
        headTilt: 8 * sin(PI * b),
        armL: 145 + 20 * sin(TAU * b),
        armR: -145 - 20 * sin(TAU * b),
        legL: 10 * sin(PI * b),
        legR: -10 * sin(PI * b),
      }),
    moves: [
      {
        start: 8,
        end: 14,
        pose: (b) =>
          pose({
            y: -3 * bounce(2 * b),
            sway: 8 * sin(TAU * 2 * b),
            headTilt: 6 * sin(PI * b),
            armL: 50 + 20 * sin(TAU * b),
            armR: -50 + 20 * sin(TAU * b),
            legL: 4 * sin(PI * b),
            legR: -4 * sin(PI * b),
          }),
      },
      {
        start: 16,
        end: 20,
        pose: (b) =>
          pose({
            y: -18 * bounce(b),
            sway: 2 * sin(PI * b),
            headTilt: 0,
            armL: 160 + 10 * sin(TAU * b),
            armR: -160 - 10 * sin(TAU * b),
            legL: 20 * sin(PI * b),
            legR: -20 * sin(PI * b),
          }),
      },
    ],
  },
};

/** Total beats in a dance's clip. */
export function getDanceBeats(id: DanceId): number {
  return getDance(id).bars * 4;
}

/** Santa's pose `tSec` seconds into the dance. Loops: any time is wrapped into the clip. */
export function getPose(id: DanceId, tSec: number): Pose {
  const dance = getDance(id);
  const totalBeats = dance.bars * 4;
  const raw = (tSec * dance.bpm) / 60;
  const b = ((raw % totalBeats) + totalBeats) % totalBeats;

  const { base, moves } = CHOREOGRAPHY[id];
  let current = base(b);
  for (const move of moves) {
    const w = window(b, move.start, move.end);
    if (w > 0) current = mixPoses(current, move.pose(b), w);
  }
  return current;
}
