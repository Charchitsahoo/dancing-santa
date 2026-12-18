import { ARM_LEFT, ARM_RIGHT, COAT, COLLAR, LEG_LEFT, LEG_RIGHT, type Shape } from "./art";
import type { Ctx2D } from "./ctx";
import { drawShapes } from "./draw-shapes";

/**
 * Santa's parts are rigid: they move and turn but never change shape. So each part is painted
 * once into a small canvas (fur, gradients and all) and every frame just stamps those canvases at
 * the right angle. That makes a frame cost the same however detailed the artwork is.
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
  legL: Sprite;
  legR: Sprite;
  armL: Sprite;
  armR: Sprite;
  /** Coat and collar. */
  body: Sprite;
  head: Sprite;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Boxes in art units. Each one has a few units of margin around its part so nothing is cut off. */
export const PART_BOXES = {
  legL: { x: 92, y: 292, w: 82, h: 100 },
  legR: { x: 146, y: 292, w: 82, h: 100 },
  armL: { x: 36, y: 182, w: 96, h: 100 },
  armR: { x: 188, y: 182, w: 96, h: 100 },
  body: { x: 80, y: 156, w: 160, h: 170 },
  head: { x: 94, y: 6, w: 164, h: 218 },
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

/** Everything except the head, which depends on the person's face. */
export function paintBodySprites(pixelsPerUnit: number): Omit<SantaSprites, "head"> {
  return {
    legL: paintSprite(PART_BOXES.legL, pixelsPerUnit, parts(LEG_LEFT)),
    legR: paintSprite(PART_BOXES.legR, pixelsPerUnit, parts(LEG_RIGHT)),
    armL: paintSprite(PART_BOXES.armL, pixelsPerUnit, parts(ARM_LEFT)),
    armR: paintSprite(PART_BOXES.armR, pixelsPerUnit, parts(ARM_RIGHT)),
    body: paintSprite(PART_BOXES.body, pixelsPerUnit, (ctx) => {
      drawShapes(ctx, COAT);
      drawShapes(ctx, COLLAR);
    }),
  };
}

export function drawSprite(ctx: Ctx2D, sprite: Sprite): void {
  ctx.drawImage(sprite.canvas, sprite.x, sprite.y, sprite.w, sprite.h);
}
