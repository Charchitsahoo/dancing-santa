import { describe, expect, it } from "vitest";
import { BAR_SEC, beatAt, LOOP_END, LOOP_SEC, LOOP_START, SHOW_BARS, SHOW_CUE_SEC, songToFile, wrapSong } from "./party-track";

describe("party track timing", () => {
  it("is 48 bars of 128 BPM and loops over exactly one song length", () => {
    expect(BAR_SEC).toBe(1.875);
    expect(LOOP_SEC).toBe(90);
    expect(LOOP_END - LOOP_START).toBe(LOOP_SEC);
  });

  it("always starts playback inside the loop points", () => {
    for (let s = -10; s < 200; s += 0.37) {
      const at = songToFile(s);
      expect(at).toBeGreaterThanOrEqual(LOOP_START);
      expect(at).toBeLessThan(LOOP_END);
    }
  });

  it("wraps past the end and before the start", () => {
    expect(wrapSong(91)).toBeCloseTo(1);
    expect(wrapSong(-1)).toBeCloseTo(89);
  });

  it("lands the Surprise finale on a drop", () => {
    const beat = Math.round((SHOW_CUE_SEC + SHOW_BARS * BAR_SEC) / (BAR_SEC / 4));
    expect(beatAt(beat)).toEqual({ strength: 1, peak: true, drop: true });
  });

  it("rises through the build and keeps strengths in range", () => {
    expect(beatAt(111).strength).toBeGreaterThan(beatAt(96).strength);
    for (let i = 0; i < 192; i++) {
      expect(beatAt(i).strength).toBeGreaterThan(0);
      expect(beatAt(i).strength).toBeLessThanOrEqual(1);
    }
    expect(beatAt(192)).toEqual(beatAt(0));
  });
});
