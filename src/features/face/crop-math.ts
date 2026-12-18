import { CROP_FRAME, FACE_DETECTION, FACE_SPRITE } from "@/config/face";
import type { DetectedFace, FaceKeypoints } from "@/types/face";
import type { ImageSize } from "@/types/media";
import type { AffineMatrix } from "./alignment";

/**
 * A crop rectangle as percentages (0..100) of the photo after it has been rotated.
 * This is the shape react-easy-crop reports and restores, and being relative it does not
 * care how large the editor's copy of the photo is.
 */
export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Everything the editor decides: where to cut, and how far the photo was turned first. */
export interface CropSettings {
  area: CropArea;
  /** Degrees, clockwise, -180..180. */
  rotation: number;
  /** Which detected face this crop was built from, or null when positioned by hand. */
  faceIndex: number | null;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Size of the smallest box that holds the photo after turning it by `deg`. */
export function rotatedBounds(width: number, height: number, deg: number): ImageSize {
  const r = toRad(deg);
  const sin = Math.abs(Math.sin(r));
  const cos = Math.abs(Math.cos(r));
  return { width: width * cos + height * sin, height: width * sin + height * cos };
}

/** Percent rectangle to pixels of a box of the given size. */
export function areaToPixels(area: CropArea, bounds: ImageSize): CropArea {
  return {
    x: (area.x / 100) * bounds.width,
    y: (area.y / 100) * bounds.height,
    width: (area.width / 100) * bounds.width,
    height: (area.height / 100) * bounds.height,
  };
}

function pixelsToArea(px: CropArea, bounds: ImageSize): CropArea {
  return {
    x: (px.x / bounds.width) * 100,
    y: (px.y / bounds.height) * 100,
    width: (px.width / bounds.width) * 100,
    height: (px.height / bounds.height) * 100,
  };
}

/** The largest square in the middle of the photo, nudged up for portraits (faces sit high). */
export function defaultCropArea(image: ImageSize): CropArea {
  const side = Math.min(image.width, image.height);
  const x = (image.width - side) / 2;
  const y = (image.height - side) * (image.height > image.width ? 0.25 : 0.5);
  return pixelsToArea({ x, y, width: side, height: side }, image);
}

const toDeg = (rad: number) => (rad * 180) / Math.PI;

/**
 * How far to turn the photo clockwise (degrees) so this face stands upright.
 * The eye line gives the exact angle; the mouth only decides which way is up, so a sideways or
 * upside-down photo is turned the right way without a smile or a turned head skewing the result.
 * Small tilts return 0: the sprite builder levels those itself.
 */
export function faceUprightRotation(face: DetectedFace, image: ImageSize): number {
  const k = face.keypoints;
  const px = (p: { x: number; y: number }) => ({ x: p.x * image.width, y: p.y * image.height });
  const [a, b, mouth] = [px(k.rightEye), px(k.leftEye), px(k.mouth)];
  let ex = b.x - a.x;
  let ey = b.y - a.y;
  if (Math.hypot(ex, ey) < 4) return 0;

  // "Up" runs from the mouth to the middle of the eyes. Turned a quarter-turn clockwise it points
  // along the eye line from the face's left eye to its right eye, which fixes the eye line's sign.
  const upX = (a.x + b.x) / 2 - mouth.x;
  const upY = (a.y + b.y) / 2 - mouth.y;
  if (ex * -upY + ey * upX < 0) {
    ex = -ex;
    ey = -ey;
  }
  const turn = normalizeRotation(-toDeg(Math.atan2(ey, ex)));
  return Math.abs(turn) < 6 ? 0 : Math.round(turn);
}

/**
 * The square crop that puts a detected face exactly on the guide: eyes on the eye line,
 * eye distance at 30% of the frame. `rotation` is how far the photo has been turned first, so
 * the crop is measured in the turned photo. If the face is too big for the photo, the crop is
 * as large as the photo allows and slides to stay inside it.
 */
export function cropAreaForFace(face: DetectedFace, image: ImageSize, rotation = 0): CropArea {
  const bounds = rotatedBounds(image.width, image.height, rotation);
  const r = toRad(rotation);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  // A photo point as it lands in the turned photo (turned about its centre, clockwise).
  const place = (p: { x: number; y: number }) => {
    const dx = p.x * image.width - image.width / 2;
    const dy = p.y * image.height - image.height / 2;
    return { x: cos * dx - sin * dy + bounds.width / 2, y: sin * dx + cos * dy + bounds.height / 2 };
  };

  const k = face.keypoints;
  const [a, b] = [place(k.rightEye), place(k.leftEye)];
  const eyeDistance = Math.hypot(a.x - b.x, a.y - b.y);
  const boxLooksRight = Number.isFinite(eyeDistance) && eyeDistance >= (face.box.width * 0.2);

  let side: number;
  let cx: number;
  let cy: number;
  if (boxLooksRight) {
    side = eyeDistance / FACE_SPRITE.eyeDistance;
    cx = (a.x + b.x) / 2;
    cy = (a.y + b.y) / 2 + (0.5 - FACE_SPRITE.eyeMidY) * side; // the frame's centre, not the eye line, anchors it
  } else {
    // Eyes unreliable (turned head, sunglasses): fall back to the box.
    side = face.box.width / 0.5;
    const c = place({ x: (face.box.x + face.box.width / 2) / image.width, y: (face.box.y + face.box.height / 2) / image.height });
    cx = c.x;
    cy = c.y;
  }

  side = Math.min(side, bounds.width, bounds.height);
  const x = clamp(cx - side / 2, 0, bounds.width - side);
  const y = clamp(cy - side / 2, 0, bounds.height - side);
  return pixelsToArea({ x, y, width: side, height: side }, bounds);
}

/** Starting crop for a detected face: turned upright if needed, then framed on the guide. */
export function cropForFace(face: DetectedFace, image: ImageSize, faceIndex: number): CropSettings {
  const rotation = faceUprightRotation(face, image);
  return { area: cropAreaForFace(face, image, rotation), rotation, faceIndex };
}

/** Side length of the cropped image we hand to the pipeline. */
export function cropOutputSize(pixelWidth: number): number {
  return clamp(Math.round(pixelWidth), CROP_FRAME.minOutput, CROP_FRAME.maxOutput);
}

/**
 * Canvas matrix that draws the photo so the crop rectangle fills a `size` × `size` canvas:
 * turn the photo about its centre, move the crop's corner to the origin, then scale.
 */
export function cropMatrix(image: ImageSize, rotationDeg: number, pixelArea: CropArea, size: number): AffineMatrix {
  const bounds = rotatedBounds(image.width, image.height, rotationDeg);
  const r = toRad(rotationDeg);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const kx = size / pixelArea.width;
  const ky = size / pixelArea.height;
  const cx = image.width / 2;
  const cy = image.height / 2;
  const tx = bounds.width / 2 - pixelArea.x;
  const ty = bounds.height / 2 - pixelArea.y;
  return [
    kx * cos,
    ky * sin,
    -kx * sin,
    ky * cos,
    kx * (-cos * cx + sin * cy + tx),
    ky * (-sin * cx - cos * cy + ty),
  ];
}

/**
 * Stand-in "detection" for a crop that was lined up by hand. The numbers are the guide's own,
 * so the sprite comes out as the user framed it, with no help from the face detector.
 */
export function guideFace(size: number): DetectedFace {
  const half = FACE_SPRITE.eyeDistance / 2;
  const y = FACE_SPRITE.eyeMidY;
  const keypoints: FaceKeypoints = {
    rightEye: { x: 0.5 + half, y },
    leftEye: { x: 0.5 - half, y },
    noseTip: { x: 0.5, y: y + 0.14 },
    mouth: { x: 0.5, y: y + 0.26 },
    rightEarTragion: { x: 0.5 + 0.27, y: y + 0.08 },
    leftEarTragion: { x: 0.5 - 0.27, y: y + 0.08 },
  };
  const w = size * 0.62;
  return { box: { x: (size - w) / 2, y: size * 0.18, width: w, height: size * 0.62 }, keypoints, score: 0 };
}

/**
 * Picks the face the user meant out of whatever the detector sees in their crop.
 * It must be confident, near the guide and a sensible size; anything else (a neighbour at the
 * edge, a poster in the background) is ignored and the guide is trusted instead.
 */
export function pickFaceInCrop(faces: readonly DetectedFace[], size: number): DetectedFace | null {
  let best: DetectedFace | null = null;
  let bestDistance = Infinity;
  for (const f of faces) {
    if (f.score < FACE_DETECTION.minConfidence) continue;
    const cx = (f.box.x + f.box.width / 2) / size;
    const cy = (f.box.y + f.box.height / 2) / size;
    const rel = f.box.width / size;
    if (rel < CROP_FRAME.detectMinSize || rel > CROP_FRAME.detectMaxSize) continue;
    const dx = Math.abs(cx - 0.5);
    const dy = Math.abs(cy - 0.5);
    if (dx > CROP_FRAME.detectMaxCenterOffset || dy > CROP_FRAME.detectMaxCenterOffset) continue;
    const distance = Math.hypot(dx, dy);
    if (distance < bestDistance) {
      best = f;
      bestDistance = distance;
    }
  }
  return best;
}

/** Wraps any angle into -180..180. */
export function normalizeRotation(deg: number): number {
  const r = ((((deg + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
}
