import type { Ctx2D } from "./ctx";
import { FACE_SPRITE } from "@/config/face";
import type { FaceAdjustment } from "@/types/face";
import {
  ARM_LEFT,
  ARM_RIGHT,
  BEARD,
  CARTOON_FACE,
  CARTOON_MUSTACHE,
  COAT,
  COLLAR,
  FACE_SHADE,
  HAT,
  HEAD_SKIN,
  LEG_LEFT,
  LEG_RIGHT,
  PIVOTS,
  SHADOW,
  TEMPLE_HAIR,
} from "./art";
import { drawShape, drawShapes } from "./draw-shapes";
import { faceDrawTransform } from "./face-placement";
import { drawSprite, type SantaSprites } from "./sprites";
import type { Pose } from "./pose";

export interface SantaFace {
  /** Upright, feathered face cut-out from Phase 3. */
  sprite: ImageBitmap;
  adjustment: FaceAdjustment;
  /** Colour behind the sprite; the person's own skin tone. */
  skinTone: string;
}

const DEG = Math.PI / 180;

/** Rotates around a pivot, in the current coordinate system. */
function rotateAbout(ctx: Ctx2D, deg: number, pivot: { x: number; y: number }) {
  ctx.translate(pivot.x, pivot.y);
  ctx.rotate(deg * DEG);
  ctx.translate(-pivot.x, -pivot.y);
}

/**
 * Draws Santa in art coordinates (320 x 420, feet near y = 390) for one pose.
 * Same layering and pivots as the SVG on the landing page; with `face` set, the person's face
 * replaces the cartoon one and sits between the head colour and the beard and hat.
 */
export function drawSanta(ctx: Ctx2D, pose: Pose, face?: SantaFace, sprites?: SantaSprites): void {
  // The shadow stays on the floor: it slides with the body but doesn't bob.
  ctx.save();
  ctx.translate(pose.x, 0);
  ctx.globalAlpha *= 1 - Math.min(0.35, Math.abs(pose.y) / 60);
  drawShape(ctx, SHADOW);
  ctx.restore();

  ctx.save();
  ctx.translate(pose.x, pose.y);

  ctx.save();
  rotateAbout(ctx, pose.legL, PIVOTS.hipLeft);
  if (sprites) drawSprite(ctx, sprites.legL);
  else drawShapes(ctx, LEG_LEFT);
  ctx.restore();

  ctx.save();
  rotateAbout(ctx, pose.legR, PIVOTS.hipRight);
  if (sprites) drawSprite(ctx, sprites.legR);
  else drawShapes(ctx, LEG_RIGHT);
  ctx.restore();

  // Torso, arms and head lean together around the hips.
  rotateAbout(ctx, pose.sway, PIVOTS.torso);

  ctx.save();
  rotateAbout(ctx, pose.armL, PIVOTS.shoulderLeft);
  if (sprites) drawSprite(ctx, sprites.armL);
  else drawShapes(ctx, ARM_LEFT);
  ctx.restore();

  ctx.save();
  rotateAbout(ctx, pose.armR, PIVOTS.shoulderRight);
  if (sprites) drawSprite(ctx, sprites.armR);
  else drawShapes(ctx, ARM_RIGHT);
  ctx.restore();

  if (sprites) drawSprite(ctx, sprites.body);
  else {
    drawShapes(ctx, COAT);
    drawShapes(ctx, COLLAR);
  }

  rotateAbout(ctx, pose.headTilt, PIVOTS.head);
  if (sprites) drawSprite(ctx, sprites.head);
  else drawHead(ctx, face);

  ctx.restore();
}

/** The whole head: skin, face (or painted face), shading, hair, beard and hat. */
export function drawHead(ctx: Ctx2D, face?: SantaFace) {
  drawShape(ctx, HEAD_SKIN(face?.skinTone));

  if (face) {
    const t = faceDrawTransform(face.adjustment);
    const size = FACE_SPRITE.size;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rotationRad);
    ctx.scale(t.scale, t.scale);
    // Draw so the sprite's eye midpoint sits on the origin.
    ctx.drawImage(face.sprite, -FACE_SPRITE.eyeMidX * size, -FACE_SPRITE.eyeMidY * size, size, size);
    ctx.restore();
    drawShapes(ctx, FACE_SHADE);
    drawShapes(ctx, TEMPLE_HAIR);
    drawShapes(ctx, BEARD);
  } else {
    drawShapes(ctx, CARTOON_FACE);
    drawShapes(ctx, TEMPLE_HAIR);
    drawShapes(ctx, BEARD);
    drawShapes(ctx, CARTOON_MUSTACHE);
  }
  drawShapes(ctx, HAT);
}
