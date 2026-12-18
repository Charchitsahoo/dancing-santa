import { AppError } from "@/lib/errors";
import { areaToPixels, cropMatrix, cropOutputSize, rotatedBounds, type CropSettings } from "./crop-math";

/**
 * Cuts the user's chosen square out of the (possibly turned) photo and returns it as its own image.
 * This is the "actual cropped image" the rest of the pipeline works from.
 */
export function renderCrop(source: ImageBitmap, settings: CropSettings): ImageBitmap {
  const bounds = rotatedBounds(source.width, source.height, settings.rotation);
  const px = areaToPixels(settings.area, bounds);
  if (!(px.width > 1 && px.height > 1)) throw new AppError("DETECTION_FAILED");

  const size = cropOutputSize(px.width);
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AppError("BROWSER_UNSUPPORTED");

  const [a, b, c, d, e, f] = cropMatrix({ width: source.width, height: source.height }, settings.rotation, px, size);
  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  return canvas.transferToImageBitmap();
}
