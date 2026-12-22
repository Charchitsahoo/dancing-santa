/**
 * One moment of Santa's body, as plain numbers so poses can be blended. Lengths are art units,
 * angles are degrees. "Left" and "L" mean the left side of the picture.
 *
 * Arms (and legs in the air) are given the way a dancer thinks of them: how far the limb is raised,
 * how far round to the front, and how stretched it is. Elbows and knees follow from that (rig.ts).
 * Feet on the floor are given as places on the floor, so they stay put while the body moves.
 */
export interface Pose {
  /** Where the chest is, left to right. */
  x: number;
  /** Knee bend: positive sinks towards the floor. */
  y: number;
  /** Jump height: lifts the body and both feet. */
  jump: number;
  /** Turn on the spot. 0 faces us, 90 faces picture-right, 180 shows his back. */
  yaw: number;
  /** Extra turn of the chest and arms over the hips. */
  twist: number;
  /** Whole body tipping sideways: 90 is lying down, 180 is upside down. */
  roll: number;
  /** 1 rests the body on the floor whatever its roll (floor moves). */
  ground: number;
  /** Chest leaning sideways over the hips. */
  lean: number;
  /** Bending forwards (positive) or backwards. */
  pitch: number;
  /** Hips pushed out sideways, and tilted. */
  hipX: number;
  hipTilt: number;
  shrugL: number;
  shrugR: number;
  headTilt: number;
  headTurn: number;
  /** Chin down (positive) or up. */
  nod: number;

  /** Arm raised from hanging (0) through level (90) to straight up (180). */
  armL: number;
  armR: number;
  /** Which way round it is raised: 0 out to the side, 90 straight at us, 150 across the body, negative behind. */
  frontL: number;
  frontR: number;
  /** Stretch: 1 is straight, 0.4 is a tight bend. */
  reachL: number;
  reachR: number;
  /** Lifts the elbow (positive) or drops it. */
  elbowL: number;
  elbowR: number;
  /** Pointing finger, and open hand with fingers spread (0..1). */
  pointL: number;
  pointR: number;
  openL: number;
  openR: number;
  /** Above 0.5 the arm passes in front of the face (salutes, blowing a kiss). */
  overL: number;
  overR: number;
  /** 1 plants the hand on the floor at `plantX`. */
  plantL: number;
  plantR: number;
  plantXL: number;
  plantXR: number;

  /** Feet: place on the floor from the middle, height, and distance towards us. */
  footL: number;
  footR: number;
  liftL: number;
  liftR: number;
  nearL: number;
  nearR: number;
  /** Heel raised with the toes on the floor (degrees). Negative lifts the toes. */
  heelL: number;
  heelR: number;
  /** 1 lets go of the floor: the leg then follows leg/kick/stretch from the hip, like an arm. */
  airL: number;
  airR: number;
  legL: number;
  legR: number;
  kickL: number;
  kickR: number;
  stretchL: number;
  stretchR: number;
  /** Knees pushed out (positive) or in (negative). */
  knees: number;

  /** How much of the dance's own groove (bounce, hip sway) shows through. */
  groove: number;

  /* Follow-through, worked out from the motion itself. Dances don't set these. */
  /** Hat, pom-pom and beard trailing behind the head. */
  drag: number;
  /** Belly squash (positive) and stretch. */
  belly: number;
}

export const NEUTRAL_POSE: Pose = {
  x: 0, y: 0, jump: 0, yaw: 0, twist: 0, roll: 0, ground: 0, lean: 0, pitch: 0,
  hipX: 0, hipTilt: 0, shrugL: 0, shrugR: 0, headTilt: 0, headTurn: 0, nod: 0,
  armL: 24, armR: 24, frontL: 20, frontR: 20, reachL: 0.93, reachR: 0.93, elbowL: 0, elbowR: 0,
  pointL: 0, pointR: 0, openL: 0, openR: 0, overL: 0, overR: 0,
  plantL: 0, plantR: 0, plantXL: -110, plantXR: 110,
  footL: -27, footR: 27, liftL: 0, liftR: 0, nearL: 0, nearR: 0, heelL: 0, heelR: 0,
  airL: 0, airR: 0, legL: 10, legR: 10, kickL: 0, kickR: 0, stretchL: 1, stretchR: 1,
  knees: 0, groove: 1, drag: 0, belly: 0,
};

export const POSE_KEYS = Object.keys(NEUTRAL_POSE) as (keyof Pose)[];

/** Values that point sideways, so they change sign in a mirror. */
const SIDEWAYS: (keyof Pose)[] = ["x", "yaw", "twist", "roll", "lean", "hipX", "hipTilt", "headTilt", "headTurn", "drag"];
const MIRRORED_PLACES = new Set(["foot", "plantX"]);

/** The same pose seen in a mirror. */
export function mirrorPose(p: Pose): Pose {
  const out = { ...p };
  for (const k of SIDEWAYS) out[k] = -p[k] || 0;
  for (const k of POSE_KEYS) {
    if (!k.endsWith("L") || !(`${k.slice(0, -1)}R` in p)) continue;
    const r = `${k.slice(0, -1)}R` as keyof Pose;
    const sign = MIRRORED_PLACES.has(k.slice(0, -1)) ? -1 : 1;
    out[k] = sign * p[r];
    out[r] = sign * p[k];
  }
  return out;
}
