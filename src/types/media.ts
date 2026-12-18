/** Image formats the studio accepts. Kept as a const tuple so it doubles as a runtime list. */
export const ACCEPTED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type AcceptedImageMime = (typeof ACCEPTED_IMAGE_MIME_TYPES)[number];

/** A photo that passed validation and is safe to decode. */
export interface ValidatedImage {
  file: File;
  /** The MIME type detected from the file's bytes, not from its name. */
  mime: AcceptedImageMime;
}

export interface ImageSize {
  width: number;
  height: number;
}
