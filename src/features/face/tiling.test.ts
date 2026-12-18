import { describe, expect, it } from "vitest";
import type { DetectedFace } from "@/types/face";
import { mapTileFace, mergeFaces, planTiles } from "./tiling";

const pt = (x: number, y: number) => ({ x, y });
function face(x: number, y: number, size: number, score = 0.9): DetectedFace {
  return {
    box: { x, y, width: size, height: size },
    score,
    keypoints: {
      rightEye: pt(0.4, 0.4),
      leftEye: pt(0.6, 0.4),
      noseTip: pt(0.5, 0.5),
      mouth: pt(0.5, 0.6),
      rightEarTragion: pt(0.3, 0.45),
      leftEarTragion: pt(0.7, 0.45),
    },
  };
}

describe("planTiles", () => {
  it("covers a wide photo with overlapping squares ending at the edge", () => {
    const tiles = planTiles({ width: 1024, height: 512 });
    const big = tiles.filter((t) => t.size === 512);
    expect(big.map((t) => t.x)).toEqual([0, 256, 512]);
    expect(Math.max(...big.map((t) => t.x + t.size))).toBe(1024);
    expect(tiles.some((t) => t.size === 256)).toBe(true);
  });

  it("skips the full square for a square photo but still zooms in", () => {
    const tiles = planTiles({ width: 800, height: 800 });
    expect(tiles.every((t) => t.size < 800)).toBe(true);
    expect(tiles.length).toBeGreaterThan(0);
  });

  it("never plans more than the cap or tiles outside the photo", () => {
    const image = { width: 1024, height: 3000 };
    const tiles = planTiles(image);
    expect(tiles.length).toBeLessThanOrEqual(24);
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.x + t.size).toBeLessThanOrEqual(image.width);
      expect(t.y + t.size).toBeLessThanOrEqual(image.height);
    }
  });
});

describe("mapTileFace", () => {
  const image = { width: 1000, height: 500 };

  it("moves box and landmarks into whole-photo coordinates", () => {
    const mapped = mapTileFace(face(100, 100, 100), { x: 500, y: 0, size: 500 }, image);
    expect(mapped?.box).toEqual({ x: 600, y: 100, width: 100, height: 100 });
    // keypoint x 0.4 of a 500px tile at x=500 -> pixel 700 -> 0.7 of the photo
    expect(mapped?.keypoints.rightEye.x).toBeCloseTo(0.7);
    expect(mapped?.keypoints.rightEye.y).toBeCloseTo(0.4);
  });

  it("drops faces sliced by an inner tile edge but keeps ones at the photo's edge", () => {
    const tile = { x: 500, y: 0, size: 500 };
    expect(mapTileFace(face(0, 100, 100), tile, image)).toBeNull();
    // same box, but the tile starts at the photo's left edge, so touching it is fine
    expect(mapTileFace(face(0, 100, 100), { x: 0, y: 0, size: 500 }, image)).not.toBeNull();
    // bottom edge of the photo
    expect(mapTileFace(face(100, 400, 100), tile, image)).not.toBeNull();
  });
});

describe("mergeFaces", () => {
  it("keeps the most confident of overlapping detections", () => {
    const merged = mergeFaces([face(100, 100, 100, 0.7), face(110, 105, 100, 0.95)]);
    expect(merged).toHaveLength(1);
    expect(merged[0].score).toBe(0.95);
  });

  it("keeps separate faces", () => {
    expect(mergeFaces([face(0, 0, 100), face(400, 0, 100)])).toHaveLength(2);
  });
});
