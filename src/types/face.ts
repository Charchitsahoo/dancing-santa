/** A point in normalized image coordinates (0..1 on both axes). */
export interface NormalizedPoint {
  x: number;
  y: number;
}

/** A box in source-image pixels. */
export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The six landmarks BlazeFace returns, in normalized coordinates. */
export interface FaceKeypoints {
  rightEye: NormalizedPoint;
  leftEye: NormalizedPoint;
  noseTip: NormalizedPoint;
  mouth: NormalizedPoint;
  rightEarTragion: NormalizedPoint;
  leftEarTragion: NormalizedPoint;
}

export interface DetectedFace {
  box: PixelBox;
  keypoints: FaceKeypoints;
  /** Detector confidence, 0..1. */
  score: number;
}

/** Detection outcome. "none" and "multiple" are normal outcomes, not exceptions. */
export type FaceDetectionResult =
  | { status: "ok"; face: DetectedFace }
  | { status: "none" }
  | { status: "multiple"; faces: DetectedFace[] };

/**
 * Manual corrections the user applies on the customization page.
 * All values are relative to the automatic placement, so "no correction" is all zeros / scale 1.
 */
export interface FaceAdjustment {
  /** Horizontal shift as a fraction of head width. */
  offsetX: number;
  /** Vertical shift as a fraction of head height. */
  offsetY: number;
  /** Multiplier on the automatic size. */
  scale: number;
  /** Extra rotation in degrees. */
  rotationDeg: number;
}

export const NEUTRAL_FACE_ADJUSTMENT: FaceAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotationDeg: 0,
};
