import { describe, expect, it } from "vitest";
import { FACE_SPRITE } from "@/config/face";
import type { DetectedFace } from "@/types/face";
import { computeFacePlacement, placementToMatrix } from "./alignment";
import { computeScaledSize } from "./decode-image";
import { classifyDetections, toDetectedFace, type RawDetection } from "./detections";

function face(x: number, y: number, size: number, score = 0.9): DetectedFace {
  const p = (px: number, py: number) => ({ x: px, y: py });
  return {
    box: { x, y, width: size, height: size },
    score,
    keypoints: {
      rightEye: p(0.4, 0.4),
      leftEye: p(0.6, 0.4),
      noseTip: p(0.5, 0.5),
      mouth: p(0.5, 0.6),
      rightEarTragion: p(0.3, 0.45),
      leftEarTragion: p(0.7, 0.45),
    },
  };
}

describe("computeScaledSize", () => {
  it("shrinks the long edge to the limit and keeps the aspect ratio", () => {
    expect(computeScaledSize(4000, 3000, 1000)).toEqual({ width: 1000, height: 750, scale: 0.25 });
    expect(computeScaledSize(3000, 4000, 1000)).toEqual({ width: 750, height: 1000, scale: 0.25 });
  });

  it("never upscales", () => {
    expect(computeScaledSize(800, 600, 1024)).toEqual({ width: 800, height: 600, scale: 1 });
  });
});

describe("toDetectedFace", () => {
  const raw: RawDetection = {
    categories: [{ score: 0.92 }],
    boundingBox: { originX: 10, originY: 20, width: 100, height: 120 },
    keypoints: Array.from({ length: 6 }, (_, i) => ({ x: i / 10, y: i / 10 })),
  };

  it("maps a complete detection", () => {
    const f = toDetectedFace(raw);
    expect(f?.box).toEqual({ x: 10, y: 20, width: 100, height: 120 });
    expect(f?.score).toBe(0.92);
    expect(f?.keypoints.noseTip).toEqual({ x: 0.2, y: 0.2 });
    expect(f?.keypoints.leftEarTragion).toEqual({ x: 0.5, y: 0.5 });
  });

  it("skips incomplete detections", () => {
    expect(toDetectedFace({ ...raw, boundingBox: undefined })).toBeNull();
    expect(toDetectedFace({ ...raw, keypoints: raw.keypoints.slice(0, 4) })).toBeNull();
    expect(toDetectedFace({ ...raw, categories: [] })).toBeNull();
  });
});

describe("classifyDetections", () => {
  it("reports no face", () => {
    expect(classifyDetections([])).toEqual({ status: "none" });
    expect(classifyDetections([face(0, 0, 100, 0.3)])).toEqual({ status: "none" });
  });

  it("accepts a single face", () => {
    const f = face(0, 0, 100);
    expect(classifyDetections([f])).toEqual({ status: "ok", face: f });
  });

  it("flags two similar-sized faces as multiple, largest first", () => {
    const big = face(0, 0, 120);
    const other = face(300, 0, 100);
    const result = classifyDetections([other, big]);
    expect(result).toEqual({ status: "multiple", faces: [big, other] });
  });

  it("ignores a small or shaky background face", () => {
    const main = face(0, 0, 200);
    expect(classifyDetections([main, face(500, 0, 40)]).status).toBe("ok");
    expect(classifyDetections([main, face(500, 0, 190, 0.55)]).status).toBe("ok");
  });
});

describe("face placement", () => {
  const image = { width: 1000, height: 800 };

  function apply(m: readonly number[], x: number, y: number) {
    return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
  }

  it("puts the eyes on the sprite's eye line at the standard spacing", () => {
    const kp = face(0, 0, 100).keypoints;
    const placement = computeFacePlacement(kp, image);
    const m = placementToMatrix(placement);
    const size = FACE_SPRITE.size;

    const mid = apply(m, placement.eyeMid.x, placement.eyeMid.y);
    expect(mid.x).toBeCloseTo(FACE_SPRITE.eyeMidX * size, 5);
    expect(mid.y).toBeCloseTo(FACE_SPRITE.eyeMidY * size, 5);

    const a = apply(m, 0.4 * image.width, 0.4 * image.height);
    const b = apply(m, 0.6 * image.width, 0.4 * image.height);
    expect(a.y).toBeCloseTo(b.y, 5);
    expect(b.x - a.x).toBeCloseTo(FACE_SPRITE.eyeDistance * size, 5);
  });

  it("straightens a tilted head", () => {
    const kp = face(0, 0, 100).keypoints;
    // Tilt the eye line 20 degrees clockwise around the midpoint.
    const angle = (20 * Math.PI) / 180;
    const half = 0.1 * image.width;
    const mid = { x: 0.5 * image.width, y: 0.4 * image.height };
    const dx = Math.cos(angle) * half;
    const dy = Math.sin(angle) * half;
    const tilted = {
      ...kp,
      rightEye: { x: (mid.x - dx) / image.width, y: (mid.y - dy) / image.height },
      leftEye: { x: (mid.x + dx) / image.width, y: (mid.y + dy) / image.height },
    };
    const placement = computeFacePlacement(tilted, image);
    expect(placement.rollRad).toBeCloseTo(angle, 5);

    const m = placementToMatrix(placement);
    const a = apply(m, mid.x - dx, mid.y - dy);
    const b = apply(m, mid.x + dx, mid.y + dy);
    expect(a.y).toBeCloseTo(b.y, 4);
  });

  it("copes with the detector's eye labels being either way round", () => {
    const kp = face(0, 0, 100).keypoints;
    const swapped = { ...kp, rightEye: kp.leftEye, leftEye: kp.rightEye };
    expect(computeFacePlacement(swapped, image)).toEqual(computeFacePlacement(kp, image));
  });

  it("rejects eyes that are on top of each other", () => {
    const kp = face(0, 0, 100).keypoints;
    const bad = { ...kp, leftEye: kp.rightEye };
    expect(() => computeFacePlacement(bad, image)).toThrow();
  });
});
