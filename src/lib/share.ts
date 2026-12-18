import { VIDEO_OUTPUT } from "@/config/limits";

export type ShareOutcome = "shared" | "cancelled" | "failed";

/** True when this browser can hand a video file to the system share sheet. */
export function canShareVideo(file?: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
  try {
    const probe = file ?? new File([new Uint8Array(1)], "santa.mp4", { type: VIDEO_OUTPUT.mimeType });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/** Opens the share sheet with the video file. Closing the sheet is a normal outcome, not an error. */
export async function shareVideo(blob: Blob, fileName: string, title: string): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: VIDEO_OUTPUT.mimeType });
  if (!canShareVideo(file)) return "failed";
  try {
    await navigator.share({ files: [file], title, text: title });
    return "shared";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "failed";
  }
}
