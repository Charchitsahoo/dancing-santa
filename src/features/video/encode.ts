import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
  canEncodeVideo,
} from "mediabunny";
import { getDance, getDanceDurationSec } from "@/config/dances";
import { VIDEO_OUTPUT } from "@/config/limits";
import { AppError } from "@/lib/errors";
import { createStageRenderer } from "@/features/santa/stage";
import type { CompositionSettings, RenderedVideo, RenderProgress } from "@/types/render";
import { AUDIO_SAMPLE_RATE, synthesizeSoundtrack } from "./audio";
import { getFrameCount, getFrameTime } from "./timeline";

interface EncodeInput {
  composition: CompositionSettings;
  faceSprite: ImageBitmap;
  skinTone: string;
}

interface EncodeHooks {
  onProgress?: (progress: RenderProgress) => void;
  signal?: AbortSignal;
}

const AUDIO_BITRATE = 128_000;
/** Audio goes to the encoder in one-second pieces. */
const AUDIO_CHUNK_SEC = 1;

/**
 * AAC plays everywhere, so it comes first. Browsers without an AAC encoder (some Linux and Firefox
 * builds) can still encode Opus, which modern players accept inside an MP4. If neither works, the
 * video is silent and the result page says so.
 */
async function pickAudioCodec(): Promise<"aac" | "opus" | null> {
  for (const codec of ["aac", "opus"] as const) {
    const ok = await canEncodeAudio(codec, {
      numberOfChannels: 1,
      sampleRate: AUDIO_SAMPLE_RATE,
      bitrate: AUDIO_BITRATE,
    }).catch(() => false);
    if (ok) return codec;
  }
  return null;
}

function abortIfNeeded(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("Cancelled", "AbortError");
}

/**
 * Renders every frame of the dance on an OffscreenCanvas with the same stage renderer as the
 * live preview, encodes them as H.264 with WebCodecs, adds a synthesized AAC soundtrack when the
 * browser can encode it, and packs everything into an MP4 in memory.
 *
 * Works on the main thread or in a worker: it only uses OffscreenCanvas and WebCodecs.
 */
export async function encodeDanceVideo(input: EncodeInput, hooks: EncodeHooks = {}): Promise<RenderedVideo> {
  const { composition } = input;
  const { signal, onProgress } = hooks;
  const { width: outWidth, height: outHeight, fps } = VIDEO_OUTPUT;
  const report = (stage: RenderProgress["stage"], progress: number) => onProgress?.({ stage, progress });

  report("preparing", 0);

  const videoOk = await canEncodeVideo("avc", {
    width: outWidth,
    height: outHeight,
    bitrate: VIDEO_OUTPUT.videoBitrate,
    frameRate: fps,
  });
  if (!videoOk) throw new AppError("ENCODER_UNSUPPORTED");
  const audioCodec = await pickAudioCodec();
  abortIfNeeded(signal);

  const renderer = createStageRenderer(outWidth, {
    danceId: composition.danceId,
    backgroundId: composition.backgroundId,
    face: { sprite: input.faceSprite, skinTone: input.skinTone, adjustment: composition.faceAdjustment },
  });
  if (renderer.width !== outWidth || renderer.height !== outHeight) {
    throw new AppError("RENDER_FAILED"); // The stage's aspect ratio and the output size must agree.
  }

  const canvas = new OffscreenCanvas(outWidth, outHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AppError("RENDER_FAILED");

  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() });
  const videoSource = new CanvasSource(canvas, {
    codec: "avc",
    bitrate: VIDEO_OUTPUT.videoBitrate,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  const audioSource = audioCodec ? new AudioSampleSource({ codec: audioCodec, bitrate: AUDIO_BITRATE }) : null;
  if (audioSource) output.addAudioTrack(audioSource);

  try {
    await output.start();

    // The soundtrack is short (under ten seconds), so it is generated and queued first.
    if (audioSource) {
      const pcm = synthesizeSoundtrack(composition.danceId);
      const chunk = AUDIO_SAMPLE_RATE * AUDIO_CHUNK_SEC;
      for (let start = 0; start < pcm.length; start += chunk) {
        abortIfNeeded(signal);
        const piece = pcm.slice(start, Math.min(pcm.length, start + chunk));
        const sample = new AudioSample({
          data: piece,
          format: "f32-planar",
          numberOfChannels: 1,
          sampleRate: AUDIO_SAMPLE_RATE,
          timestamp: start / AUDIO_SAMPLE_RATE,
        });
        await audioSource.add(sample);
        sample.close();
      }
    }

    const frames = getFrameCount(composition.danceId);
    for (let i = 0; i < frames; i++) {
      abortIfNeeded(signal);
      renderer.render(ctx, getFrameTime(i));
      await videoSource.add(getFrameTime(i), 1 / fps); // Waits when the encoder is behind.
      // Rendering and encoding share the bar: 5% for setup, 90% for frames, 5% for packing.
      report("rendering", 0.05 + 0.9 * ((i + 1) / frames));
    }

    report("finalizing", 0.95);
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    renderer.dispose();
  }

  const buffer = (output.target as BufferTarget).buffer;
  if (!buffer || buffer.byteLength === 0) throw new AppError("RENDER_FAILED");
  report("finalizing", 1);

  return {
    blob: new Blob([buffer], { type: VIDEO_OUTPUT.mimeType }),
    mimeType: VIDEO_OUTPUT.mimeType,
    width: outWidth,
    height: outHeight,
    durationSec: getDanceDurationSec(getDance(composition.danceId)),
    hasAudio: audioSource !== null,
  };
}
