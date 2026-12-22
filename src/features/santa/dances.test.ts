import { describe, expect, it } from "vitest";
import { getDance } from "@/config/dances";
import { DANCE_IDS, type DanceId } from "@/types/dance";
import { NEUTRAL_FACE_ADJUSTMENT } from "@/types/face";
import { hitCurve } from "./choreography";
import { DanceClock } from "./dance-clock";
import { getPose, getPoseAtBeat } from "./dances";
import { faceDrawTransform } from "./face-placement";
import { mirrorPose, POSE_KEYS, type Pose } from "./pose";
import { RIG, solveRig, type Joint, type Skeleton } from "./rig";
import { ROUTINES } from "./routines";

const FPS = 30;
const joints = (s: Skeleton): Record<string, Joint> => ({
  elbowL: s.armL.mid, elbowR: s.armR.mid, handL: s.armL.end, handR: s.armR.end,
  kneeL: s.legL.mid, kneeR: s.legR.mid, footL: s.legL.end, footR: s.legR.end,
  neck: { ...s.neck, z: 0 }, pelvis: { ...s.pelvis, z: 0 },
});
const gap = (a: Joint, b: Joint) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** The middle of his face, which is what must stay in the picture. */
const head = (s: Skeleton) => ({ x: s.neck.x + Math.sin(s.neck.angle) * 45, y: s.neck.y - Math.cos(s.neck.angle) * 45 });

/** One entry per video frame. */
function frames(id: DanceId): { pose: Pose; rig: Skeleton; beat: number }[] {
  const { bpm, bars } = getDance(id);
  const n = Math.round(((bars * 4 * 60) / bpm) * FPS);
  return Array.from({ length: n }, (_, i) => {
    const beat = ((i / FPS) * bpm) / 60;
    const pose = getPoseAtBeat(id, beat);
    return { pose, rig: solveRig(pose), beat };
  });
}

describe.each(DANCE_IDS)("%s", (id) => {
  const all = frames(id);
  const routine = ROUTINES[id];

  it("fills its clip with key poses in order", () => {
    expect(routine.beats).toBe(getDance(id).bars * 4);
    for (let i = 1; i < routine.keys.length; i++) expect(routine.keys[i].at).toBeGreaterThanOrEqual(routine.keys[i - 1].at);
    expect(routine.keys[routine.keys.length - 1].at).toBeLessThan(routine.beats);
  });

  it("loops without a jump, and never produces NaN", () => {
    const end = getPoseAtBeat(id, routine.beats - 1e-6);
    const start = getPoseAtBeat(id, 0);
    for (const k of POSE_KEYS) {
      expect(Math.abs(end[k] - start[k]), k).toBeLessThan(0.05);
      expect(all.every((f) => Number.isFinite(f.pose[k]))).toBe(true);
    }
  });

  it("moves smoothly: no joint teleports between two video frames", () => {
    let worst = { d: 0, what: "" };
    for (let i = 0; i < all.length; i++) {
      const a = joints(all[i].rig);
      const b = joints(all[(i + 1) % all.length].rig);
      for (const k of Object.keys(a)) {
        const d = Math.hypot(a[k].x - b[k].x, a[k].y - b[k].y);
        if (d > worst.d) worst = { d, what: `${k} at beat ${all[i].beat.toFixed(2)}` };
      }
    }
    expect(worst.d, worst.what).toBeLessThan(55);
  });

  it("keeps every arm and leg the same length", () => {
    for (const { rig } of all) {
      for (const a of [rig.armL, rig.armR]) {
        expect(gap(a.root, a.mid)).toBeCloseTo(RIG.upperArm, 3);
        expect(gap(a.mid, a.end)).toBeCloseTo(RIG.foreArm, 3);
      }
      for (const l of [rig.legL, rig.legR]) {
        expect(gap(l.root, l.mid)).toBeCloseTo(RIG.thigh, 3);
        expect(gap(l.mid, l.end)).toBeCloseTo(RIG.shin, 3);
      }
    }
  });

  it("stays on top of the floor and inside the picture", () => {
    // half the stage, in art units, at the size Santa is drawn
    const half = 360 / 2 / 1.05;
    for (const { rig, beat } of all) {
      for (const [k, j] of Object.entries(joints(rig))) expect(j.y, `${k} at beat ${beat}`).toBeLessThan(RIG.floorY + 10);
      const h = head(rig);
      expect(Math.abs(h.x - 160), `face at beat ${beat}`).toBeLessThan(half - 30);
      expect(h.y).toBeGreaterThan(-60);
      for (const hand of [rig.armL.end, rig.armR.end]) expect(Math.abs(hand.x - 160), `hand at beat ${beat}`).toBeLessThan(half + 6);
    }
  });

  it("uses the whole body, with plenty of different moves", () => {
    const range = (k: keyof Pose) => Math.max(...all.map((f) => f.pose[k])) - Math.min(...all.map((f) => f.pose[k]));
    expect(range("armL")).toBeGreaterThan(60);
    expect(range("armR")).toBeGreaterThan(60);
    expect(range("lean") + range("roll")).toBeGreaterThan(9);
    expect(range("headTilt")).toBeGreaterThan(8);
    expect(range("y") + range("jump")).toBeGreaterThan(8);
    const seen = new Set(routine.keys.map((k) => [k.pose.armL, k.pose.armR, k.pose.lean, k.pose.footL].map(Math.round).join()));
    expect(seen.size).toBeGreaterThanOrEqual(12);
  });
});

describe("the dances", () => {
  it("are different from each other on every beat of the count", () => {
    for (let i = 0; i < DANCE_IDS.length; i++) {
      for (let j = i + 1; j < DANCE_IDS.length; j++) {
        let sum = 0;
        for (let b = 0; b < 24; b++) {
          const p = joints(solveRig(getPoseAtBeat(DANCE_IDS[i], b)));
          const q = joints(solveRig(getPoseAtBeat(DANCE_IDS[j], b)));
          for (const k of Object.keys(p)) sum += Math.hypot(p[k].x - q[k].x, p[k].y - q[k].y);
        }
        expect(sum / 24 / 10, `${DANCE_IDS[i]} and ${DANCE_IDS[j]}`).toBeGreaterThan(18);
      }
    }
  });

  it("moonwalks backwards with the standing toe staying put", () => {
    const a = getPoseAtBeat("moonwalk", 3.25);
    const b = getPoseAtBeat("moonwalk", 3.95);
    expect(a.yaw).toBeGreaterThan(45); // facing right...
    expect(b.x).toBeLessThan(a.x - 10); // ...and travelling left
    const still = Math.min(Math.abs(a.footL - b.footL), Math.abs(a.footR - b.footR));
    expect(still).toBeLessThan(1);
  });

  it("breakdances upside down, and lands back on its feet", () => {
    expect(getPoseAtBeat("breakdance", 19).roll).toBeCloseTo(180, 0);
    const s = solveRig(getPoseAtBeat("breakdance", 19));
    expect(s.legL.end.y).toBeLessThan(head(s).y);
    expect(Math.abs(getPoseAtBeat("breakdance", 23.4).roll)).toBeLessThan(1);
  });

  it("runs at the tempo in the catalogue", () => {
    const sec = (5 * 60) / getDance("hip-hop").bpm;
    expect(getPose("hip-hop", sec)).toEqual(getPoseAtBeat("hip-hop", 5));
  });
});

describe("mirrorPose", () => {
  it("undoes itself", () => {
    const p = getPoseAtBeat("disco", 0.4);
    const twice = mirrorPose(mirrorPose(p));
    for (const k of POSE_KEYS) expect(twice[k]).toBeCloseTo(p[k], 9);
  });
});

describe("hitCurve", () => {
  it("winds up, overshoots a little and settles", () => {
    expect(hitCurve(0)).toBeCloseTo(0);
    expect(hitCurve(1)).toBeCloseTo(1);
    expect(hitCurve(0.2)).toBeLessThan(0);
    expect(hitCurve(0.78)).toBeGreaterThan(1);
  });
});

describe("DanceClock", () => {
  it("keeps its own tempo with no music", () => {
    const c = new DanceClock("disco", () => null);
    const from = c.beats;
    for (let i = 0; i < 60; i++) c.advance(1 / 60);
    expect(c.beats - from).toBeCloseTo(2, 5); // 120 BPM
  });

  it("moves onto the song's beat and stays there through its loop", () => {
    let song = 101.3;
    const c = new DanceClock("bollywood", () => song % 192);
    let last = c.beats;
    for (let i = 0; i < 60 * 60; i++) {
      song += 128 / 60 / 60;
      c.advance(1 / 60);
      const step = (((c.beats - last) % 24) + 24) % 24;
      expect(step).toBeLessThan(0.2); // never skips, never runs backwards
      last = c.beats;
    }
    const off = (((c.beats - (song % 192)) % 4) + 4) % 4;
    expect(Math.min(off, 4 - off)).toBeLessThan(0.01);
  });
});

describe("faceDrawTransform", () => {
  it("puts the eyes on Santa's eye line at the standard size when nothing is adjusted", () => {
    const t = faceDrawTransform(NEUTRAL_FACE_ADJUSTMENT);
    expect(t.x).toBe(160);
    expect(t.y).toBe(116);
    expect(t.rotationRad).toBe(0);
    // The sprite's eye spacing (30% of 512 px) maps to Santa's 28 units.
    expect(0.3 * 512 * t.scale).toBeCloseTo(28, 6);
  });

  it("applies the user's corrections relative to the automatic placement", () => {
    const t = faceDrawTransform({ offsetX: 0.1, offsetY: -0.05, scale: 1.25, rotationDeg: 10 });
    expect(t.x).toBeCloseTo(160 + 0.1 * 88);
    expect(t.y).toBeCloseTo(116 - 0.05 * 88);
    expect(t.rotationRad).toBeCloseTo((10 * Math.PI) / 180);
    expect(0.3 * 512 * t.scale).toBeCloseTo(28 * 1.25, 6);
  });
});
