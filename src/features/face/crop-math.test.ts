import { describe, expect, it } from "vitest";
import { FACE_SPRITE } from "@/config/face";
import type { DetectedFace, FaceKeypoints } from "@/types/face";
import { computeFacePlacement } from "./alignment";
import {
  areaToPixels,
  cropAreaForFace,
  cropForFace,
  faceUprightRotation,
  cropMatrix,
  cropOutputSize,
  defaultCropArea,
  guideFace,
  normalizeRotation,
  pickFaceInCrop,
  rotatedBounds,
} from "./crop-math";

const kp = (cx: number, cy: number, eye: number): FaceKeypoints => ({
  rightEye: { x: cx + eye / 2, y: cy },
  leftEye: { x: cx - eye / 2, y: cy },
  noseTip: { x: cx, y: cy + 0.05 },
  mouth: { x: cx, y: cy + 0.1 },
  rightEarTragion: { x: cx + 0.1, y: cy },
  leftEarTragion: { x: cx - 0.1, y: cy },
});
const face = (cx: number, cy: number, eye: number, size: { width: number; height: number }): DetectedFace => ({
  box: { x: (cx - eye) * size.width, y: (cy - eye) * size.height, width: eye * 2.1 * size.width, height: eye * 2.4 * size.width },
  keypoints: kp(cx, cy, eye),
  score: 0.95,
});

describe("rotatedBounds", () => {
  it("is unchanged at 0 and swaps sides at 90 degrees", () => {
    expect(rotatedBounds(400, 200, 0)).toEqual({ width: 400, height: 200 });
    const b = rotatedBounds(400, 200, 90);
    expect(b.width).toBeCloseTo(200);
    expect(b.height).toBeCloseTo(400);
  });
  it("grows for a tilt", () => {
    const b = rotatedBounds(400, 400, 45);
    expect(b.width).toBeCloseTo(400 * Math.SQRT2);
  });
});

describe("cropAreaForFace", () => {
  const image = { width: 1000, height: 800 };
  it("puts the eyes on the guide's eye line", () => {
    const f = face(0.5, 0.4, 0.06, image);
    const area = cropAreaForFace(f, image);
    const px = areaToPixels(area, image);
    expect(px.width).toBeCloseTo(px.height);
    // eye distance = 60px -> frame 200px
    expect(px.width).toBeCloseTo(200, 0);
    const eyeMidX = (f.keypoints.rightEye.x + f.keypoints.leftEye.x) / 2 * image.width;
    const eyeMidY = f.keypoints.rightEye.y * image.height;
    expect((eyeMidX - px.x) / px.width).toBeCloseTo(0.5, 2);
    expect((eyeMidY - px.y) / px.height).toBeCloseTo(FACE_SPRITE.eyeMidY, 2);
  });
  it("slides back inside the photo for a face near the edge", () => {
    const image2 = { width: 1000, height: 800 };
    const area = cropAreaForFace(face(0.04, 0.05, 0.05, image2), image2);
    expect(area.x).toBeGreaterThanOrEqual(0);
    expect(area.y).toBeGreaterThanOrEqual(0);
    expect(area.x + area.width).toBeLessThanOrEqual(100.0001);
  });
  it("never asks for more than the photo holds", () => {
    const area = cropAreaForFace(face(0.5, 0.5, 0.4, image), image);
    const px = areaToPixels(area, image);
    expect(px.width).toBeLessThanOrEqual(800.0001);
  });
  it("falls back to the box when the eyes make no sense", () => {
    const f = face(0.5, 0.5, 0.06, image);
    f.keypoints = kp(0.5, 0.5, 0.0001);
    const area = cropAreaForFace(f, image);
    expect(areaToPixels(area, image).width).toBeCloseTo(f.box.width / 0.5, 0);
  });
});

describe("defaultCropArea", () => {
  it("is the biggest square, higher up on portraits", () => {
    const land = areaToPixels(defaultCropArea({ width: 1200, height: 800 }), { width: 1200, height: 800 });
    expect(land.width).toBeCloseTo(800);
    expect(land.x).toBeCloseTo(200);
    const port = areaToPixels(defaultCropArea({ width: 800, height: 1200 }), { width: 800, height: 1200 });
    expect(port.y).toBeCloseTo(100);
  });
});

describe("cropMatrix", () => {
  const image = { width: 400, height: 300 };
  const apply = (m: readonly number[], x: number, y: number) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });

  it("without rotation, maps the crop's corner to the origin and its far corner to the far corner", () => {
    const area = { x: 100, y: 50, width: 200, height: 200 };
    const m = cropMatrix(image, 0, area, 400);
    expect(apply(m, 100, 50)).toEqual({ x: 0, y: 0 });
    const far = apply(m, 300, 250);
    expect(far.x).toBeCloseTo(400);
    expect(far.y).toBeCloseTo(400);
  });

  it("with rotation, the photo's centre stays at the centre of the rotated box", () => {
    const rot = 30;
    const b = rotatedBounds(image.width, image.height, rot);
    const area = { x: 0, y: 0, width: b.width, height: b.height };
    const m = cropMatrix(image, rot, area, 1);
    const c = apply(m, 200, 150);
    expect(c.x).toBeCloseTo(0.5);
    expect(c.y).toBeCloseTo(0.5);
  });

  it("a quarter turn clockwise sends the photo's top-left corner to the top-right", () => {
    const b = rotatedBounds(image.width, image.height, 90);
    const m = cropMatrix(image, 90, { x: 0, y: 0, width: b.width, height: b.height }, b.width);
    const p = apply(m, 0, 0);
    expect(p.x).toBeCloseTo(b.width);
    expect(p.y).toBeCloseTo(0);
  });
});

describe("pickFaceInCrop", () => {
  const size = 600;
  const sq = { width: size, height: size };
  it("takes the face nearest the guide", () => {
    const centre = face(0.5, 0.48, 0.09, sq);
    const edge = face(0.9, 0.5, 0.09, sq);
    expect(pickFaceInCrop([edge, centre], size)).toBe(centre);
  });
  it("ignores faces that are off to the side, tiny, or unsure", () => {
    expect(pickFaceInCrop([face(0.95, 0.5, 0.09, sq)], size)).toBeNull();
    expect(pickFaceInCrop([face(0.5, 0.5, 0.02, sq)], size)).toBeNull();
    expect(pickFaceInCrop([{ ...face(0.5, 0.5, 0.09, sq), score: 0.3 }], size)).toBeNull();
    expect(pickFaceInCrop([], size)).toBeNull();
  });
});

describe("guideFace", () => {
  it("lines up with the sprite exactly: placement is an identity-sized, level face", () => {
    const placement = computeFacePlacement(guideFace(600).keypoints, { width: 600, height: 600 }, 600);
    expect(placement.rollRad).toBeCloseTo(0);
    expect(placement.scale).toBeCloseTo(1);
    expect(placement.eyeMid.x).toBeCloseTo(300);
    expect(placement.eyeMid.y).toBeCloseTo(FACE_SPRITE.eyeMidY * 600);
  });
});

describe("small helpers", () => {
  it("keeps the output between 256 and 768", () => {
    expect(cropOutputSize(100)).toBe(256);
    expect(cropOutputSize(500)).toBe(500);
    expect(cropOutputSize(3000)).toBe(768);
  });
  it("wraps rotation", () => {
    expect(normalizeRotation(190)).toBe(-170);
    expect(normalizeRotation(-190)).toBe(170);
    expect(normalizeRotation(180)).toBe(180);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(90)).toBe(90);
  });
});

describe("turned photos", () => {
  // An upright face in a 1000x800 photo, then the whole photo turned clockwise by `deg` into its bounding box.
  const original = { width: 1000, height: 800 };
  const eyes = { r: { x: 560, y: 300 }, l: { x: 440, y: 300 }, nose: { x: 500, y: 345 }, mouth: { x: 500, y: 380 } };
  function turned(deg: number) {
    const b = rotatedBounds(original.width, original.height, deg);
    const t = (deg * Math.PI) / 180;
    const map = (p: { x: number; y: number }) => {
      const dx = p.x - original.width / 2;
      const dy = p.y - original.height / 2;
      return { x: (Math.cos(t) * dx - Math.sin(t) * dy + b.width / 2) / b.width, y: (Math.sin(t) * dx + Math.cos(t) * dy + b.height / 2) / b.height };
    };
    const keypoints: FaceKeypoints = {
      rightEye: map(eyes.r),
      leftEye: map(eyes.l),
      noseTip: map(eyes.nose),
      mouth: map(eyes.mouth),
      rightEarTragion: map({ x: 620, y: 320 }),
      leftEarTragion: map({ x: 380, y: 320 }),
    };
    const face: DetectedFace = { box: { x: 0.3 * b.width, y: 0.2 * b.height, width: 0.25 * b.width, height: 0.3 * b.height }, keypoints, score: 0.95 };
    return { face, image: b };
  }

  it.each([30, -40, 90, -90, 180, 135])("finds how to stand a face up after the photo was turned %i degrees", (deg) => {
    const { face, image } = turned(deg);
    const fix = faceUprightRotation(face, image);
    // Turning back by `fix` undoes the `deg` the photo was turned (angles wrap around at 360).
    expect(Math.abs(normalizeRotation(fix + deg))).toBeLessThanOrEqual(1);
  });

  it("is not thrown off by a mouth that sits off to one side (a smile, a turned head)", () => {
    const { face, image } = turned(90);
    const skewed: DetectedFace = {
      ...face,
      keypoints: { ...face.keypoints, mouth: { x: face.keypoints.mouth.x - 0.04, y: face.keypoints.mouth.y + 0.06 } },
    };
    expect(faceUprightRotation(skewed, image)).toBe(-90);
  });

  it("leaves a nearly upright face alone", () => {
    const { face, image } = turned(4);
    expect(faceUprightRotation(face, image)).toBe(0);
  });

  it("frames a sideways face on the guide once the photo is turned upright", () => {
    const { face, image } = turned(90);
    const crop = cropForFace(face, image, 0);
    expect(crop.rotation).toBe(-90);
    const bounds = rotatedBounds(image.width, image.height, crop.rotation);
    const px = areaToPixels(crop.area, bounds);
    expect(px.width).toBeCloseTo(px.height);
    expect(px.width).toBeCloseTo(120 / FACE_SPRITE.eyeDistance, 0); // eye distance was 120px
    // Where the eye midpoint ends up inside the frame: 50% across, 42% down.
    const t = (crop.rotation * Math.PI) / 180;
    const mid = { x: (face.keypoints.rightEye.x + face.keypoints.leftEye.x) / 2 * image.width - image.width / 2, y: (face.keypoints.rightEye.y + face.keypoints.leftEye.y) / 2 * image.height - image.height / 2 };
    const placed = { x: Math.cos(t) * mid.x - Math.sin(t) * mid.y + bounds.width / 2, y: Math.sin(t) * mid.x + Math.cos(t) * mid.y + bounds.height / 2 };
    expect((placed.x - px.x) / px.width).toBeCloseTo(0.5, 1);
    expect((placed.y - px.y) / px.height).toBeCloseTo(FACE_SPRITE.eyeMidY, 1);
  });
});
