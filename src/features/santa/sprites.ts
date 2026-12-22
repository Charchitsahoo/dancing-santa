import { BACK_HAIR, BOOT, COAT_BASE, COAT_FRONT, COLLAR, CUFF, HAT_BRIM, HAT_CROWN, type Shape } from "./art";
import type { Ctx2D } from "./ctx";
import { drawShapes } from "./draw-shapes";

/**
 * Each piece of Santa's artwork (fur, gradients and all) is painted once into a small canvas, and
 * every frame just places those canvases. That makes a frame cost the same however detailed the
 * artwork is. Sleeves and trouser legs are the exception: they bend, so draw-santa.ts draws them.
 */

export interface Sprite {
  canvas: OffscreenCanvas;
  /** The part's box in art units. The canvas covers exactly this box. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SantaSprites {
  /** The coat without its front, so the front can slide round when he turns. */
  coat: Sprite;
  /** Fur opening, buckle and buttons. */
  coatFront: Sprite;
  boot: Sprite;
  cuff: Sprite;
  hair: Sprite;
  hat: Sprite;
  brim: Sprite;
  face: Sprite;
  beard: Sprite;
}

/** The pieces that depend on whose face it is. */
export type FaceSprites = Pick<SantaSprites, "face" | "beard">;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Boxes in art units. Each one has a few units of margin around its part so nothing is cut off. */
export const PART_BOXES = {
  coat: { x: 80, y: 156, w: 160, h: 170 },
  coatFront: { x: 134, y: 156, w: 52, h: 170 },
  boot: { x: 146, y: 346, w: 82, h: 46 },
  cuff: { x: 230, y: 222, w: 44, h: 40 },
  hair: { x: 108, y: 74, w: 104, h: 104 },
  hat: { x: 110, y: 6, w: 148, h: 92 },
  brim: { x: 104, y: 70, w: 120, h: 40 },
  face: { x: 112, y: 77, w: 96, h: 96 },
  beard: { x: 94, y: 76, w: 132, h: 148 },
} as const satisfies Record<keyof SantaSprites, Box>;

/**
 * Paints `draw` into a canvas covering `box`, at `pixelsPerUnit` pixels for each art unit.
 * Pass a value above the on-screen scale to keep edges crisp when a part is drawn turned.
 */
export function paintSprite(box: Box, pixelsPerUnit: number, draw: (ctx: Ctx2D) => void): Sprite {
  const canvas = new OffscreenCanvas(Math.ceil(box.w * pixelsPerUnit), Math.ceil(box.h * pixelsPerUnit));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  ctx.scale(canvas.width / box.w, canvas.height / box.h);
  ctx.translate(-box.x, -box.y);
  draw(ctx);
  return { canvas, ...box };
}

const parts = (list: readonly Shape[]) => (ctx: Ctx2D) => drawShapes(ctx, list);

/** Everything except the face and beard, which depend on the photo. */
export function paintBodySprites(pixelsPerUnit: number): Omit<SantaSprites, keyof FaceSprites> {
  const paint = (name: Exclude<keyof SantaSprites, keyof FaceSprites>, list: readonly Shape[]) =>
    paintSprite(PART_BOXES[name], pixelsPerUnit, parts(list));
  return {
    coat: paint("coat", [...COAT_BASE, ...COLLAR]),
    coatFront: paint("coatFront", COAT_FRONT),
    boot: paint("boot", BOOT),
    cuff: paint("cuff", CUFF),
    hair: paint("hair", BACK_HAIR),
    hat: paint("hat", HAT_CROWN),
    brim: paint("brim", HAT_BRIM),
  };
}

export function drawSprite(ctx: Ctx2D, sprite: Sprite): void {
  ctx.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.w, sprite.h);
}
