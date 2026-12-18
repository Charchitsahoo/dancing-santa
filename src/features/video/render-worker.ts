/// <reference lib="webworker" />
import { isAppError, toAppErrorCode } from "@/lib/errors";
import { encodeDanceVideo } from "./encode";
import type { WorkerRequest, WorkerResponse } from "./protocol";

const scope = self as unknown as DedicatedWorkerGlobalScope;

function send(message: WorkerResponse, transfer: Transferable[] = []) {
  scope.postMessage(message, transfer);
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type !== "start") return;

  try {
    const video = await encodeDanceVideo(
      { composition: request.composition, faceSprite: request.faceSprite, skinTone: request.skinTone },
      { onProgress: (p) => send({ type: "progress", ...p }) },
    );
    const file = await video.blob.arrayBuffer();
    send(
      {
        type: "done",
        file,
        mimeType: video.mimeType,
        width: video.width,
        height: video.height,
        durationSec: video.durationSec,
        hasAudio: video.hasAudio,
      },
      [file],
    );
  } catch (error) {
    send({ type: "error", code: isAppError(error) ? error.code : toAppErrorCode(error, "RENDER_FAILED") });
  } finally {
    request.faceSprite.close();
  }
};
