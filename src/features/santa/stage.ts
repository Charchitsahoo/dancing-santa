import { getDance } from "@/config/dances";
import type { BackgroundId, DanceId } from "@/types/dance";
import { createBackgroundPainter, STAGE, type BackgroundPainter } from "./backgrounds";
import type { Ctx2D } from "./ctx";
import { getPose } from "./dances";
import { drawHead, drawSanta, type SantaFace } from "./draw-santa";
import { PART_BOXES, paintBodySprites, paintSprite, type SantaSprites } from "./sprites";
import { radialGlow } from "./backgrounds/helpers";

export interface StageConfig {
  danceId: DanceId;
  backgroundId: BackgroundId;
  /** Without a face, the cartoon face from the landing page is drawn. */
  face: SantaFace | null;
}

/** Where Santa stands: his feet on the ground line, centred, a little larger than the art box. */
const SANTA = { scale: 1.15, centerX: STAGE.width / 2, feetArtY: 390, feetStageY: 546 } as const;

export const STAGE_ASPECT = STAGE.height / STAGE.width;

export interface StageRenderer {
  /** Output size in pixels. */
  readonly width: number;
  readonly height: number;
  /** Draws the whole scene, `t` seconds into the clip, on a context sized `width` x `height`. */
  render(ctx: Ctx2D, t: number): void;
  setConfig(config: StageConfig): void;
  dispose(): void;
}

function createLayer(width: number, height: number): OffscreenCanvas {
  return new OffscreenCanvas(width, height);
}

/**
 * Composes one frame: background, stage light, dancing Santa wearing the face.
 * Used by the live preview now and by the video encoder in Phase 5, so what you preview is what you get.
 */
export function createStageRenderer(pixelWidth: number, initial: StageConfig): StageRenderer {
  const width = Math.round(pixelWidth);
  const height = Math.round(pixelWidth * STAGE_ASPECT);
  const pxScale = width / STAGE.width;

  let config = initial;
  let painter: BackgroundPainter = createBackgroundPainter(config.backgroundId);
  let paintedFor: BackgroundId | null = null;
  let layer: OffscreenCanvas | null = null;

  // Santa's parts are painted once (see sprites.ts). They are drawn a little larger than on screen so
  // they stay sharp when turned. The head is repainted only when the face or its adjustments change.
  const pixelsPerUnit = pxScale * SANTA.scale * 1.5;
  let body: Omit<SantaSprites, "head"> | null = null;
  let head: { key: string; sprite: SantaSprites["head"] } | null = null;
  const faceIds = new WeakMap<object, number>();
  let nextFaceId = 1;

  function headKey(face: SantaFace | null): string {
    if (!face) return "cartoon";
    let id = faceIds.get(face.sprite);
    if (!id) faceIds.set(face.sprite, (id = nextFaceId++));
    const a = face.adjustment;
    return `${id}|${face.skinTone}|${a.offsetX}|${a.offsetY}|${a.scale}|${a.rotationDeg}`;
  }

  function getSprites(): SantaSprites {
    body ??= paintBodySprites(pixelsPerUnit);
    const key = headKey(config.face);
    if (!head || head.key !== key) {
      head = { key, sprite: paintSprite(PART_BOXES.head, pixelsPerUnit, (ctx) => drawHead(ctx, config.face ?? undefined)) };
    }
    return { ...body, head: head.sprite };
  }

  function ensureLayer() {
    if (layer && paintedFor === config.backgroundId) return layer;
    layer ??= createLayer(width, height);
    const lctx = layer.getContext("2d");
    if (!lctx) throw new Error("Canvas 2D is not available");
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, width, height);
    lctx.scale(pxScale, pxScale);
    painter.paintStatic(lctx);
    paintedFor = config.backgroundId;
    return layer;
  }

  return {
    width,
    height,

    setConfig(next) {
      if (next.backgroundId !== config.backgroundId) painter = createBackgroundPainter(next.backgroundId);
      config = next;
    },

    render(ctx, t) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ensureLayer(), 0, 0);
      ctx.scale(pxScale, pxScale);

      painter.paintDynamic(ctx, t);

      // A coloured stage light behind Santa that pulses on the beat.
      const dance = getDance(config.danceId);
      const beat = (t * dance.bpm) / 60;
      const pulse = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos(Math.PI * beat)), 3);
      radialGlow(ctx, STAGE.width / 2, 340, 230, dance.accent, 0.14 + 0.12 * pulse);

      ctx.translate(SANTA.centerX, SANTA.feetStageY);
      ctx.scale(SANTA.scale, SANTA.scale);
      ctx.translate(-160, -SANTA.feetArtY);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      drawSanta(ctx, getPose(config.danceId, t), config.face ?? undefined, getSprites());
      ctx.restore();
    },

    dispose() {
      layer = null;
      body = null;
      head = null;
    },
  };
}
