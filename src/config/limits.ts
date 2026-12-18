import { ACCEPTED_IMAGE_MIME_TYPES } from "@/types/media";

/** Upload rules. Shared by the client and any server route that ever receives an image. */
export const UPLOAD_LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  mimeTypes: ACCEPTED_IMAGE_MIME_TYPES,
  extensions: [".jpg", ".jpeg", ".png", ".webp"],
  /** Smallest side in pixels; below this, faces are too blurry once scaled up. Checked at decode (Phase 3). */
  minDimension: 256,
  /** Photos are downscaled to this long edge before detection to save memory and time. */
  workingLongEdge: 1024,
  /** The crop editor works on a sharper copy, so a small face in a group photo still gets enough pixels. */
  cropLongEdge: 2048,
} as const;

/** Output video settings. Vertical 9:16 suits phone sharing. */
export const VIDEO_OUTPUT = {
  width: 720,
  height: 1280,
  fps: 30,
  /** H.264 bitrate in bits per second. Enough for flat cartoon art at 720p. */
  videoBitrate: 4_000_000,
  mimeType: "video/mp4",
} as const;

/** Live preview renders smaller than the export to stay smooth on phones. */
export const PREVIEW_OUTPUT = {
  width: 360,
  height: 640,
} as const;
