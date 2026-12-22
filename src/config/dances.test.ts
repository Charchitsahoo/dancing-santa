import { describe, expect, it } from "vitest";
import { DANCE_IDS } from "@/types/dance";
import { DANCES, formatDuration, getDance, getDanceDurationSec } from "./dances";

describe("dance catalogue", () => {
  it("has exactly one entry per DanceId", () => {
    expect(DANCES.map((d) => d.id).sort()).toEqual([...DANCE_IDS].sort());
  });

  it("derives duration from bpm and bars", () => {
    // 4 bars x 4 beats at 120 bpm = 16 beats x 0.5 s
    expect(getDanceDurationSec({ bpm: 120, bars: 4 })).toBe(8);
    expect(getDanceDurationSec(getDance("hip-hop"))).toBeCloseTo(14.4);
  });

  it("keeps every clip short enough to share", () => {
    for (const d of DANCES) {
      const s = getDanceDurationSec(d);
      expect(s).toBeGreaterThanOrEqual(6);
      expect(s).toBeLessThanOrEqual(15);
    }
  });

  it("formats durations without trailing .0", () => {
    expect(formatDuration(8)).toBe("8s");
    expect(formatDuration(7.5)).toBe("7.5s");
    expect(formatDuration(9.6)).toBe("9.6s");
  });
});
