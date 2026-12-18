import type { AppErrorCode } from "@/lib/errors";
import type { CompositionSettings, RenderProgress } from "@/types/render";

/** Messages between the page and the render worker. Everything here can be posted across threads. */
export type WorkerRequest = {
  type: "start";
  composition: CompositionSettings;
  /** A private copy of the face sprite, transferred to the worker. */
  faceSprite: ImageBitmap;
  skinTone: string;
};

export type WorkerResponse =
  | ({ type: "progress" } & RenderProgress)
  | {
      type: "done";
      file: ArrayBuffer;
      mimeType: string;
      width: number;
      height: number;
      durationSec: number;
      hasAudio: boolean;
    }
  | { type: "error"; code: AppErrorCode };
