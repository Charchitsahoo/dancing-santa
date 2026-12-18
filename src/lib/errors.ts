/**
 * Every failure the user can hit, with the friendly copy we show for it.
 * Modules throw or return these codes; only the UI turns them into text.
 */
export const APP_ERRORS = {
  FILE_EMPTY: {
    title: "That file is empty",
    message: "Please choose a photo that actually contains an image.",
  },
  FILE_TOO_LARGE: {
    title: "That photo is too big",
    message: "Please use a photo under 10 MB. Most phone photos are well below this.",
  },
  UNSUPPORTED_FORMAT: {
    title: "We can't use that file type",
    message: "Please upload a JPG, PNG or WebP photo.",
  },
  CONTENT_MISMATCH: {
    title: "That file isn't what it says it is",
    message: "Its contents don't match a JPG, PNG or WebP image. Try exporting it again as a JPG.",
  },
  FILE_UNREADABLE: {
    title: "We couldn't read that photo",
    message: "The file may be damaged. Try a different photo.",
  },
  IMAGE_TOO_SMALL: {
    title: "That photo is too small",
    message: "Please use a photo at least 256 pixels on each side so the face stays sharp.",
  },
  NO_FACE: {
    title: "No face found",
    message: "Try a well-lit, front-facing photo where the face isn't covered.",
  },
  MULTIPLE_FACES: {
    title: "More than one face found",
    message: "Please use a photo with just one person, or crop it to one face.",
  },
  FACE_MODEL_LOAD_FAILED: {
    title: "Face detection couldn't start",
    message: "Check your connection and try again.",
  },
  DETECTION_FAILED: {
    title: "Face detection hit a snag",
    message: "Please try again, or try a different photo.",
  },
  RENDER_FAILED: {
    title: "Santa tripped over his boots",
    message: "Something went wrong while making the video. Please try again.",
  },
  ENCODER_UNSUPPORTED: {
    title: "This browser can't make videos",
    message: "Please try the latest Chrome, Edge, Safari or Firefox.",
  },
  BROWSER_UNSUPPORTED: {
    title: "Your browser is missing a feature we need",
    message: "Please update your browser or try the latest Chrome, Edge, Safari or Firefox.",
  },
  STORAGE_FAILED: {
    title: "We couldn't save your video",
    message: "Your video is still here. You can download it directly instead.",
  },
} as const satisfies Record<string, { title: string; message: string }>;

export type AppErrorCode = keyof typeof APP_ERRORS;

export class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, options?: { cause?: unknown }) {
    super(APP_ERRORS[code].message, options);
    this.name = "AppError";
    this.code = code;
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

/** Turns anything thrown into a code the UI can display. Unknown errors fall back to `fallback`. */
export function toAppErrorCode(error: unknown, fallback: AppErrorCode): AppErrorCode {
  return isAppError(error) ? error.code : fallback;
}
