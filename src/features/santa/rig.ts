import type { Pose } from "./pose";

/**
 * Turns a pose into joint positions. Everything is worked out in simple 3D (x right, y down, z
 * towards us) and then flattened, which is what lets a flat illustration turn round, reach
 * forwards and kick convincingly. Limb lengths never change; only what we see of them does.
 */
export interface Joint {
  x: number;
  y: number;
  /** Towards us (positive) or away. Decides what is drawn in front, and hands grow a little up close. */
  z: number;
}

export interface Limb {
  root: Joint;
  mid: Joint;
  end: Joint;
}

export interface Skeleton {
  pelvis: { x: number; y: number };
  /** The body's centre line at `h` art units above the hips: position, tilt (radians) and width scale. */
  spine: (h: number) => { x: number; y: number; angle: number; width: number };
  chestYaw: number;
  headYaw: number;
  neck: { x: number; y: number; angle: number };
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  /** Boots: which way the toes face on screen (-1..1) and how far the boot is tipped (radians). */
  bootL: { facing: number; angle: number };
  bootR: { facing: number; angle: number };
}

export const RIG = {
  centerX: 160,
  floorY: 388,
  /** Hips' height when standing. The coat art has its hips at y = 300. */
  pelvisY: 286,
  ankleY: 364,
  hipHalf: 23,
  shoulderHalf: 53,
  shoulderH: 99,
  neckH: 135,
  upperArm: 46,
  foreArm: 43,
  thigh: 41,
  shin: 40,
} as const;

const DEG = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const mix = (a: V3, b: V3, w: number): V3 => add(scale(a, 1 - w), b, w);

/** Two-bone reach: where the elbow or knee goes so the limb ends at `target`, bending towards `pole`. */
function bend(root: V3, target: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3 } {
  let to = add(target, root, -1);
  let d = len(to);
  if (d < 1e-3) {
    to = [0, 1, 0];
    d = 1;
  }
  const dir = scale(to, 1 / d);
  const reach = clamp(d, Math.abs(l1 - l2) + 6, l1 + l2 - 0.05);
  const end = add(root, dir, reach);
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let side = add(pole, dir, -dot(pole, dir));
  const s = len(side);
  side = s < 1e-4 ? [1, 0, 0] : scale(side, 1 / s);
  return { mid: add(add(root, dir, along), side, out), end };
}

/** Outline of the body from the hips up, as circles [x, height, radius], used to rest it on the floor. */
const HULL: [number, number, number][] = [
  [-46, 6, 24], [46, 6, 24], [-44, 60, 26], [44, 60, 26], [-38, 100, 24], [38, 100, 24],
  [0, 175, 50], [20, 268, 14], [74, 230, 13],
];

export function solveRig(p: Pose): Skeleton {
  const roll = p.roll * DEG;
  const yaw = p.yaw * DEG;
  const chestYaw = (p.yaw + p.twist) * DEG;
  const low = roll + p.hipTilt * DEG;
  const high = roll + p.lean * DEG;
  const squash = Math.cos(p.pitch * DEG * 0.9);
  const at = (h: number) => low + (high - low) * smooth((h + 10) / 120);

  // The body's centre line, stepped up from the hips. Hips slide out sideways under a steadier chest.
  const line = (h: number) => {
    const n = 8;
    let x = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const a = at(((i + 0.5) / n) * h);
      x += (Math.sin(a) * h * squash) / n;
      y -= (Math.cos(a) * h * squash) / n;
    }
    const slide = p.hipX * (1 - smooth(h / 110));
    return { x: x + slide * Math.cos(roll), y: y + slide * Math.sin(roll) };
  };

  // Height of the hips: standing, or lying on whichever part of the outline is lowest.
  let py: number = RIG.pelvisY + p.y;
  if (p.ground > 0) {
    let drop = 0;
    for (const [x, h, r] of HULL) drop = Math.max(drop, x * Math.sin(high) - Math.cos(high) * h + r);
    py = py * (1 - p.ground) + (RIG.floorY - drop) * p.ground;
  }
  const px = RIG.centerX + p.x;

  const legs = ([-1, 1] as const).map((s) => {
    const L = s < 0;
    const near = L ? p.nearL : p.nearR;
    const heel = L ? p.heelL : p.heelR;
    const facing = s * Math.cos(yaw) * 0.9 + Math.sin(yaw) * 1.1;
    const toe = Math.abs(facing) < 0.42 ? (facing < 0 ? -0.42 : 0.42) : clamp(facing, -1, 1);
    // tip the boot about its toes (heel up) or its heel (toes up)
    const tip = heel * DEG;
    const hinge = (heel >= 0 ? 27 : -12) * toe;
    const drop = RIG.floorY - RIG.ankleY;
    const turned = tip * Math.sign(toe);
    const ax = hinge + -hinge * Math.cos(turned) + drop * Math.sin(turned);
    const ay = -drop * Math.cos(turned) - hinge * Math.sin(turned);
    const floor: V3 = [
      RIG.centerX + (L ? p.footL : p.footR) + ax,
      RIG.floorY + ay - (L ? p.liftL : p.liftR),
      near,
    ];
    return { s, L, floor, toe, turned, air: L ? p.airL : p.airR };
  });

  // If a planted foot is further away than the leg can reach, the hips come down to it, as yours would.
  const legMax = RIG.thigh + RIG.shin - 0.6;
  let need = 0;
  for (const leg of legs) {
    const hx = px + p.hipX * Math.cos(roll) + leg.s * RIG.hipHalf * Math.cos(yaw) * Math.cos(low);
    const dx = leg.floor[0] - hx;
    const flat = Math.min(legMax - 12, Math.hypot(dx, leg.floor[2]));
    const lowest = leg.floor[1] - Math.sqrt(legMax * legMax - flat * flat) - 2;
    need = Math.max(need, (lowest - py) * (1 - leg.air) * (1 - p.ground));
  }
  py += need - p.jump;

  const pelvis = { x: px + p.hipX * Math.cos(roll), y: py };
  const spine = (h: number) => {
    const q = line(h);
    // roundness: seen from the side he is only a little narrower than from the front
    const turn = 1 - 0.1 * Math.sin(chestYaw) ** 2;
    const bulge = 1 + p.belly * 0.05 * Math.exp(-(((h - 45) / 42) ** 2));
    return { x: px + q.x, y: py + q.y, angle: at(h), width: turn * bulge * (1 + Math.sin(p.pitch * DEG) * 0.05) };
  };

  /** A limb given by angles, from a joint on the body whose frame is tilted by `angle` and turned by `turn`. */
  const aim = (root: V3, s: number, angle: number, turn: number, raise: number, front: number, reach: number): V3 => {
    const a = raise * DEG;
    const f = front * DEG;
    const out = Math.sin(a) * Math.cos(f) * s;
    const fwd = Math.sin(a) * Math.sin(f);
    return add(root, frame([out, Math.cos(a), fwd], angle, turn), reach);
  };

  const arm = (s: -1 | 1): Limb => {
    const L = s < 0;
    const base = spine(RIG.shoulderH + (L ? p.shrugL : p.shrugR));
    const offset = frame([s * RIG.shoulderHalf, 0, 0], base.angle, chestYaw);
    const root: V3 = [base.x + offset[0], base.y + offset[1], offset[2] + Math.sin(p.pitch * DEG) * 60];
    const max = RIG.upperArm + RIG.foreArm;
    let target = aim(root, s, base.angle, chestYaw, L ? p.armL : p.armR, L ? p.frontL : p.frontR, (L ? p.reachL : p.reachR) * max);
    const plant = L ? p.plantL : p.plantR;
    if (plant > 0) target = mix(target, [RIG.centerX + (L ? p.plantXL : p.plantXR), RIG.floorY - 11, 14], plant);
    const lift = L ? p.elbowL : p.elbowR;
    const pole = frame([s * 0.85, 0.6 - 1.3 * lift, -0.35], base.angle, chestYaw);
    pole[1] -= p.ground * 2; // on the floor there is no room for elbows underneath
    const { mid, end } = bend(root, target, RIG.upperArm, RIG.foreArm, pole);
    return { root: joint(root), mid: joint(mid), end: joint(end) };
  };

  const leg = (i: 0 | 1): { limb: Limb; boot: { facing: number; angle: number } } => {
    const { s, L, floor, toe, turned, air } = legs[i];
    const offset = frame([s * RIG.hipHalf, 2, 0], low, yaw);
    const root: V3 = [pelvis.x + offset[0], pelvis.y + offset[1], offset[2]];
    let target: V3 = [floor[0], floor[1] - p.jump, floor[2]];
    if (air > 0) {
      const max = RIG.thigh + RIG.shin;
      const free = aim(root, s, roll, yaw, L ? p.legL : p.legR, L ? p.kickL : p.kickR, (L ? p.stretchL : p.stretchR) * max);
      target = mix(target, free, air);
    }
    const pole = frame([s * (0.55 + p.knees), -0.1, 0.9], roll, yaw);
    const { mid, end } = bend(root, target, RIG.thigh, RIG.shin, pole);
    // in the air the boot follows the shin; on the floor it stays flat (or tipped)
    const shin = Math.atan2(-(end[0] - mid[0]), Math.max(8, Math.abs(end[1] - mid[1])) * Math.sign(end[1] - mid[1] || 1));
    return {
      limb: { root: joint(root), mid: joint(mid), end: joint(end) },
      boot: { facing: toe, angle: turned * (1 - air) + shin * air },
    };
  };

  const neck = spine(RIG.neckH);
  const l = leg(0);
  const r = leg(1);
  return {
    pelvis,
    spine,
    chestYaw,
    headYaw: chestYaw + p.headTurn * DEG,
    neck: { x: neck.x, y: neck.y + p.nod * 0.25 + Math.max(0, Math.sin(p.pitch * DEG)) * 34 * Math.cos(roll), angle: high + p.headTilt * DEG },
    armL: arm(-1),
    armR: arm(1),
    legL: l.limb,
    legR: r.limb,
    bootL: l.boot,
    bootR: r.boot,
  };
}

/** Body directions (right, down, towards us) to the picture, for a body tilted by `angle` and turned by `turn`. */
function frame(v: V3, angle: number, turn: number): V3 {
  const x = v[0] * Math.cos(turn) + v[2] * Math.sin(turn);
  const z = -v[0] * Math.sin(turn) + v[2] * Math.cos(turn);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - v[1] * s, x * s + v[1] * c, z];
}

const joint = (v: V3): Joint => ({ x: v[0], y: v[1], z: v[2] });
