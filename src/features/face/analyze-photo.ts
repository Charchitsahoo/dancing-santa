import { FACE_DETECTION } from "@/config/face";
import { throwIfAborted, withTimeout } from "@/lib/async";
import { AppError, toAppErrorCode, type AppErrorCode } from "@/lib/errors";
import type { DetectedFace } from "@/types/face";
import type { ImageSize } from "@/types/media";
import { decodeImage } from "./decode-image";
import { classifyDetections } from "./detections";
import { detectFacesThorough, getFaceDetector } from "./detector";
import { estimateSkinTone } from "./skin-tone";
import { createFaceSprite } from "./sprite";

export type AnalysisStage = "decoding" | "loading-model" | "detecting" | "cutting-out";

export type AnalysisOutcome =
  | { status: "ready"; bitmap: ImageBitmap; face: DetectedFace; sprite: ImageBitmap; skinTone: string; imageSize: ImageSize }
  | {
      status: "failed";
      code: AppErrorCode;
      imageSize: ImageSize | null;
      /** All people found, largest first. Only set for MULTIPLE_FACES. */
      faces: DetectedFace[];
      /** Kept for MULTIPLE_FACES so the caller can offer "use the largest face". */
      bitmap: ImageBitmap | null;
    };

interface AnalyzeOptions {
  signal?: AbortSignal;
  onStage?: (stage: AnalysisStage) => void;
}

/**
 * The whole photo pipeline: decode, find the face, cut it out.
 * Expects a file that already passed `validateImageFile`.
 *
 * Normal problems (no face, several faces, unreadable file) come back as `status: "failed"`
 * with a code. Only cancellation throws (an AbortError); the caller simply ignores it.
 */
export async function analyzePhoto(file: File, options: AnalyzeOptions = {}): Promise<AnalysisOutcome> {
  const { signal, onStage } = options;
  let bitmap: ImageBitmap | null = null;
  let imageSize: ImageSize | null = null;

  try {
    onStage?.("decoding");
    bitmap = await withTimeout(decodeImage(file), FACE_DETECTION.decodeTimeoutMs, () => new AppError("FILE_UNREADABLE"));
    imageSize = { width: bitmap.width, height: bitmap.height };
    throwIfAborted(signal);

    onStage?.("loading-model");
    await getFaceDetector();
    throwIfAborted(signal);

    onStage?.("detecting");
    const result = classifyDetections(await detectFacesThorough(bitmap));
    throwIfAborted(signal);

    if (result.status === "none") {
      bitmap.close();
      return { status: "failed", code: "NO_FACE", imageSize, faces: [], bitmap: null };
    }
    if (result.status === "multiple") {
      return { status: "failed", code: "MULTIPLE_FACES", imageSize, faces: result.faces, bitmap };
    }

    onStage?.("cutting-out");
    const sprite = createFaceSprite(bitmap, result.face);
    throwIfAborted(signal);
    return { status: "ready", bitmap, face: result.face, sprite, skinTone: estimateSkinTone(sprite), imageSize };
  } catch (error) {
    bitmap?.close();
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return { status: "failed", code: toAppErrorCode(error, "DETECTION_FAILED"), imageSize, faces: [], bitmap: null };
  }
}
