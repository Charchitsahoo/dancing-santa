import { VIDEO_OUTPUT } from "@/config/limits";
import { AppError } from "@/lib/errors";
import type {
  GenerateVideoInput,
  GenerateVideoOptions,
  RenderedVideo,
  VideoGenerationProvider,
} from "@/types/render";
import type { WorkerRequest, WorkerResponse } from "./protocol";

/** How long one video may take before we give up and show an error. Nothing may spin forever. */
const RENDER_TIMEOUT_MS = 3 * 60_000;

/**
 * Makes the video in this browser: a Web Worker renders and encodes it, so the page stays smooth.
 * Cancelling stops the worker immediately.
 */
export const localVideoProvider: VideoGenerationProvider = {
  id: "local-browser",

  generate(input: GenerateVideoInput, options: GenerateVideoOptions = {}): Promise<RenderedVideo> {
    const { signal, onProgress } = options;

    return new Promise<RenderedVideo>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException("Cancelled", "AbortError"));
        return;
      }

      // Build the worker and a private copy of the sprite. The copy is handed over to the
      // worker, so the sprite the page keeps using for the preview is never detached.
      let worker: Worker;
      try {
        worker = new Worker(new URL("./render-worker.ts", import.meta.url), { type: "module" });
      } catch {
        reject(new AppError("BROWSER_UNSUPPORTED"));
        return;
      }

      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        worker.terminate();
        fn();
      };
      const onAbort = () => finish(() => reject(new DOMException("Cancelled", "AbortError")));
      const timer = setTimeout(() => finish(() => reject(new AppError("RENDER_FAILED"))), RENDER_TIMEOUT_MS);
      signal?.addEventListener("abort", onAbort);

      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data;
        if (message.type === "progress") {
          onProgress?.({ stage: message.stage, progress: message.progress });
        } else if (message.type === "done") {
          finish(() =>
            resolve({
              blob: new Blob([message.file], { type: VIDEO_OUTPUT.mimeType }),
              mimeType: message.mimeType,
              width: message.width,
              height: message.height,
              durationSec: message.durationSec,
              hasAudio: message.hasAudio,
            }),
          );
        } else {
          finish(() => reject(new AppError(message.code)));
        }
      };
      worker.onerror = () => finish(() => reject(new AppError("RENDER_FAILED")));

      createImageBitmap(input.faceSprite)
        .then((copy) => {
          if (settled) {
            copy.close();
            return;
          }
          const request: WorkerRequest = {
            type: "start",
            composition: input.composition,
            faceSprite: copy,
            skinTone: input.skinTone,
          };
          worker.postMessage(request, [copy]);
        })
        .catch(() => finish(() => reject(new AppError("RENDER_FAILED"))));
    });
  },
};
