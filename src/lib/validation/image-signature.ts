import type { AcceptedImageMime } from "@/types/media";

/** Bytes needed to recognise every accepted format (WebP needs 12). */
export const SIGNATURE_BYTES = 12;

/**
 * Identifies an image by its leading "magic bytes" instead of trusting the file name
 * or the browser-reported MIME type, both of which can be spoofed.
 */
export function sniffImageMime(bytes: Uint8Array): AcceptedImageMime | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= png.length && png.every((b, i) => bytes[i] === b)) {
    return "image/png";
  }

  // WebP: "RIFF" ???? "WEBP"
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}
