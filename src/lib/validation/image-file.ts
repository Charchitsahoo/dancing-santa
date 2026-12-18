import { UPLOAD_LIMITS } from "@/config/limits";
import type { AppErrorCode } from "@/lib/errors";
import type { AcceptedImageMime } from "@/types/media";
import { SIGNATURE_BYTES, sniffImageMime } from "./image-signature";

export type ImageValidationResult =
  | { ok: true; mime: AcceptedImageMime }
  | { ok: false; code: AppErrorCode };

/** The parts of a File we rely on. Works with the browser File and Node's File/Blob alike. */
export interface ValidatableFile {
  name: string;
  size: number;
  type: string;
  slice(start?: number, end?: number): Blob;
}

/**
 * Validates an image file without decoding it. Runs in the browser and in Node,
 * so the same rules apply to any server route that ever accepts an image.
 *
 * Checks, cheapest first: size, declared type and extension, then the real bytes.
 */
export async function validateImageFile(file: ValidatableFile): Promise<ImageValidationResult> {
  if (file.size === 0) return { ok: false, code: "FILE_EMPTY" };
  if (file.size > UPLOAD_LIMITS.maxBytes) return { ok: false, code: "FILE_TOO_LARGE" };

  // Some platforms report an empty type; in that case the bytes decide.
  const declared = file.type.toLowerCase();
  if (declared && !isAcceptedMime(declared)) return { ok: false, code: "UNSUPPORTED_FORMAT" };

  const extension = getExtension(file.name);
  if (extension && !(UPLOAD_LIMITS.extensions as readonly string[]).includes(extension)) {
    return { ok: false, code: "UNSUPPORTED_FORMAT" };
  }

  let header: Uint8Array;
  try {
    header = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer());
  } catch {
    return { ok: false, code: "FILE_UNREADABLE" };
  }

  const sniffed = sniffImageMime(header);
  if (!sniffed) return { ok: false, code: "CONTENT_MISMATCH" };

  // A PNG named photo.jpg is harmless, but a declared type that disagrees with the bytes is not.
  if (declared && declared !== sniffed && !(declared === "image/jpg" && sniffed === "image/jpeg")) {
    return { ok: false, code: "CONTENT_MISMATCH" };
  }

  return { ok: true, mime: sniffed };
}

function isAcceptedMime(type: string): boolean {
  // "image/jpg" is non-standard but some older Android browsers report it.
  return type === "image/jpg" || (UPLOAD_LIMITS.mimeTypes as readonly string[]).includes(type);
}

function getExtension(name: string): string | null {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : null;
}

/** Value for an <input type="file" accept="..."> attribute. */
export const IMAGE_ACCEPT_ATTRIBUTE = [...UPLOAD_LIMITS.mimeTypes, ...UPLOAD_LIMITS.extensions].join(",");
