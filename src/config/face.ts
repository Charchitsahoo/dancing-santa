/** Where the self-hosted MediaPipe files live (see scripts/copy-mediapipe-assets.mjs). */
export const FACE_ASSETS = {
  wasmBasePath: "/mediapipe/wasm",
  modelPath: "/mediapipe/blaze_face_short_range.tflite",
} as const;

export const FACE_DETECTION = {
  /** The detector drops anything below this. */
  minConfidence: 0.5,
  /**
   * A second face only counts as "another person" if it is confident and not tiny compared
   * with the main face. This keeps a distant stranger in the background from blocking a selfie.
   */
  otherFaceMinScore: 0.6,
  /**
   * Zoomed-in tile scans (used only when the first pass finds nothing) are noisier: reflections
   * and textures can score about 0.5. Real faces score about 0.9, so tiles must clear a higher bar.
   */
  tiledMinScore: 0.75,
  otherFaceMinAreaRatio: 0.3,
  /** Nothing may hang forever: every slow step has a limit and then shows a friendly error. */
  decodeTimeoutMs: 20_000,
  modelLoadTimeoutMs: 45_000,
} as const;

/**
 * The face cut-out ("sprite") is a square, upright, feathered crop of the face.
 * All numbers are fractions of the sprite size. The eyes always land on the same spot,
 * which is what lets the Santa rig in Phase 4 place any face with one transform.
 */
export const FACE_SPRITE = {
  /** Sprite width and height in pixels. */
  size: 512,
  /** Where the midpoint between the eyes lands. */
  eyeMidX: 0.5,
  eyeMidY: 0.42,
  /** The distance between the eyes. */
  eyeDistance: 0.3,
  /** Soft elliptical mask that hides the edges of the crop. */
  mask: { cx: 0.5, cy: 0.52, rx: 0.34, ry: 0.45, feather: 0.22 },
} as const;

/**
 * The crop frame is a square. Its oval guide is the same ellipse as the sprite mask, and the eyes
 * sit where the sprite wants them, so a face lined up with the guide needs no further transform.
 */
export const CROP_FRAME = {
  /** Longest side of the cropped image that goes into the pipeline. */
  maxOutput: 768,
  minOutput: 256,
  /** Zoom range of the editor (1 = the whole short side of the photo fits the frame). */
  maxZoom: 16,
  /** A face found inside the user's crop only counts if it is roughly where the guide is. */
  detectMaxCenterOffset: 0.28,
  detectMinSize: 0.16,
  detectMaxSize: 0.92,
} as const;
