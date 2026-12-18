import type { DetectedFace } from "@/types/face";
import type { ImageSize } from "@/types/media";

export interface Tile {
  x: number;
  y: number;
  size: number;
}

/** Cap on how many extra detection passes a single photo can cost. */
const MAX_TILES = 24;

/** Start positions that cover `length` with windows of `size`, overlapping by half. */
function positions(length: number, size: number): number[] {
  if (length <= size) return [0];
  const step = Math.max(1, Math.floor(size / 2));
  const out: number[] = [];
  for (let p = 0; p + size < length; p += step) out.push(p);
  out.push(length - size); // the last window always ends exactly at the edge
  return out;
}

/**
 * Square crops that make small faces bigger relative to the detector's input.
 * The short-range BlazeFace model needs a face to fill a fair part of the frame, so a face that is
 * 6% of a wide photo is missed. Cropping to the short side, then to half of it, brings it up to size.
 */
export function planTiles(image: ImageSize): Tile[] {
  const short = Math.min(image.width, image.height);
  const tiles: Tile[] = [];
  for (const size of [short, Math.round(short / 2)]) {
    for (const y of positions(image.height, size)) {
      for (const x of positions(image.width, size)) {
        // The full-size square of a square photo is the original image: already tried.
        if (size === image.width && size === image.height) continue;
        tiles.push({ x, y, size });
      }
    }
  }
  return tiles.slice(0, MAX_TILES);
}

/**
 * Converts a face found inside a tile to whole-photo coordinates.
 * Returns null for faces touching a tile edge that isn't the photo's edge: those are
 * faces sliced in half by the crop, and a sliced face isn't a real result.
 */
export function mapTileFace(face: DetectedFace, tile: Tile, image: ImageSize): DetectedFace | null {
  const margin = 2;
  const { x, y, width, height } = face.box;
  const touchesLeft = x <= margin && tile.x > 0;
  const touchesTop = y <= margin && tile.y > 0;
  const touchesRight = x + width >= tile.size - margin && tile.x + tile.size < image.width;
  const touchesBottom = y + height >= tile.size - margin && tile.y + tile.size < image.height;
  if (touchesLeft || touchesTop || touchesRight || touchesBottom) return null;

  const map = (p: { x: number; y: number }) => ({
    x: (p.x * tile.size + tile.x) / image.width,
    y: (p.y * tile.size + tile.y) / image.height,
  });
  const k = face.keypoints;
  return {
    score: face.score,
    box: { x: x + tile.x, y: y + tile.y, width, height },
    keypoints: {
      rightEye: map(k.rightEye),
      leftEye: map(k.leftEye),
      noseTip: map(k.noseTip),
      mouth: map(k.mouth),
      rightEarTragion: map(k.rightEarTragion),
      leftEarTragion: map(k.leftEarTragion),
    },
  };
}

function iou(a: DetectedFace["box"], b: DetectedFace["box"]): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / (a.width * a.height + b.width * b.height - inter);
}

/** Drops duplicates of the same face found in overlapping tiles, keeping the most confident. */
export function mergeFaces(faces: readonly DetectedFace[], iouThreshold = 0.3): DetectedFace[] {
  const kept: DetectedFace[] = [];
  for (const face of [...faces].sort((a, b) => b.score - a.score)) {
    if (kept.every((k) => iou(k.box, face.box) < iouThreshold)) kept.push(face);
  }
  return kept;
}
