import { describe, expect, it } from "vitest";
import { averageSkinTone } from "./skin-tone";

function solid(w: number, h: number, [r, g, b]: number[], a = 255) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([r, g, b, a], i * 4);
  return data;
}

describe("averageSkinTone", () => {
  it("returns the colour of a flat patch", () => {
    expect(averageSkinTone(solid(20, 20, [200, 150, 100]), 20, 20)).toBe("#c89664");
  });

  it("ignores very dark and very light outliers such as eyes and glare", () => {
    const w = 50;
    const data = solid(w, w, [200, 150, 100]);
    // Paint the darkest 10% and brightest 10% of the sampled region with extremes.
    let n = 0;
    for (let y = 14; y < 31; y++) {
      for (let x = 15; x < 35; x++) {
        const i = (y * w + x) * 4;
        if (n % 10 === 0) data.set([0, 0, 0, 255], i);
        if (n % 10 === 5) data.set([255, 255, 255, 255], i);
        n++;
      }
    }
    const hex = averageSkinTone(data, w, w);
    const r = parseInt(hex.slice(1, 3), 16);
    expect(r).toBeGreaterThan(185);
    expect(r).toBeLessThan(215);
  });

  it("falls back to a neutral tone when nothing is visible", () => {
    expect(averageSkinTone(solid(20, 20, [0, 0, 0], 0), 20, 20)).toBe("#f1c3a0");
  });
});
