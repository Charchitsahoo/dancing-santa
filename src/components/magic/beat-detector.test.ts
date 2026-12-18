import { describe, expect, it } from "vitest";
import { BeatDetector } from "./beat-detector";

/** 60 fps frames of a kick every 500 ms: loud for ~80 ms, quiet in between. */
function run(det: BeatDetector, seconds: number, pulse: (tMs: number) => number) {
  const beats: { t: number; strength: number; peak: boolean }[] = [];
  for (let t = 0; t < seconds * 1000; t += 16.7) {
    const b = det.update(pulse(t), t);
    if (b) beats.push({ t, ...b });
  }
  return beats;
}

describe("BeatDetector", () => {
  it("finds a kick drum at 120 BPM", () => {
    const beats = run(new BeatDetector(), 8, (t) => (t % 500 < 80 ? 0.4 + 0.5 * (1 - (t % 500) / 80) : 0.12));
    expect(beats.length).toBeGreaterThanOrEqual(13);
    expect(beats.length).toBeLessThanOrEqual(17);
    for (let i = 1; i < beats.length; i++) expect(beats[i].t - beats[i - 1].t).toBeGreaterThan(300);
  });

  it("stays silent for silence and for a steady loud tone", () => {
    expect(run(new BeatDetector(), 5, () => 0)).toHaveLength(0);
    expect(run(new BeatDetector(), 6, () => 0.7).length).toBeLessThanOrEqual(1);
  });

  it("marks every fourth beat as a peak", () => {
    const beats = run(new BeatDetector(), 10, (t) => (t % 500 < 80 ? 0.7 : 0.1));
    const peaks = beats.filter((b) => b.peak).length;
    expect(peaks).toBeGreaterThanOrEqual(Math.floor(beats.length / 4));
    expect(peaks).toBeLessThan(beats.length);
  });

  it("keeps strength within 0..1 and can be reset", () => {
    const det = new BeatDetector();
    for (const b of run(det, 4, (t) => (t % 500 < 80 ? 1 : 0))) {
      expect(b.strength).toBeGreaterThan(0);
      expect(b.strength).toBeLessThanOrEqual(1);
    }
    det.reset();
    expect(det.update(0, 0)).toBeNull();
  });
});
