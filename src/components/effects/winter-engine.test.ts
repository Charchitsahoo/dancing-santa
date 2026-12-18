import { describe, expect, it } from "vitest";
import { clamp, flakeCountFor, seeded, windAt, wrap } from "./winter-engine";

describe("winter engine helpers", () => {
  it("clamps and wraps", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(wrap(-5, 0, 100)).toBe(95);
    expect(wrap(105, 0, 100)).toBe(5);
    expect(wrap(50, 0, 100)).toBe(50);
  });

  it("seeded generator is repeatable and stays in [0, 1)", () => {
    const a = seeded(42);
    const b = seeded(42);
    for (let i = 0; i < 200; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(seeded(1)()).not.toBe(seeded(2)());
  });

  it("ambient wind stays gentle", () => {
    for (let t = 0; t < 600; t += 0.7) expect(Math.abs(windAt(t))).toBeLessThanOrEqual(46);
  });

  it("scales flake count with screen size and thins it on phones", () => {
    const desktop = flakeCountFor(1440, 900);
    const phone = flakeCountFor(390, 844);
    expect(desktop).toBeGreaterThan(phone);
    expect(desktop).toBeLessThanOrEqual(260);
    expect(phone).toBeGreaterThanOrEqual(38);
    expect(flakeCountFor(3840, 2160)).toBeLessThanOrEqual(260);
  });
});
