import { VIDEO_OUTPUT } from "@/config/limits";

/**
 * Feature detection for everything the studio depends on. Browser-only: call it from a
 * Client Component after mount, never during server rendering.
 */
export interface BrowserCapabilities {
  webAssembly: boolean;
  createImageBitmap: boolean;
  offscreenCanvas: boolean;
  webWorkers: boolean;
  /** WebCodecs VideoEncoder exists at all. */
  videoEncoder: boolean;
  /** The encoder accepts H.264 at our output size, which is what MP4 needs. */
  h264Encoding: boolean;
  audioEncoder: boolean;
  /** The Web Share API can share a video file (mostly phones). */
  shareFiles: boolean;
}

export type CapabilityKey = keyof BrowserCapabilities;

/** Without these the studio cannot work at all. */
export const REQUIRED_CAPABILITIES: readonly CapabilityKey[] = [
  "webAssembly",
  "createImageBitmap",
  "offscreenCanvas",
  "webWorkers",
  "videoEncoder",
  "h264Encoding",
];

export const CAPABILITY_LABELS: Record<CapabilityKey, string> = {
  webAssembly: "WebAssembly (face detection)",
  createImageBitmap: "Fast image decoding",
  offscreenCanvas: "Background rendering (OffscreenCanvas)",
  webWorkers: "Web Workers",
  videoEncoder: "Video encoding (WebCodecs)",
  h264Encoding: "MP4 / H.264 output",
  audioEncoder: "Audio encoding (music track)",
  shareFiles: "Native share sheet",
};

/** H.264 Constrained Baseline, level 3.1: the widest-supported profile that fits 720×1280 at 30 fps. */
export const H264_CODEC = "avc1.42e01f";

export async function detectCapabilities(): Promise<BrowserCapabilities> {
  const videoEncoder = typeof globalThis.VideoEncoder === "function";

  return {
    webAssembly: typeof WebAssembly === "object",
    createImageBitmap: typeof globalThis.createImageBitmap === "function",
    offscreenCanvas: typeof globalThis.OffscreenCanvas === "function",
    webWorkers: typeof globalThis.Worker === "function",
    videoEncoder,
    h264Encoding: videoEncoder ? await supportsH264() : false,
    audioEncoder: typeof globalThis.AudioEncoder === "function",
    shareFiles: canShareVideoFile(),
  };
}

async function supportsH264(): Promise<boolean> {
  try {
    const { supported } = await VideoEncoder.isConfigSupported({
      codec: H264_CODEC,
      width: VIDEO_OUTPUT.width,
      height: VIDEO_OUTPUT.height,
      bitrate: VIDEO_OUTPUT.videoBitrate,
      framerate: VIDEO_OUTPUT.fps,
    });
    return supported === true;
  } catch {
    return false;
  }
}

function canShareVideoFile(): boolean {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
  try {
    const probe = new File([new Uint8Array(1)], "santa.mp4", { type: VIDEO_OUTPUT.mimeType });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export function getMissingRequired(caps: BrowserCapabilities): CapabilityKey[] {
  return REQUIRED_CAPABILITIES.filter((key) => !caps[key]);
}
