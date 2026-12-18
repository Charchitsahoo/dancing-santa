import { UPLOAD_LIMITS } from "@/config/limits";
import { AppError } from "@/lib/errors";
import type { ImageSize } from "@/types/media";

/** Fits (width, height) inside `longEdge` on its longest side, never upscaling. */
export function computeScaledSize(
  width: number,
  height: number,
  longEdge: number,
): ImageSize & { scale: number } {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale), scale };
}

/**
 * Decodes a validated image file into a bitmap, upright and downscaled.
 *
 * - `imageOrientation: "from-image"` applies the EXIF rotation, so phone photos aren't sideways.
 * - Decoding happens off the main thread inside the browser.
 * - Downscaling to a working size keeps detection fast and memory low on phones.
 */
export async function decodeImage(file: Blob, longEdge: number = UPLOAD_LIMITS.workingLongEdge): Promise<ImageBitmap> {
  let full: ImageBitmap;
  try {
    full = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (cause) {
    throw new AppError("FILE_UNREADABLE", { cause });
  }

  if (Math.min(full.width, full.height) < UPLOAD_LIMITS.minDimension) {
    full.close();
    throw new AppError("IMAGE_TOO_SMALL");
  }

  const target = computeScaledSize(full.width, full.height, longEdge);
  if (target.scale === 1) return full;

  try {
    return await createImageBitmap(full, {
      resizeWidth: target.width,
      resizeHeight: target.height,
      resizeQuality: "high",
    });
  } catch (cause) {
    throw new AppError("FILE_UNREADABLE", { cause });
  } finally {
    full.close();
  }
}
