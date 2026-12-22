import type { DanceId } from "@/types/dance";
import { again, flip, key, type Key, type Routine } from "./choreography";
import type { Pose } from "./pose";

/**
 * The eight routines. Each is 24 beats: three phrases of eight counts, the way dances are counted,
 * with the biggest moment near the end. Beat 0 of every phrase falls on the first beat of a bar.
 * See pose.ts for what the numbers mean.
 */

const TAU = Math.PI * 2;
const sin = Math.sin;
/** 1 on the beat, 0 half-way between: bodies sink on the beat. */
const dip = (b: number) => 0.5 + 0.5 * Math.cos(TAU * b);

type P = Partial<Pose>;
/** One arm: raise, front, reach, elbow lift. */
const L = (armL: number, frontL = 0, reachL = 1, elbowL = 0): P => ({ armL, frontL, reachL, elbowL });
const R = (armR: number, frontR = 0, reachR = 1, elbowR = 0): P => ({ armR, frontR, reachR, elbowR });
const both = (a: number, f = 0, r = 1, e = 0): P => ({ ...L(a, f, r, e), ...R(a, f, r, e) });
const openHands: P = { openL: 1, openR: 1 };

const HIP_L = L(20, 0, 0.62, 0.15);
const HIP_R = R(20, 0, 0.62, 0.15);
const AKIMBO: P = { ...HIP_L, ...HIP_R };
const CLAP = both(72, 142, 0.84);

/* ------------------------------------------------------------------ Disco */

const discoPoint: P = {
  ...R(140, 5, 1), pointR: 1, shrugR: 7, ...HIP_L,
  hipX: -15, hipTilt: -7, lean: 9, headTurn: 34, headTilt: 7, footL: -34, footR: 40, heelR: 32, y: 3,
};
const discoCross: P = {
  ...R(48, 152, 0.96), pointR: 1, ...HIP_L,
  hipX: 13, hipTilt: 7, lean: -9, twist: -20, headTurn: -26, headTilt: -5, nod: 8, footL: -34, footR: 40, heelL: 20, y: 11,
};
const discoSide: Key[] = [
  key(0, discoPoint), key(1, discoCross), key(2, discoPoint), key(3, discoCross),
];
/** Rolling the forearms round each other while stepping side to side. */
const handRoll = (from: number, to: number, path: (b: number) => P): Key[] => {
  const out: Key[] = [];
  for (let b = from; b < to; b += 0.25) {
    const a = TAU * b;
    out.push(key(b, {
      armL: 74 + 30 * sin(a), frontL: 112, reachL: 0.62 + 0.15 * Math.cos(a), elbowL: 0.6,
      armR: 74 - 30 * sin(a), frontR: 112, reachR: 0.62 - 0.15 * Math.cos(a), elbowR: 0.6,
      ...path(b),
    }, { ease: "flow" }));
  }
  return out;
};
const discoStep = (b: number): P => {
  // two steps right, two steps left; the free foot taps
  const t = b - 8;
  const x = t <= 2 ? 15 * t : 30 - 15 * (t - 2);
  const near = Math.floor(t + 0.01) % 2;
  return { x: x - 6, lean: 6 * sin((TAU * t) / 4), hipX: 10 * sin(TAU * t / 2), hipTilt: 5 * sin(TAU * t / 2),
    footL: -28 + (t < 1 ? 0 : t < 2 ? 24 : t < 3 ? 24 : -4), footR: 28 + (t < 1 ? 26 * Math.min(1, t * 2) : t < 3 ? 26 : 8), heelL: near ? 22 : 0, headTurn: t < 2 ? 20 : -20 };
};
const DISCO: Routine = {
  beats: 24,
  groove: (b) => ({ y: 5 * dip(b), hipX: 3 * sin(Math.PI * b), nod: 5 * dip(b) }),
  keys: [
    ...discoSide, ...flip(discoSide, 4),
    ...handRoll(8, 11.5, discoStep),
    // arms out, wind up and spin
    key(12, { ...both(88, 0, 1), ...openHands, footL: -42, footR: 42, y: 6, headTilt: -6 }),
    key(13, { ...L(70, 140, 0.8), ...R(92, -20, 0.9), yaw: -38, y: 16, lean: -6, footL: -30, footR: 30 }),
    key(15, { ...both(70, 120, 0.5), yaw: 360, y: 2, footL: -14, footR: 14, heelL: 20, heelR: 20, groove: 0 }, { ease: "flow" }),
    key(15, { ...both(70, 120, 0.5), yaw: 0, y: 2, footL: -14, footR: 14, heelL: 20, heelR: 20, groove: 0 }),
    // hip bumps with a hand in the air
    key(16, { ...R(158, 0, 1), openR: 1, ...HIP_L, hipX: 17, hipTilt: 9, lean: -7, headTilt: -8, heelL: 24 }),
    key(17, { ...R(150, 0, 0.8), openR: 1, ...HIP_L, hipX: -17, hipTilt: -9, lean: 7, headTilt: 8, heelR: 24 }),
    key(17.5, { ...R(158, 0, 1), openR: 1, ...HIP_L, hipX: 17, hipTilt: 9, lean: -7, headTilt: -8, heelL: 24 }),
    key(18, { ...R(150, 0, 0.8), openR: 1, ...HIP_L, hipX: -17, hipTilt: -9, lean: 7, headTilt: 8, heelR: 24 }),
    key(19, { ...both(72, 140, 0.84), y: 9, nod: 8 }),
    // star jump, then the pose everyone knows
    key(20, { ...both(135, 0, 1), ...openHands, footL: -46, footR: 46, y: 9, headTilt: 0, nod: -6 }, { hop: 30 }),
    key(21, { ...both(72, 140, 0.84), y: 12, footL: -20, footR: 20, nod: 8 }, { hop: 14 }),
    key(22, { ...R(142, 5, 1), pointR: 1, shrugR: 8, ...HIP_L, hipX: -18, hipTilt: -9, lean: 13, headTurn: 38, headTilt: 9, footL: -38, footR: 48, heelR: 0, y: 12, groove: 0.2 }),
    key(23, { ...R(145, 5, 1), pointR: 1, shrugR: 9, ...HIP_L, hipX: -19, hipTilt: -9, lean: 14, headTurn: 38, headTilt: 10, footL: -38, footR: 48, y: 13, groove: 0.2 }),
  ],
};

/* ---------------------------------------------------------------- Hip-hop */

const LOW: P = { footL: -40, footR: 40, y: 12, knees: 0.25 };
const rock: Key[] = [
  // two-step with big arm swings, chest popping on the off-beat
  key(0, { ...LOW, x: 16, lean: 10, twist: 24, ...L(62, 118, 0.7, 0.2), ...R(48, -45, 0.75), headTilt: 8, headTurn: 16, footL: -20, footR: 48, heelL: 18 }),
  key(0.5, { ...LOW, x: 16, lean: 6, twist: 14, pitch: -10, shrugL: 9, shrugR: 9, ...L(55, 110, 0.55, 0.3), ...R(42, -30, 0.62), nod: -8, headTurn: 16, footL: -20, footR: 48, heelL: 18, y: 5 }, { ease: "snap" }),
];
const HIP_HOP: Routine = {
  beats: 24,
  groove: (b) => ({ y: 9 * dip(b), nod: 11 * dip(b), lean: 1.5 * sin(Math.PI * b) }),
  keys: [
    ...rock, ...flip(rock, 1), ...again(rock, 2), ...flip(rock, 3),
    // arm wave travelling from one hand to the other
    key(4, { ...LOW, ...both(90, 0, 1), openL: 1, openR: 1, y: 6, groove: 0.35, headTurn: -35 }),
    key(4.5, { ...LOW, ...L(112, 0, 0.93, 0.5), ...R(88, 0, 1), ...openHands, y: 6, groove: 0.35, headTurn: -35 }, { ease: "flow" }),
    key(5, { ...LOW, ...L(80, 0, 0.86, 1.1), shrugL: 13, ...R(86, 0, 1), ...openHands, lean: 5, y: 6, groove: 0.35, headTurn: -16, headTilt: 6 }, { ease: "flow" }),
    key(5.5, { ...LOW, ...L(82, 0, 1), pitch: -14, shrugL: 5, shrugR: 5, ...R(86, 0, 0.96), ...openHands, y: 2, groove: 0.35, nod: -8 }, { ease: "flow" }),
    key(6, { ...LOW, ...L(86, 0, 1), shrugR: 13, ...R(80, 0, 0.86, 1.1), ...openHands, lean: -5, y: 6, groove: 0.35, headTurn: 16, headTilt: -6 }, { ease: "flow" }),
    key(6.5, { ...LOW, ...L(88, 0, 1), ...R(112, 0, 0.93, 0.5), ...openHands, y: 6, groove: 0.35, headTurn: 35 }, { ease: "flow" }),
    key(7, { ...LOW, ...L(88, 0, 1), ...R(84, 0, 1), ...openHands, y: 10, groove: 0.6, headTurn: 35 }, { ease: "flow" }),
    // running man
    ...[8, 9, 10, 11].flatMap((b, i) => {
      const up: P = { ...LOW, y: 4, footL: -22, footR: 22, airR: 1, legR: 58, kickR: 74, stretchR: 0.74, ...L(66, 82, 0.66), ...R(40, -60, 0.66), twist: 14, lean: -4, headTilt: -5 };
      const down: P = { ...LOW, y: 14, footL: -24, footR: 26, nearR: 22, nearL: -16, heelL: 34, ...L(40, 30, 0.66), ...R(42, 40, 0.66), headTilt: 0 };
      const k = [key(b, up), key(b + 0.5, down, { slide: true })];
      return i % 2 ? flip(k, 0) : k;
    }),
    // shoulder lean, brush it off
    key(12, { ...LOW, roll: 11, x: 20, lean: 6, shrugR: -8, shrugL: 9, ...both(34, 40, 0.72), headTilt: -9, footL: -46, footR: 40 }),
    key(12.5, { ...LOW, roll: 13, x: 24, lean: 8, shrugR: -12, shrugL: 6, ...both(38, 40, 0.7), headTilt: -5, footL: -46, footR: 40, y: 17 }, { ease: "snap" }),
    key(13, { ...LOW, roll: -11, x: -20, lean: -6, shrugL: -8, shrugR: 9, ...both(34, 40, 0.72), headTilt: 9, footL: -40, footR: 46 }),
    key(13.5, { ...LOW, roll: -13, x: -24, lean: -8, shrugL: -12, shrugR: 6, ...both(38, 40, 0.7), headTilt: 5, footL: -40, footR: 46, y: 17 }, { ease: "snap" }),
    key(14, { ...LOW, ...L(83, 140, 0.92), openL: 1, ...R(26, 0, 0.8), headTurn: 28, headTilt: 9, shrugR: 5, y: 8 }),
    key(14.5, { ...LOW, ...L(92, 118, 0.98), openL: 1, ...R(26, 0, 0.8), headTurn: 28, headTilt: 6, y: 8 }, { ease: "snap" }),
    key(15, { ...LOW, ...L(83, 140, 0.92), openL: 1, ...R(26, 0, 0.8), headTurn: 28, headTilt: 9, shrugR: 5, y: 8 }),
    key(15.6, { ...LOW, ...L(88, 80, 0.98), openL: 1, ...R(26, 0, 0.8), headTurn: -8, y: 8 }),
    // kick, cross, unwind
    key(16, { ...LOW, y: 6, airR: 1, legR: 52, kickR: 30, stretchR: 0.98, ...L(80, 60, 0.8), ...R(70, -20, 0.85), lean: -9, footL: -18 }),
    key(17, { ...LOW, y: 14, footL: -14, footR: -26, nearR: 20, nearL: -10, ...both(60, 125, 0.6), twist: -18, headTurn: -20 }),
    key(18, { ...LOW, y: 6, airL: 1, legL: 52, kickL: 30, stretchL: 0.98, ...R(80, 60, 0.8), ...L(70, -20, 0.85), lean: 9, footR: 18 }),
    key(19, { ...LOW, y: 18, footL: 22, footR: -14, nearL: 18, nearR: -10, ...both(60, 125, 0.6), yaw: 0 }),
    key(20.5, { ...LOW, y: 10, footL: -24, footR: 24, ...both(70, 100, 0.6), yaw: -360, groove: 0 }, { ease: "flow" }),
    key(20.5, { ...LOW, y: 10, footL: -24, footR: 24, ...both(70, 100, 0.6), yaw: 0, groove: 0 }),
    // arms folded, chin up
    key(21, { ...LOW, footL: -52, footR: 52, y: 16, ...L(66, 146, 0.72, 0.45), ...R(60, 146, 0.72, 0.45), pitch: -10, nod: -8, headTilt: 10, roll: -5, x: -8, groove: 0.4 }, { hop: 26 }),
    key(23, { ...LOW, footL: -52, footR: 52, y: 14, ...L(66, 146, 0.72, 0.5), ...R(60, 146, 0.72, 0.5), pitch: -12, nod: -6, headTilt: 12, roll: -6, x: -9, groove: 0.9 }),
  ],
};

/* -------------------------------------------------------------- Bollywood */

/** One hand screwing in a light bulb, the other patting, hips swinging every beat. */
const bulb = (b: number, s: number): Key => key(b, {
  ...R(152 + 6 * s, 25 + 25 * s, 0.86 + 0.1 * s, 0.2), openR: 1, ...L(52 - 8 * s, 30, 0.8 - 0.1 * s), openL: 1,
  hipX: 16 * s, hipTilt: 9 * s, lean: -6 * s, headTilt: 12 * s, headTurn: 20, shrugR: 5, heelL: s > 0 ? 22 : 0, heelR: s < 0 ? 22 : 0, y: 4,
});
const bulbs = [bulb(0, 1), bulb(1, -1), bulb(2, 1), bulb(3, -1)];
const shimmy = (from: number, to: number, path: (t: number) => P): Key[] => {
  const out: Key[] = [];
  for (let b = from, i = 0; b < to; b += 0.25, i++) {
    const s = i % 2 ? 1 : -1;
    out.push(key(b, { ...both(86, 10, 0.97), ...openHands, shrugL: 9 * s, shrugR: -9 * s, twist: 9 * s, ...path((b - from) / (to - from)) }, { ease: "flow" }));
  }
  return out;
};
const bhangra: Key[] = [
  key(0, { ...both(142, 15, 0.86), ...openHands, airR: 1, legR: 50, kickR: 60, stretchR: 0.72, shrugL: 10, shrugR: 10, lean: -6, headTilt: -9, footL: -16, y: 2 }, { hop: 15 }),
  key(0.5, { ...both(150, 15, 1), ...openHands, footL: -18, footR: 24, y: 13, headTilt: 0 }),
];
const BOLLYWOOD: Routine = {
  beats: 24,
  groove: (b) => ({ y: 4 * dip(b), hipX: 2.5 * sin(TAU * b), shrugL: 3 * dip(2 * b), shrugR: 3 * dip(2 * b) }),
  keys: [
    ...bulbs, ...flip(bulbs, 4),
    ...shimmy(8, 11.5, (t) => ({ y: 26 * sin(Math.PI * t), pitch: 14 * sin(Math.PI * t), x: 16 * sin(TAU * t), headTilt: 12 * sin(TAU * t), footL: -36, footR: 36, knees: 0.2 })),
    // thumka: hands framing the face, hips hitting twice as fast
    key(12, { ...both(128, 55, 0.66, 0.6), ...openHands, hipX: 19, hipTilt: 11, lean: -8, headTilt: -13, heelL: 26, groove: 0.5 }),
    key(12.5, { ...both(128, 55, 0.66, 0.6), ...openHands, hipX: 6, hipTilt: 3, lean: -3, headTilt: -13, heelL: 26, groove: 0.5 }),
    key(13, { ...both(128, 55, 0.66, 0.6), ...openHands, hipX: 19, hipTilt: 11, lean: -8, headTilt: -13, heelL: 26, groove: 0.5 }),
    key(13.5, { ...both(128, 55, 0.66, 0.6), ...openHands, hipX: -19, hipTilt: -11, lean: 8, headTilt: 13, heelR: 26, groove: 0.5 }),
    // twirl with the arms overhead
    key(14, { ...both(110, 60, 0.7, 0.4), ...openHands, yaw: -25, y: 12, headTilt: 0 }),
    key(16, { ...both(168, 30, 0.98), ...openHands, yaw: 360, y: 0, heelL: 26, heelR: 26, footL: -13, footR: 13, groove: 0 }, { ease: "flow" }),
    key(16, { ...both(168, 30, 0.98), ...openHands, yaw: 0, y: 0, heelL: 26, heelR: 26, footL: -13, footR: 13, groove: 0 }),
    // bhangra hops
    ...again(bhangra, 17), ...flip(bhangra, 18), ...again(bhangra, 19), ...flip(bhangra, 20),
    // hands together, then arms thrown wide: the film-star pose
    key(21.25, { ...both(74, 128, 0.78), y: 8, nod: 10, headTilt: 0, footL: -20, footR: 20 }),
    key(22, { ...both(104, 5, 1), ...openHands, footL: -40, footR: 34, x: -6, lean: -7, pitch: -12, nod: -8, headTilt: -14, hipX: 9, y: 5, groove: 0.2 }),
    key(23, { ...both(108, 5, 1), ...openHands, footL: -40, footR: 34, x: -7, lean: -8, pitch: -14, nod: -9, headTilt: -16, hipX: 10, y: 6, groove: 0.2 }),
  ],
};

/* --------------------------------------------------------------- Moonwalk */

/** Backwards glide: one foot flat and sliding back, the other up on its toes and staying put. */
const glide = (from: number, steps: number, x0: number): Key[] => {
  const d = 15;
  const out: Key[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = x0 - 2 * d * i;
    const even = i % 2 === 0;
    // on even steps the left foot is in front and about to slide back, flat
    const feet: P = { footL: x + (even ? d : -d), footR: x + (even ? -d : d), nearL: 17, nearR: -17 };
    const body: P = {
      x, yaw: 66, y: 7, pitch: 7, groove: 0.5, headTurn: -16, nod: 2,
      ...L(26, even ? -50 : 78, 0.86), ...R(26, even ? 78 : -50, 0.86), lean: 3,
    };
    const heels = (left: boolean): P => (left ? { heelL: 0, heelR: 40 } : { heelL: 40, heelR: 0 });
    out.push(key(from + i, { ...body, ...feet, ...heels(!even) }, { ease: i === 0 ? "hit" : "even", slide: i > 0 }));
    // the heels swap over quickly, right after the beat
    if (i < steps) out.push(key(from + i + 0.2, { ...body, ...feet, ...heels(even) }, { ease: "even", slide: true }));
  }
  return out;
};
const HAT_TIP: P = { ...R(168, 95, 0.98, 0.3), openR: 0.4, overR: 1, shrugR: 8, nod: 11 };
const MOONWALK: Routine = {
  beats: 24,
  groove: (b) => ({ y: 2.5 * dip(b), nod: 3 * dip(b) }),
  keys: [
    key(0, { x: 58, yaw: 24, ...HAT_TIP, ...HIP_L, footL: 40, footR: 80, heelL: 40, y: 4, headTilt: 7, lean: 3 }),
    key(1, { x: 58, yaw: 30, ...HAT_TIP, ...HIP_L, footL: 40, footR: 80, heelL: 40, y: 6, headTilt: 10, lean: 4, nod: 14 }),
    // backwards one way, turn, backwards the other way
    ...glide(2, 4, 60),
    ...flip(glide(7, 4, 60), 0),
    // face front: knee pops with a finger snap
    key(12, { x: 40, footL: 16, footR: 64, heelR: 34, knees: -0.3, ...R(70, 60, 0.75), pointR: 1, ...L(20, -20, 0.9), hipX: -9, headTilt: -8, y: 5 }),
    key(12.5, { x: 40, footL: 16, footR: 64, heelL: 34, knees: -0.3, ...R(52, 40, 0.85), pointR: 1, ...L(20, -20, 0.9), hipX: 9, headTilt: 6, y: 5 }, { ease: "snap" }),
    // sharp kick, then a double spin back to the middle
    key(13.2, { x: 34, footL: 20, airR: 1, legR: 66, kickR: 20, stretchR: 1, ...R(60, 0, 0.95), ...L(78, 120, 0.6), lean: -11, y: 2, headTurn: 25 }),
    key(14, { x: 26, footL: 10, footR: 42, ...both(58, 120, 0.6), yaw: 40, y: 12 }),
    key(15.7, { x: 0, footL: -9, footR: 9, heelL: 34, heelR: 34, ...both(48, 128, 0.55), yaw: -720, y: 0, groove: 0 }, { ease: "flow", slide: true }),
    key(15.7, { x: 0, footL: -9, footR: 9, heelL: 34, heelR: 34, ...both(48, 128, 0.55), yaw: 0, y: 0, groove: 0 }),
    // up on his toes, holding it
    key(16.2, { x: 0, footL: -11, footR: 11, heelL: 52, heelR: 52, knees: 0.5, y: 4, ...both(58, -10, 0.92), openL: 1, openR: 1, pitch: -6, nod: 12, groove: 0 }),
    key(17, { x: 0, footL: -11, footR: 11, heelL: 55, heelR: 55, knees: 0.5, y: 3, ...both(64, -10, 0.95), openL: 1, openR: 1, pitch: -8, nod: 12, groove: 0 }),
    // the impossible lean
    key(17.8, { x: -58, footL: -82, footR: -46, y: 2, ...both(20, 0, 0.95), groove: 0 }),
    key(19.2, { x: -6, roll: 25, footL: -82, footR: -46, y: 2, ...both(18, 0, 0.98), headTilt: -9, groove: 0 }, { ease: "flow" }),
    key(19.8, { x: -4, roll: 26, footL: -82, footR: -46, y: 2, ...both(18, 0, 0.98), headTilt: -10, groove: 0 }, { ease: "flow" }),
    key(20.8, { x: -40, footL: -72, footR: -16, y: 4, ...both(30, 0, 0.95), groove: 0.4 }),
    // shoulders, then slide across to start again
    key(21.2, { x: -36, footL: -68, footR: -8, shrugL: 13, shrugR: -5, ...both(24, 20, 0.9), headTilt: 8 }, { ease: "snap" }),
    key(21.6, { x: -36, footL: -68, footR: -8, shrugL: -5, shrugR: 13, ...both(24, 20, 0.9), headTilt: -8 }, { ease: "snap" }),
    key(22.2, { x: -8, footL: -44, footR: 26, ...L(86, 0, 1), openL: 1, ...R(30, 60, 0.7), lean: -6, y: 9 }),
    key(23.2, { x: 56, footL: 30, footR: 80, heelL: 30, ...L(92, 0, 1), openL: 1, ...R(120, 90, 0.7), lean: 5, y: 6 }, { slide: true }),
  ],
};

/* ------------------------------------------------------------- Breakdance */

const toprock: Key[] = [
  // step across in front with the arms crossing, then open out
  key(0, { x: -10, footL: -26, footR: -14, nearR: 24, nearL: -10, ...L(64, 140, 0.68, 0.3), ...R(70, 140, 0.68, 0.3), twist: -20, y: 10, headTilt: -7, lean: -6 }, { hop: 9 }),
  key(1, { x: 2, footL: -32, footR: 40, heelL: 18, ...both(84, 5, 0.98), ...openHands, twist: 12, y: 5, headTilt: 7, lean: 5, pitch: -6 }, { hop: 9 }),
];
/** Sitting back on one hand with the legs kicking out: `kick` picks which leg is long. */
const floorwork = (kick: 0 | 1): P => ({
  roll: -50, ground: 1, x: 52, plantL: 1, plantXL: -46, ...R(kick ? 118 : 80, 10, 0.95), openR: 1, openL: 1,
  airL: 1, airR: 1, headTilt: 24, groove: 0, knees: 0.2,
  legL: kick ? -34 : -62, kickL: 25, stretchL: kick ? 0.6 : 1, legR: kick ? 96 : 58, kickR: 25, stretchR: kick ? 1 : 0.6,
});
const squat: P = { y: 44, footL: -36, footR: 36, knees: 0.6, pitch: 22, nod: 6, plantL: 0.9, plantR: 0.9, plantXL: -48, plantXR: 48, groove: 0, openL: 1, openR: 1 };
const HEADSTAND: P = { roll: 180, ground: 1, airL: 1, airR: 1, groove: 0, ...both(100, 10, 0.98), openL: 1, openR: 1 };
const BREAKDANCE: Routine = {
  beats: 24,
  groove: (b) => ({ y: 5 * dip(b), nod: 6 * dip(b), lean: 1.5 * sin(Math.PI * b) }),
  keys: [
    ...toprock, ...flip(toprock, 2), ...again(toprock, 4),
    key(6, { ...both(120, 0, 0.9), ...openHands, footL: -36, footR: 36, y: 8, nod: -5 }, { hop: 24 }),
    key(7, squat),
    // legs firing out on both sides
    key(8, floorwork(1)), key(9, floorwork(0)), key(10, floorwork(1)), key(10.5, floorwork(0)), key(11, floorwork(1)),
    key(12, squat),
    ...flip([key(0, floorwork(1)), key(1, floorwork(0)), key(1.5, floorwork(1)), key(2, floorwork(0))], 13),
    // over onto his head, tucked in
    key(15.5, { roll: 66, ground: 1, x: -104, airL: 1, airR: 1, groove: 0, ...L(120, 20, 0.85), ...R(150, 40, 0.6, 0.6), openL: 1, openR: 1, legL: 70, legR: 40, kickL: 50, kickR: 70, stretchL: 0.7, stretchR: 0.55, headTilt: -14 }, { ease: "flow" }),
    key(16.1, { roll: 112, ground: 1, x: -112, airL: 1, airR: 1, groove: 0, ...L(110, 30, 0.8), ...R(150, 40, 0.6, 0.6), openL: 1, openR: 1, legL: 40, legR: 40, kickL: 70, kickR: 70, stretchL: 0.55, stretchR: 0.55 }, { ease: "flow" }),
    key(16.7, { ...HEADSTAND, legL: 30, legR: 30, kickL: 60, kickR: 60, stretchL: 0.55, stretchR: 0.55 }),
    key(17.1, { ...HEADSTAND, legL: 62, legR: 62, stretchL: 1, stretchR: 1 }),
    // headspin: legs wide, then folded so he spins faster, then wide again
    key(18, { ...HEADSTAND, yaw: 140, legL: 66, legR: 66 }, { ease: "flow" }),
    key(19, { ...HEADSTAND, ...both(80, 60, 0.6), yaw: 400, legL: 30, legR: 30, kickL: 70, kickR: 70, stretchL: 0.55, stretchR: 0.55 }, { ease: "flow" }),
    key(20, { ...HEADSTAND, yaw: 650, legL: 62, legR: 62 }, { ease: "flow" }),
    key(20.5, { ...HEADSTAND, yaw: 720, legL: 58, legR: 20, kickR: 80, stretchR: 0.6 }, { ease: "flow" }),
    key(20.5, { ...HEADSTAND, yaw: 0, legL: 58, legR: 20, kickR: 80, stretchR: 0.6 }),
    // freeze
    key(21, { ...HEADSTAND, roll: 168, legL: 74, legR: 6, kickR: 70, stretchL: 1, stretchR: 0.58, ...L(80, 40, 0.6), ...R(112, 0, 1) }, { ease: "snap" }),
    key(21.4, { ...HEADSTAND, roll: 166, legL: 76, legR: 6, kickR: 70, stretchL: 1, stretchR: 0.58, ...L(80, 40, 0.6), ...R(114, 0, 1) }),
    // roll out to standing
    key(22.3, { roll: 262, ground: 1, x: 112, airL: 1, airR: 1, groove: 0, ...L(140, 60, 0.5), ...R(80, 40, 0.7), openL: 1, openR: 1, legL: 40, legR: 40, kickL: 70, kickR: 70, stretchL: 0.55, stretchR: 0.55 }, { ease: "flow" }),
    key(22.9, { ...squat, roll: 360, plantL: 0.4, plantR: 0.4 }),
    key(22.9, { ...squat, plantL: 0.4, plantR: 0.4 }),
    key(23.4, { footL: -44, footR: 44, y: 10, ...L(66, 146, 0.72, 0.45), ...R(60, 146, 0.72, 0.45), pitch: -10, nod: -6, headTilt: 9, lean: 4, groove: 0.4 }, { hop: 12 }),
  ],
};

/* ------------------------------------------------------------ Funny Santa */

const wings = (s: number): P => ({ ...both(62 + 26 * s, 10, 0.5, 1), y: 8 - 4 * s, footL: -30, footR: 30, headTilt: 6 * s });
const wiggle = (s: number): P => ({ ...both(34, -30, 0.7), openL: 1, openR: 1, hipX: 20 * s, hipTilt: 12 * s, lean: -7 * s, pitch: 12, y: 16, footL: -32, footR: 32, knees: 0.3, headTilt: 9 * s });
const beaks = (s: number): P => ({ ...both(96, 78, 0.62, 0.5), openL: s, openR: s, y: 4, headTilt: s ? 9 : -9, nod: s ? -4 : 6 });
/** Arms swinging together one way, hips the other. */
const floss = (b: number, s: number, front: number): Key => key(b, {
  ...L(s < 0 ? 40 : 44, s < 0 ? 0 : front, 1), ...R(s > 0 ? 40 : 44, s > 0 ? 0 : front, 1),
  hipX: -18 * s, hipTilt: -9 * s, lean: 5 * s, headTilt: -5 * s, footL: -30, footR: 30, y: 6, groove: 0.4,
});
const sneak = (b: number, x: number, up: "L" | "R"): Key => key(b, {
  x, yaw: 62, ...L(74, 84, 0.62, 0.3), ...R(80, 60, 0.6, 0.3), openL: 0.6, openR: 0.6, pitch: 12, nod: 5, headTurn: b % 2 ? -50 : 0, y: 4,
  footL: x + (up === "L" ? 22 : -8), footR: x + (up === "R" ? 22 : -8), nearL: 14, nearR: -14, heelL: up === "L" ? 0 : 34, heelR: up === "R" ? 0 : 34,
  ...(up === "L" ? { airL: 1, legL: 74, kickL: 88, stretchL: 0.7 } : { airR: 1, legR: 74, kickR: 88, stretchR: 0.7 }), groove: 0.5,
}, { ease: "flow" });
const FUNNY: Routine = {
  beats: 24,
  groove: (b) => ({ y: 5 * dip(b), headTilt: 3 * sin(Math.PI * b) }),
  keys: [
    // the chicken: beak, wings, tail, clap
    key(0, beaks(1)), key(0.5, beaks(0)), key(1, beaks(1)), key(1.5, beaks(0)),
    key(2, wings(1)), key(2.5, wings(-0.6)), key(3, wings(1)), key(3.5, wings(-0.6)),
    key(4, wiggle(1)), key(4.5, wiggle(-1)), key(5, wiggle(1)), key(5.4, wiggle(-1)),
    key(6, { ...both(66, 120, 0.8), y: 6 }), key(6.4, { ...both(80, 110, 0.9), ...openHands, y: 2 }), key(6.8, { ...CLAP, y: 6 }), key(7.2, { ...both(80, 110, 0.9), ...openHands, y: 2 }),
    // holding the belly, ho ho ho
    key(8, { ...both(40, 128, 0.72, 0.5), openL: 1, openR: 1, pitch: -14, nod: -12, y: 2, footL: -36, footR: 36 }),
    key(8.5, { ...both(40, 128, 0.72, 0.5), openL: 1, openR: 1, pitch: 8, nod: 6, y: 13, footL: -36, footR: 36, shrugL: 7, shrugR: 7 }),
    key(9, { ...both(40, 128, 0.72, 0.5), openL: 1, openR: 1, pitch: -14, nod: -12, y: 2, footL: -36, footR: 36 }),
    key(9.5, { ...both(40, 128, 0.72, 0.5), openL: 1, openR: 1, pitch: 8, nod: 6, y: 13, footL: -36, footR: 36, shrugL: 7, shrugR: 7 }),
    // belly circles
    key(10, { ...both(118, -10, 0.55, 0.4), hipX: 18, hipTilt: 8, y: 6, footL: -36, footR: 36, groove: 0 }, { ease: "flow" }),
    key(10.5, { ...both(118, -10, 0.55, 0.4), hipX: 0, y: 17, pitch: 8, footL: -36, footR: 36, groove: 0 }, { ease: "flow" }),
    key(11, { ...both(118, -10, 0.55, 0.4), hipX: -18, hipTilt: -8, y: 6, footL: -36, footR: 36, groove: 0 }, { ease: "flow" }),
    key(11.5, { ...both(74, -10, 0.6, 0.3), hipX: 0, y: -2, pitch: -8, footL: -36, footR: 36, groove: 0 }, { ease: "flow" }),
    // arms one way, hips the other, twice as fast
    ...[12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5].map((b, i) => floss(b, i % 2 ? 1 : -1, i % 4 < 2 ? 140 : -140)),
    // tiptoeing off with the presents
    sneak(16.5, -40, "R"), sneak(17.5, -20, "L"), sneak(18.5, 0, "R"), sneak(19.5, 20, "L"),
    // ...and slipping on the ice
    key(20.4, { x: 26, roll: -32, y: 6, yaw: 20, footL: 18, airL: 1, airR: 1, legL: 30, legR: 82, kickL: 60, kickR: 20, ...both(150, 0, 0.95), ...openHands, headTilt: 16, groove: 0 }, { hop: 16 }),
    key(21, { x: 20, roll: 16, y: 10, footL: -2, footR: 44, ...L(60, 0, 1), ...R(140, 0, 1), ...openHands, headTilt: -14, groove: 0 }),
    key(21.6, { x: 14, roll: -12, y: 12, footL: -8, footR: 44, ...L(140, 0, 1), ...R(60, 0, 1), ...openHands, headTilt: 12, groove: 0 }),
    key(22.1, { x: 8, roll: 6, y: 10, footL: -18, footR: 38, ...L(80, 0, 1), ...R(110, 0, 1), ...openHands, headTilt: -5, groove: 0 }),
    // "I meant to do that"
    key(22.7, { ...both(64, 55, 0.66), ...openHands, shrugL: 14, shrugR: 14, headTilt: 17, nod: -4, y: 2, hipX: 7, groove: 0.3 }),
    key(23.4, { ...both(66, 55, 0.66), ...openHands, shrugL: 15, shrugR: 15, headTilt: -15, nod: -4, y: 3, hipX: -7, groove: 0.3 }),
  ],
};

/* -------------------------------------------------------------- EDM party */

const pump = (b: number, s: 1 | -1): Key[] => {
  const k = [
    key(b, { ...R(162, 15, 1), ...L(58, 80, 0.6), footL: -34, footR: 34, y: 14, nod: 9, twist: -12, lean: -5, headTilt: -4 }, { hop: 27 }),
    key(b + 0.3, { ...R(128, 40, 0.62, 0.3), ...L(50, 70, 0.6), footL: -34, footR: 34, y: 17, nod: 4, headTilt: 0 }, { ease: "flow" }),
  ];
  return s < 0 ? flip(k, 0) : k;
};
const shuffle: Key[] = [
  // T-step: the standing foot pivots along while the other knee pops up
  key(0, { x: 10, footL: 4, airR: 1, legR: 62, kickR: 40, stretchR: 0.72, lean: -8, y: 3, ...L(96, 30, 0.7, 0.2), ...R(60, 60, 0.62), headTilt: -7, twist: 12 }, { slide: true }),
  key(0.5, { x: 16, footL: 0, footR: 52, heelL: 16, lean: 7, y: 12, ...L(52, 50, 0.7), ...R(92, 20, 0.75, 0.2), headTilt: 6, twist: -12 }, { slide: true }),
];
const jack = (b: number, wide: boolean, big = 24): Key => key(b, wide
  ? { ...both(150, 0, 1), ...openHands, footL: -50, footR: 50, y: 12, nod: -7 }
  : { ...both(58, 100, 0.6), footL: -20, footR: 20, y: 15, nod: 8 }, { hop: big });
const rise = (b: number, t: number): Key => {
  // the build-up: down low, shaking, hands climbing
  const s = Math.round((b - 16) * 4) % 2 ? 1 : -1;
  return key(b, { ...both(34 + 100 * t, 60 - 30 * t, 0.7 + 0.2 * t), openL: 1, openR: 1, y: 40 - 24 * t, pitch: 20 - 26 * t, nod: 12 - 20 * t, footL: -42, footR: 42, knees: 0.4, hipX: 7 * s, twist: 8 * s, headTilt: 5 * s, groove: 0 }, { ease: "flow" });
};
const EDM: Routine = {
  beats: 24,
  groove: (b) => ({ y: 3 * dip(b), nod: 4 * dip(b) }),
  keys: [
    ...pump(0, 1), ...pump(1, 1), ...pump(2, -1), ...pump(3, -1), ...pump(4, 1), ...pump(5, -1), ...pump(6, 1),
    key(7, { ...CLAP, y: 16, footL: -24, footR: 24, nod: 6 }, { hop: 20 }),
    ...again(shuffle, 8), ...flip(shuffle, 9), ...again(shuffle, 10), ...flip(shuffle, 11),
    // hands wave overhead while the hips go round
    key(12, { ...both(160, 10, 0.98), ...openHands, lean: 13, hipX: -14, hipTilt: -8, x: 6, heelR: 0, heelL: 20, headTilt: 9, y: 6 }),
    key(13, { ...both(160, 10, 0.98), ...openHands, lean: -13, hipX: 14, hipTilt: 8, x: -6, heelR: 20, headTilt: -9, y: 6 }),
    key(14, { ...both(160, 10, 0.98), ...openHands, lean: 13, hipX: -14, hipTilt: -8, x: 6, heelL: 20, headTilt: 9, y: 6 }),
    key(15, { ...both(120, 40, 0.7), y: 18, pitch: 8, footL: -36, footR: 36 }),
    ...Array.from({ length: 10 }, (_, i) => rise(16 + i * 0.25, i / 10)),
    key(18.9, { ...both(40, 70, 0.6), y: 40, pitch: 22, nod: 14, footL: -36, footR: 36, knees: 0.4, groove: 0 }),
    // the drop
    key(20, { ...both(152, 0, 1), ...openHands, footL: -52, footR: 52, y: 16, nod: -10 }, { hop: 62 }),
    jack(21, false), jack(22, true, 30), jack(22.6, false, 18),
    key(23.4, { ...both(66, 90, 0.6), y: 18, nod: 8, footL: -30, footR: 30 }, { hop: 14 }),
  ],
};

/* ------------------------------------------------------ Classic Christmas */

/** Step together, ringing a hand bell. */
const bellRing: Key[] = [
  key(0, { x: 12, footL: -26, footR: 46, ...R(128, 50, 0.82, 0.2), ...HIP_L, lean: 6, headTilt: 9, headTurn: 18, hipX: 6 }),
  key(0.5, { x: 18, footL: -10, footR: 46, heelL: 26, ...R(118, 80, 0.66, 0.2), ...HIP_L, lean: 4, headTilt: 4, headTurn: 18, y: 5 }),
  key(1, { x: 20, footL: 2, footR: 46, heelL: 26, ...R(128, 50, 0.82, 0.2), ...HIP_L, lean: 7, headTilt: 10, headTurn: 18, y: 1 }),
  key(1.5, { x: 14, footL: 2, footR: 46, heelL: 26, ...R(118, 80, 0.66, 0.2), ...HIP_L, headTurn: 8, y: 5 }),
];
/** Highland jig: hop on one foot while the other points out, then crosses in front. */
const jig: Key[] = [
  key(0, { ...AKIMBO, footL: -8, airR: 1, legR: 48, kickR: 18, stretchR: 1, lean: -6, headTilt: -7, y: 2 }, { hop: 13 }),
  key(0.5, { ...AKIMBO, footL: -8, airR: 1, legR: 22, kickR: 130, stretchR: 0.72, lean: 2, headTilt: 5, y: 3 }, { hop: 11 }),
];
const CLASSIC: Routine = {
  beats: 24,
  groove: (b) => ({ y: 5 * dip(b), headTilt: 2 * sin(Math.PI * b) }),
  keys: [
    ...bellRing, ...flip(bellRing, 2),
    key(4, { ...CLAP, y: 8, headTilt: -8, hipX: -8 }), key(4.5, { ...both(84, 90, 0.86), ...openHands, y: 2 }),
    key(5, { ...CLAP, y: 8, headTilt: 8, hipX: 8 }), key(5.5, { ...both(100, 60, 0.9), ...openHands, y: 2 }),
    key(6, { ...both(142, 0, 1), ...openHands, y: 4, nod: -8, footL: -30, footR: 30 }, { hop: 18 }),
    key(7, { ...AKIMBO, y: 9, footL: -18, footR: 18 }),
    ...again(jig, 8), ...flip(jig, 9), ...again(jig, 10), ...flip(jig, 11),
    // heels out, one after the other
    key(12, { ...both(60, 138, 0.68, 0.4), footL: -14, footR: 52, heelR: -26, y: 13, lean: -5, headTilt: 6 }, { hop: 7 }),
    key(13, { ...both(60, 138, 0.68, 0.4), footL: -52, footR: 14, heelL: -26, y: 13, lean: 5, headTilt: -6 }, { hop: 7 }),
    key(14, { ...both(60, 138, 0.68, 0.4), footL: -14, footR: 52, heelR: -26, y: 13, lean: -5, headTilt: 6 }, { hop: 7 }),
    key(14.5, { ...both(60, 138, 0.68, 0.4), footL: -52, footR: 14, heelL: -26, y: 13, lean: 5, headTilt: -6 }, { hop: 7 }),
    key(15, { ...both(40, 60, 0.7), y: 12, footL: -20, footR: 20 }),
    // skating: long glides with trailing legs
    key(16, { x: 26, footL: -20, footR: 30, airL: 1, legL: 46, kickL: -30, stretchL: 0.95, lean: 9, ...L(78, -10, 1), ...R(72, 60, 0.9), ...openHands, y: 9, headTilt: 8 }, { ease: "flow", slide: true }),
    key(17.5, { x: -26, footL: -30, footR: 20, airR: 1, legR: 46, kickR: -30, stretchR: 0.95, lean: -9, ...R(78, -10, 1), ...L(72, 60, 0.9), ...openHands, y: 9, headTilt: -8 }, { ease: "flow", slide: true }),
    key(18.5, { x: 0, footL: -20, footR: 20, ...both(64, 90, 0.7), yaw: -25, y: 12 }),
    // pirouette
    key(20, { x: 0, footL: -6, footR: 6, heelL: 34, ...both(150, 40, 0.86, 0.2), ...openHands, yaw: 360, airR: 0.9, legR: 34, kickR: 60, stretchR: 0.66, groove: 0 }, { ease: "flow" }),
    key(20, { x: 0, footL: -6, footR: 6, heelL: 34, ...both(150, 40, 0.86, 0.2), ...openHands, yaw: 0, airR: 0.9, legR: 34, kickR: 60, stretchR: 0.66, groove: 0 }),
    // jump and click the heels, then a bow
    key(20.8, { ...both(60, 30, 0.8), y: 24, footL: -22, footR: 22 }),
    key(21.8, { ...both(120, 0, 1), ...openHands, y: 16, footL: -26, footR: 26, headTilt: 6 }, { hop: 46 }),
    key(22.6, { ...L(52, 138, 0.76, 0.3), ...R(84, -10, 1), openR: 1, pitch: 52, nod: 22, lean: -3, footL: -16, footR: 26, y: 12, heelL: 0, groove: 0 }),
    key(23.3, { ...L(52, 138, 0.76, 0.3), ...R(86, -10, 1), openR: 1, pitch: 55, nod: 24, lean: -4, footL: -16, footR: 26, y: 13, groove: 0 }),
  ],
};

export const ROUTINES: Record<DanceId, Routine> = {
  bollywood: BOLLYWOOD,
  "hip-hop": HIP_HOP,
  disco: DISCO,
  moonwalk: MOONWALK,
  breakdance: BREAKDANCE,
  funny: FUNNY,
  edm: EDM,
  "christmas-party": CLASSIC,
};
