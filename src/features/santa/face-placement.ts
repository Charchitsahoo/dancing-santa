import { FACE_SPRITE } from "@/config/face";
import type { FaceAdjustment } from "@/types/face";
import { HEAD } from "./art";

export interface FaceDrawTransform {
  /** Where the eyes' midpoint goes, in head (art) coordinates. */
  x: number;
  y: number;
  rotationRad: number;
  /** Sprite pixels to art units. */
  scale: number;
}

/**
 * Where and how big to draw the face sprite on Santa's head.
 * With no adjustment the sprite's eyes land exactly on Santa's eye line, `HEAD.eyeDistance` apart.
 * The user's corrections are relative to that, so "reset" is always all zeros and scale 1.
 */
export function faceDrawTransform(adjustment: FaceAdjustment, spriteSize: number = FACE_SPRITE.size): FaceDrawTransform {
  const base = HEAD.eyeDistance / (FACE_SPRITE.eyeDistance * spriteSize);
  return {
    x: HEAD.eyeMid.x + adjustment.offsetX * HEAD.width,
    y: HEAD.eyeMid.y + adjustment.offsetY * HEAD.width,
    rotationRad: (adjustment.rotationDeg * Math.PI) / 180,
    scale: base * adjustment.scale,
  };
}

/** Allowed ranges for the customization sliders. */
export const ADJUSTMENT_LIMITS = {
  offsetX: { min: -0.25, max: 0.25, step: 0.01 },
  offsetY: { min: -0.25, max: 0.25, step: 0.01 },
  scale: { min: 0.7, max: 1.4, step: 0.01 },
  rotationDeg: { min: -30, max: 30, step: 1 },
} as const;
