import type { FaceDetector } from "@mediapipe/tasks-vision";
import { FACE_ASSETS, FACE_DETECTION } from "@/config/face";
import { withTimeout } from "@/lib/async";
import { AppError } from "@/lib/errors";
import type { DetectedFace } from "@/types/face";
import { toDetectedFace } from "./detections";
import { mapTileFace, mergeFaces, planTiles } from "./tiling";

let detectorPromise: Promise<FaceDetector> | null = null;

/**
 * Loads MediaPipe once and reuses it. The library is imported dynamically, so none of it
 * (about 150 KB of JavaScript plus the 15 MB WebAssembly file) is downloaded until needed.
 * A failed or timed-out load is forgotten, so "Try again" really tries again.
 */
export function getFaceDetector(): Promise<FaceDetector> {
  if (!detectorPromise) {
    detectorPromise = withTimeout(
      createDetector(),
      FACE_DETECTION.modelLoadTimeoutMs,
      () => new AppError("FACE_MODEL_LOAD_FAILED"),
    ).catch((cause: unknown) => {
      detectorPromise = null;
      throw cause instanceof AppError ? cause : new AppError("FACE_MODEL_LOAD_FAILED", { cause });
    });
  }
  return detectorPromise;
}

/** Starts loading in the background. Errors are ignored here and surface when detection runs. */
export function preloadFaceDetector(): void {
  getFaceDetector().catch(() => {});
}

async function createDetector(): Promise<FaceDetector> {
  const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(FACE_ASSETS.wasmBasePath);
  return FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: FACE_ASSETS.modelPath, delegate: "CPU" },
    runningMode: "IMAGE",
    minDetectionConfidence: FACE_DETECTION.minConfidence,
  });
}

/** Finds faces in an already-decoded bitmap. Coordinates are in that bitmap's pixels. */
export async function detectFaces(bitmap: ImageBitmap): Promise<DetectedFace[]> {
  const detector = await getFaceDetector();
  try {
    const { detections } = detector.detect(bitmap);
    return detections.map(toDetectedFace).filter((f): f is DetectedFace => f !== null);
  } catch (cause) {
    throw new AppError("DETECTION_FAILED", { cause });
  }
}

/**
 * Like `detectFaces`, but if the first pass finds nothing it also scans overlapping zoomed-in
 * tiles. Small faces (full-body shots, group photos) are missed by a single pass.
 * The extra passes only run when needed, so a normal selfie costs one detection.
 */
export async function detectFacesThorough(bitmap: ImageBitmap): Promise<DetectedFace[]> {
  const first = await detectFaces(bitmap);
  if (first.length > 0) return first;

  const image = { width: bitmap.width, height: bitmap.height };
  const found: DetectedFace[] = [];
  for (const tile of planTiles(image)) {
    const crop = await createImageBitmap(bitmap, tile.x, tile.y, tile.size, tile.size);
    try {
      for (const face of await detectFaces(crop)) {
        if (face.score < FACE_DETECTION.tiledMinScore) continue;
        const mapped = mapTileFace(face, tile, image);
        if (mapped) found.push(mapped);
      }
    } finally {
      crop.close();
    }
  }
  return mergeFaces(found);
}
