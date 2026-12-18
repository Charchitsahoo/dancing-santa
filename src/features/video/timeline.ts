import { getDance, getDanceDurationSec } from "@/config/dances";
import { VIDEO_OUTPUT } from "@/config/limits";
import type { DanceId } from "@/types/dance";

/** How many frames a dance's video has. */
export function getFrameCount(danceId: DanceId, fps: number = VIDEO_OUTPUT.fps): number {
  return Math.round(getDanceDurationSec(getDance(danceId)) * fps);
}

/** Timestamp of frame `index` in seconds. */
export function getFrameTime(index: number, fps: number = VIDEO_OUTPUT.fps): number {
  return index / fps;
}
