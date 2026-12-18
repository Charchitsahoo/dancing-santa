/**
 * One moment of Santa's body. Angles are degrees and match the landing page's CSS:
 * the left arm lifts with positive angles, the right arm with negative ones.
 */
export interface Pose {
  /** Body offset in art units (x: glide, y: bob; negative y is up). */
  x: number;
  y: number;
  /** Torso lean around the hips. */
  sway: number;
  headTilt: number;
  armL: number;
  armR: number;
  legL: number;
  legR: number;
}

export const NEUTRAL_POSE: Pose = {
  x: 0,
  y: 0,
  sway: 0,
  headTilt: 0,
  armL: 12,
  armR: -12,
  legL: 0,
  legR: 0,
};

export function mixPoses(a: Pose, b: Pose, w: number): Pose {
  const m = (p: number, q: number) => p + (q - p) * w;
  return {
    x: m(a.x, b.x),
    y: m(a.y, b.y),
    sway: m(a.sway, b.sway),
    headTilt: m(a.headTilt, b.headTilt),
    armL: m(a.armL, b.armL),
    armR: m(a.armR, b.armR),
    legL: m(a.legL, b.legL),
    legR: m(a.legR, b.legR),
  };
}
