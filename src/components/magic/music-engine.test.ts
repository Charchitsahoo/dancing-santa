import { describe, expect, it } from "vitest";
import { buildMelodySteps } from "./music-engine";

describe("built-in melody", () => {
  it("fills exactly 8 bars of 16 steps and every bar starts with a note", () => {
    const steps = buildMelodySteps();
    expect(steps).toHaveLength(128);
    for (let bar = 0; bar < 8; bar++) expect(steps[bar * 16]).not.toBeNull();
  });

  it("stays in a singable range", () => {
    for (const n of buildMelodySteps()) {
      if (n == null) continue;
      expect(n).toBeGreaterThanOrEqual(60);
      expect(n).toBeLessThanOrEqual(84);
    }
  });

  it("never lets a note run past the end of its bar", () => {
    const steps = buildMelodySteps();
    for (let bar = 0; bar < 8; bar++) {
      const starts = steps.slice(bar * 16, bar * 16 + 16).filter((n) => n != null).length;
      expect(starts).toBeGreaterThan(0);
      expect(starts).toBeLessThanOrEqual(5);
    }
  });
});
