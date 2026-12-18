import { describe, expect, it } from "vitest";
import { DANCES, getDanceDurationSec } from "@/config/dances";
import { DANCE_IDS } from "@/types/dance";
import { NEUTRAL_FACE_ADJUSTMENT } from "@/types/face";
import { getPose } from "./dances";
import { faceDrawTransform } from "./face-placement";
import type { Pose } from "./pose";

const FIELDS: (keyof Pose)[] = ["x", "y", "sway", "headTilt", "armL", "armR", "legL", "legR"];

function samples(id: (typeof DANCE_IDS)[number], n = 240) {
  const dur = getDanceDurationSec(DANCES.find((d) => d.id === id)!);
  return Array.from({ length: n }, (_, i) => getPose(id, (i / n) * dur));
}

describe.each(DANCE_IDS)("%s choreography", (id) => {
  const dance = DANCES.find((d) => d.id === id)!;
  const duration = getDanceDurationSec(dance);

  it("loops seamlessly: the last frame leads straight into the first", () => {
    const start = getPose(id, 0);
    const end = getPose(id, duration);
    for (const f of FIELDS) expect(end[f]).toBeCloseTo(start[f], 6);
    // ...and the clip is long enough that time wraps instead of running off the end.
    const later = getPose(id, duration * 3 + 0.37);
    const wrapped = getPose(id, 0.37);
    for (const f of FIELDS) expect(later[f]).toBeCloseTo(wrapped[f], 6);
  });

  it("stays within the range the rig can draw, and never produces NaN", () => {
    for (const p of samples(id)) {
      for (const f of FIELDS) expect(Number.isFinite(p[f])).toBe(true);
      expect(Math.abs(p.armL)).toBeLessThanOrEqual(185);
      expect(Math.abs(p.armR)).toBeLessThanOrEqual(185);
      expect(Math.abs(p.legL)).toBeLessThanOrEqual(25);
      expect(Math.abs(p.sway)).toBeLessThanOrEqual(12);
      expect(p.y).toBeLessThanOrEqual(0.001); // only ever up, never through the floor
      expect(p.y).toBeGreaterThanOrEqual(-25);
    }
  });

  it("actually moves", () => {
    const ps = samples(id);
    const range = (f: keyof Pose) => {
      const vals = ps.map((p) => p[f]);
      return Math.max(...vals) - Math.min(...vals);
    };
    expect(range("y")).toBeGreaterThan(3); // a visible bob
    expect(range("armL")).toBeGreaterThan(8);
    expect(range("armR")).toBeGreaterThan(8);
  });
});

describe("dances are different from each other", () => {
  it("have different motion signatures", () => {
    const signature = (id: (typeof DANCE_IDS)[number]) => {
      const ps = samples(id);
      const range = (f: keyof Pose) => {
        const v = ps.map((p) => p[f]);
        return Math.max(...v) - Math.min(...v);
      };
      return [range("x"), range("y"), range("armL"), range("sway")].map((n) => Math.round(n)).join(",");
    };
    const sigs = DANCE_IDS.map(signature);
    expect(new Set(sigs).size).toBe(DANCE_IDS.length);
  });

  it("only the moonwalk slides sideways", () => {
    for (const id of DANCE_IDS) {
      const xs = samples(id).map((p) => p.x);
      const span = Math.max(...xs) - Math.min(...xs);
      if (id === "moonwalk") expect(span).toBeGreaterThan(15);
      else expect(span).toBe(0);
    }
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
