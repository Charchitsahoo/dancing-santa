import { describe, expect, it } from "vitest";
import { BULB_COLORS, generateFlakes, generateSwag } from "./layout-math";

describe("generateFlakes", () => {
  it("is deterministic", () => {
    expect(generateFlakes(30)).toEqual(generateFlakes(30));
  });

  it("returns the requested count with sane values", () => {
    const flakes = generateFlakes(40);
    expect(flakes).toHaveLength(40);
    for (const f of flakes) {
      expect(f.left).toBeGreaterThanOrEqual(-3);
      expect(f.left).toBeLessThanOrEqual(103);
      expect(f.size).toBeGreaterThanOrEqual(2);
      expect(f.size).toBeLessThanOrEqual(6);
      expect(f.duration).toBeGreaterThan(5);
      expect(f.delay).toBeLessThanOrEqual(0);
      expect(f.opacity).toBeGreaterThan(0);
      expect(f.opacity).toBeLessThanOrEqual(1);
    }
  });
});

describe("generateSwag", () => {
  it("hangs bulbs on an arc: no sag at the ends, most in the middle", () => {
    const bulbs = generateSwag(9, 30);
    expect(bulbs).toHaveLength(9);
    const sags = bulbs.map((b) => b.top);
    expect(Math.max(...sags)).toBe(sags[4]);
    expect(sags[0]).toBeLessThan(sags[4] / 2);
    expect(sags[0]).toBeCloseTo(sags[8], 5);
    expect(sags.every((s) => s >= 0 && s <= 30)).toBe(true);
  });

  it("spaces bulbs left to right and cycles the palette", () => {
    const bulbs = generateSwag(6, 20);
    const lefts = bulbs.map((b) => b.left);
    expect([...lefts].sort((a, b) => a - b)).toEqual(lefts);
    expect(BULB_COLORS).toContain(bulbs[0].color);
    expect(bulbs[0].color).not.toBe(bulbs[1].color);
  });
});
