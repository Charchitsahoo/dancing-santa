import { describe, expect, it } from "vitest";
import { COLOR_NAMES, FOCAL, PALETTE, project } from "./fireworks-engine";

describe("fireworks projection", () => {
  const out = { sx: 0, sy: 0, s: 1 };

  it("leaves points at depth zero where they are", () => {
    project(300, 200, 0, 500, 400, 1, 0, out);
    expect(out.sx).toBeCloseTo(300);
    expect(out.sy).toBeCloseTo(200);
    expect(out.s).toBeCloseTo(1);
  });

  it("makes near points bigger and far points smaller", () => {
    expect(project(0, 0, -300, 500, 400, 1, 0, out).s).toBeGreaterThan(1);
    expect(project(0, 0, 300, 500, 400, 1, 0, out).s).toBeLessThan(1);
    expect(FOCAL).toBeGreaterThan(0);
  });

  it("pulls far points towards the centre of the screen", () => {
    project(100, 100, 400, 500, 400, 1, 0, out);
    expect(Math.abs(out.sx - 500)).toBeLessThan(400);
    expect(out.sx).toBeGreaterThan(100);
  });

  it("never divides by zero for points right at the camera", () => {
    project(0, 0, -5000, 500, 400, 1, 0, out);
    expect(Number.isFinite(out.sx)).toBe(true);
    expect(Number.isFinite(out.s)).toBe(true);
  });

  it("has all five Christmas colours", () => {
    expect(COLOR_NAMES.sort()).toEqual(["gold", "green", "purple", "red", "white"]);
    for (const n of COLOR_NAMES) expect(PALETTE[n]).toHaveLength(2);
  });
});
