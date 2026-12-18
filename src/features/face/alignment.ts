import { FACE_SPRITE } from "@/config/face";
import { AppError } from "@/lib/errors";
import type { FaceKeypoints } from "@/types/face";
import type { ImageSize } from "@/types/media";

export interface FacePlacement {
  /** How far the head is rolled in the photo, in radians. Positive = clockwise on screen. */
  rollRad: number;
  /** Source pixels to sprite pixels. */
  scale: number;
  /** Midpoint between the eyes, in source pixels. */
  eyeMid: { x: number; y: number };
  /** Distance between the eyes, in source pixels. */
  eyeDistance: number;
}

/** A 2D affine transform in the order canvas `setTransform(a, b, c, d, e, f)` takes. */
export type AffineMatrix = readonly [number, number, number, number, number, number];

/**
 * Works out how to turn the photo so the face is upright, the right size and in the right spot.
 * The eyes are used instead of the bounding box: they are steadier, and they give the head tilt.
 */
export function computeFacePlacement(
  keypoints: FaceKeypoints,
  image: ImageSize,
  spriteSize: number = FACE_SPRITE.size,
): FacePlacement {
  const toPx = (p: { x: number; y: number }) => ({ x: p.x * image.width, y: p.y * image.height });
  // Left-to-right on screen, whichever eye the detector calls "right".
  const [a, b] = [toPx(keypoints.rightEye), toPx(keypoints.leftEye)].sort((p, q) => p.x - q.x);

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const eyeDistance = Math.hypot(dx, dy);
  if (!Number.isFinite(eyeDistance) || eyeDistance < 4) throw new AppError("NO_FACE");

  return {
    rollRad: Math.atan2(dy, dx),
    scale: (FACE_SPRITE.eyeDistance * spriteSize) / eyeDistance,
    eyeMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    eyeDistance,
  };
}

/** Matrix that maps source-photo pixels to sprite pixels: un-roll, scale, move the eyes into place. */
export function placementToMatrix(
  placement: FacePlacement,
  spriteSize: number = FACE_SPRITE.size,
): AffineMatrix {
  const { rollRad, scale, eyeMid } = placement;
  const cos = Math.cos(-rollRad);
  const sin = Math.sin(-rollRad);
  const tx = FACE_SPRITE.eyeMidX * spriteSize;
  const ty = FACE_SPRITE.eyeMidY * spriteSize;
  return [
    scale * cos,
    scale * sin,
    -scale * sin,
    scale * cos,
    tx - scale * (cos * eyeMid.x - sin * eyeMid.y),
    ty - scale * (sin * eyeMid.x + cos * eyeMid.y),
  ];
}
