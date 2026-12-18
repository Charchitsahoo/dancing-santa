import type { BackgroundId, DanceId } from "./dance";
import type { FaceAdjustment } from "./face";

/** Everything needed to render one video. Serializable, so it can be posted to a Web Worker. */
export interface CompositionSettings {
  danceId: DanceId;
  backgroundId: BackgroundId;
  faceAdjustment: FaceAdjustment;
}

export type RenderStage = "preparing" | "rendering" | "encoding" | "finalizing";

export interface RenderProgress {
  stage: RenderStage;
  /** 0..1 across the whole job. */
  progress: number;
}

export interface RenderedVideo {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  durationSec: number;
  /** False when this browser can't encode audio, so the video is silent. */
  hasAudio: boolean;
}

export interface GenerateVideoInput {
  composition: CompositionSettings;
  /** The prepared, masked face image (see Phase 3). */
  faceSprite: ImageBitmap;
  /** The person's skin tone, from the same step. */
  skinTone: string;
}

export interface GenerateVideoOptions {
  signal?: AbortSignal;
  onProgress?: (progress: RenderProgress) => void;
}

/**
 * The seam for swapping how videos are produced.
 * Phase 5 implements a local in-browser provider; an AI video API can implement the same
 * interface later without touching the UI.
 */
export interface VideoGenerationProvider {
  readonly id: string;
  generate(input: GenerateVideoInput, options?: GenerateVideoOptions): Promise<RenderedVideo>;
}
