import { FACE_SPRITE } from "@/config/face";
import { AppError } from "@/lib/errors";
import type { DetectedFace } from "@/types/face";
import { computeFacePlacement, placementToMatrix } from "./alignment";

/**
 * Cuts the face out of the photo as a square, upright sprite with soft edges.
 * Returns an ImageBitmap, which can be drawn quickly and sent to a Web Worker without copying.
 */
export function createFaceSprite(source: ImageBitmap, face: DetectedFace): ImageBitmap {
  const size = FACE_SPRITE.size;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AppError("BROWSER_UNSUPPORTED");

  const placement = computeFacePlacement(face.keypoints, source);
  const [a, b, c, d, e, f] = placementToMatrix(placement);

  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(source, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Keep only a feathered ellipse: destination-in erases everything the gradient doesn't cover.
  const { cx, cy, rx, ry, feather } = FACE_SPRITE.mask;
  ctx.globalCompositeOperation = "destination-in";
  ctx.translate(cx * size, cy * size);
  ctx.scale(rx * size, ry * size);
  const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(1 - feather, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(-1, -1, 2, 2);

  return canvas.transferToImageBitmap();
}
