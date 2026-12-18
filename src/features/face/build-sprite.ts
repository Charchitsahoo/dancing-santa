import type { DetectedFace } from "@/types/face";
import { renderCrop } from "./crop-image";
import { guideFace, pickFaceInCrop, type CropSettings } from "./crop-math";
import { detectFaces } from "./detector";
import { estimateSkinTone } from "./skin-tone";
import { createFaceSprite } from "./sprite";

export interface CropResult {
  /** The user's crop as its own image. This, not the original photo, feeds the sprite. */
  cropped: ImageBitmap;
  face: DetectedFace;
  sprite: ImageBitmap;
  skinTone: string;
  /** True if the detector refined the alignment inside the crop; false if the guide was trusted. */
  detected: boolean;
}

/**
 * Second half of the pipeline: crop first, then build the face sprite from the *cropped* image.
 * The detector is only a helper here: it levels a tilted head and tightens the alignment when it
 * finds a face where the guide says one should be. If it doesn't (or is switched off), the guide's
 * own geometry is used, so a hand-made crop always works.
 */
export async function buildSpriteFromCrop(
  source: ImageBitmap,
  settings: CropSettings,
  useDetector: boolean,
): Promise<CropResult> {
  const cropped = renderCrop(source, settings);
  try {
    let face: DetectedFace | null = null;
    if (useDetector) {
      try {
        face = pickFaceInCrop(await detectFaces(cropped), cropped.width);
      } catch {
        face = null;
      }
    }
    const sprite = createFaceSprite(cropped, face ?? guideFace(cropped.width));
    return { cropped, face: face ?? guideFace(cropped.width), sprite, skinTone: estimateSkinTone(sprite), detected: face !== null };
  } catch (error) {
    cropped.close();
    throw error;
  }
}
