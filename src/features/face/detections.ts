import { FACE_DETECTION } from "@/config/face";
import type { DetectedFace, FaceDetectionResult, FaceKeypoints } from "@/types/face";

/** The parts of a MediaPipe `Detection` we read. Structural, so tests need no MediaPipe. */
export interface RawDetection {
  categories: ReadonlyArray<{ score: number }>;
  boundingBox?: { originX: number; originY: number; width: number; height: number };
  /** Normalised 0..1. BlazeFace order: right eye, left eye, nose, mouth, right ear, left ear. */
  keypoints: ReadonlyArray<{ x: number; y: number }>;
}

/** Converts one raw detection, or returns null if it's missing something we rely on. */
export function toDetectedFace(raw: RawDetection): DetectedFace | null {
  const box = raw.boundingBox;
  const score = raw.categories[0]?.score;
  if (!box || score === undefined || raw.keypoints.length < 6) return null;
  if (box.width <= 0 || box.height <= 0) return null;

  const [rightEye, leftEye, noseTip, mouth, rightEarTragion, leftEarTragion] = raw.keypoints;
  const keypoints: FaceKeypoints = {
    rightEye: { x: rightEye.x, y: rightEye.y },
    leftEye: { x: leftEye.x, y: leftEye.y },
    noseTip: { x: noseTip.x, y: noseTip.y },
    mouth: { x: mouth.x, y: mouth.y },
    rightEarTragion: { x: rightEarTragion.x, y: rightEarTragion.y },
    leftEarTragion: { x: leftEarTragion.x, y: leftEarTragion.y },
  };

  return {
    box: { x: box.originX, y: box.originY, width: box.width, height: box.height },
    keypoints,
    score,
  };
}

const area = (f: DetectedFace) => f.box.width * f.box.height;

/**
 * Decides whether a photo has no face, one face, or several people.
 * For "multiple", `faces[0]` is always the largest, so callers can offer "use the biggest".
 */
export function classifyDetections(faces: readonly DetectedFace[]): FaceDetectionResult {
  const confident = faces.filter((f) => f.score >= FACE_DETECTION.minConfidence);
  if (confident.length === 0) return { status: "none" };

  const sorted = [...confident].sort((a, b) => area(b) - area(a));
  const [main, ...rest] = sorted;
  const others = rest.filter(
    (f) =>
      f.score >= FACE_DETECTION.otherFaceMinScore &&
      area(f) >= area(main) * FACE_DETECTION.otherFaceMinAreaRatio,
  );

  return others.length > 0
    ? { status: "multiple", faces: [main, ...others] }
    : { status: "ok", face: main };
}
