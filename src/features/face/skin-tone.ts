/**
 * Skin tone of a face sprite, used to colour the "base" of Santa's head so any gap between the
 * face cut-out and the beard or hat doesn't show a mismatched colour.
 */

/** Part of the sprite we sample: cheeks and forehead, as fractions of the sprite. */
const REGION = { x0: 0.3, x1: 0.7, y0: 0.28, y1: 0.62 } as const;
const SAMPLE_SIZE = 48;

const toHex = (n: number) => Math.round(n).toString(16).padStart(2, "0");

/**
 * Averages the middle of the brightness range of the visible pixels in `region`.
 * Dropping the darkest and lightest fifth ignores eyes, eyebrows, glasses and glare.
 * Pure: takes raw RGBA bytes, so it is easy to test.
 */
export function averageSkinTone(rgba: Uint8ClampedArray, width: number, height: number): string {
  const pixels: { r: number; g: number; b: number; luma: number }[] = [];
  const x0 = Math.floor(REGION.x0 * width);
  const x1 = Math.ceil(REGION.x1 * width);
  const y0 = Math.floor(REGION.y0 * height);
  const y1 = Math.ceil(REGION.y1 * height);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4;
      if (rgba[i + 3] < 200) continue; // Skip the feathered edge.
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      pixels.push({ r, g, b, luma: 0.299 * r + 0.587 * g + 0.114 * b });
    }
  }
  if (pixels.length === 0) return "#f1c3a0"; // A neutral warm tone: better than a visible gap.

  pixels.sort((a, b) => a.luma - b.luma);
  const lo = Math.floor(pixels.length * 0.2);
  const hi = Math.max(lo + 1, Math.ceil(pixels.length * 0.8));
  const middle = pixels.slice(lo, hi);

  let r = 0;
  let g = 0;
  let b = 0;
  for (const p of middle) {
    r += p.r;
    g += p.g;
    b += p.b;
  }
  const n = middle.length;
  return `#${toHex(r / n)}${toHex(g / n)}${toHex(b / n)}`;
}

/** Reads the sprite's pixels on a small canvas and returns its skin tone as a hex colour. */
export function estimateSkinTone(sprite: ImageBitmap): string {
  const canvas = new OffscreenCanvas(SAMPLE_SIZE, SAMPLE_SIZE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "#f1c3a0";
  ctx.drawImage(sprite, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  const { data } = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  return averageSkinTone(data, SAMPLE_SIZE, SAMPLE_SIZE);
}
