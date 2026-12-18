import { FACE_DETECTION } from "@/config/face";
import { UPLOAD_LIMITS } from "@/config/limits";
import { throwIfAborted, withTimeout } from "@/lib/async";
import { AppError, toAppErrorCode, type AppErrorCode } from "@/lib/errors";
import type { DetectedFace } from "@/types/face";
import type { ImageSize } from "@/types/media";
import type { AnalysisStage } from "./analyze-photo";
import { computeScaledSize, decodeImage } from "./decode-image";
import { classifyDetections } from "./detections";
import { detectFacesThorough, getFaceDetector } from "./detector";

export type PrepareOutcome =
  | {
      status: "ok";
      /** Sharp, upright copy of the photo. The crop editor and the crop itself work from this. */
      source: ImageBitmap;
      imageSize: ImageSize;
      /** Every confident face, largest first, with boxes in `source` pixels. May be empty. */
      faces: DetectedFace[];
      /** What automatic detection concluded. Never an error: manual cropping is always possible. */
      verdict: "one" | "several" | "none";
      /** False when the face model couldn't load, so detection is skipped from here on. */
      detector: boolean;
    }
  | { status: "failed"; code: AppErrorCode };

interface PrepareOptions {
  signal?: AbortSignal;
  onStage?: (stage: AnalysisStage) => void;
  /** False skips face detection entirely: the person crops by hand. */
  detect?: boolean;
}

/**
 * First half of the photo pipeline: decode the file and look for faces.
 * Unlike a strict "find exactly one face" check, nothing about detection can stop the user:
 * no face, several faces, or a face model that won't load all lead to the crop editor.
 * Only an unreadable or too-small photo fails. Cancellation throws an AbortError.
 */
export async function preparePhoto(file: File, options: PrepareOptions = {}): Promise<PrepareOutcome> {
  const { signal, onStage, detect = true } = options;
  let source: ImageBitmap | null = null;

  try {
    onStage?.("decoding");
    source = await withTimeout(
      decodeImage(file, UPLOAD_LIMITS.cropLongEdge),
      FACE_DETECTION.decodeTimeoutMs,
      () => new AppError("FILE_UNREADABLE"),
    );
    const imageSize = { width: source.width, height: source.height };
    throwIfAborted(signal);

    let faces: DetectedFace[] = [];
    let verdict: "one" | "several" | "none" = "none";
    let detector = true;

    if (!detect) {
      detector = false;
    } else
    try {
      onStage?.("loading-model");
      await getFaceDetector();
      throwIfAborted(signal);

      onStage?.("detecting");
      // Detection runs on a smaller copy (faster, and what the detector was tuned for).
      const small = computeScaledSize(source.width, source.height, UPLOAD_LIMITS.workingLongEdge);
      const work =
        small.scale === 1
          ? source
          : await createImageBitmap(source, { resizeWidth: small.width, resizeHeight: small.height, resizeQuality: "high" });
      try {
        const found = await detectFacesThorough(work);
        const k = source.width / work.width;
        const toSource = (f: DetectedFace): DetectedFace => ({
          ...f,
          box: { x: f.box.x * k, y: f.box.y * k, width: f.box.width * k, height: f.box.height * k },
        });
        const result = classifyDetections(found);
        faces = found
          .filter((f) => f.score >= FACE_DETECTION.minConfidence)
          .map(toSource)
          .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
        verdict = result.status === "ok" ? "one" : result.status === "multiple" ? "several" : "none";
      } finally {
        if (work !== source) work.close();
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      // The model is missing or detection crashed: carry on without it.
      faces = [];
      verdict = "none";
      detector = false;
    }
    throwIfAborted(signal);

    return { status: "ok", source, imageSize, faces, verdict, detector };
  } catch (error) {
    source?.close();
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return { status: "failed", code: toAppErrorCode(error, "FILE_UNREADABLE") };
  }
}
