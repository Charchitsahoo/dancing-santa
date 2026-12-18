"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  buildSpriteFromCrop,
  cropForFace,
  defaultCropArea,
  preloadFaceDetector,
  preparePhoto,
  type AnalysisStage,
  type CropSettings,
} from "@/features/face";
import { isAbortError } from "@/lib/async";
import { toAppErrorCode } from "@/lib/errors";
import type { AppErrorCode } from "@/lib/errors";
import { validateImageFile } from "@/lib/validation/image-file";
import { DEFAULT_BACKGROUND_ID } from "@/config/backgrounds";
import type { BackgroundId, DanceId } from "@/types/dance";
import { NEUTRAL_FACE_ADJUSTMENT, type DetectedFace, type FaceAdjustment } from "@/types/face";
import type { CompositionSettings, RenderedVideo, RenderStage } from "@/types/render";
import type { ImageSize } from "@/types/media";

export interface PhotoInfo {
  name: string;
  size: number;
  /** Object URL for showing the photo. Revoked when the photo is cleared. */
  previewUrl: string;
}

/** What the crop editor needs, and what "Adjust Crop" brings back. */
interface CropContext {
  /** The decoded, upright photo. Kept until the photo is cleared so the crop can be redone. */
  source: ImageBitmap;
  imageSize: ImageSize;
  /** Faces the detector found (largest first). Empty if it found none or could not run. */
  faces: DetectedFace[];
  /** False when the face model could not load: crops are then built from the guide alone. */
  detector: boolean;
  crop: CropSettings;
}

export type ReadyAnalysis = CropContext & {
  status: "ready";
  /** The face inside the cropped image. */
  face: DetectedFace;
  sprite: ImageBitmap;
  /** The person's own skin tone, sampled from the sprite. */
  skinTone: string;
  /** The user's crop as an image: what the sprite was actually made from. */
  bitmap: ImageBitmap;
  /** True if automatic detection refined the crop; false if the hand-made crop was used as framed. */
  detected: boolean;
};

/** Why the editor opened, so it can say something helpful. */
export type CropReason = "manual" | "no-face" | "several" | "no-detector" | "adjust";

export type CroppingAnalysis = CropContext & {
  status: "cropping";
  reason: CropReason;
  /** True while the face cut-out is being made from the chosen crop. */
  applying: boolean;
  error: AppErrorCode | null;
  /** The preview we came from, so "Cancel" can go back to it. */
  previous: ReadyAnalysis | null;
};

export type Analysis =
  | { status: "idle" }
  | { status: "working"; stage: "validating" | AnalysisStage }
  | ReadyAnalysis
  | CroppingAnalysis
  | { status: "failed"; code: AppErrorCode };

export type VideoState =
  | { status: "idle" }
  | { status: "working"; stage: RenderStage; progress: number }
  | { status: "done"; video: RenderedVideo; url: string; fileName: string }
  | { status: "failed"; code: AppErrorCode };

interface StudioContextValue {
  consent: boolean;
  photo: PhotoInfo | null;
  analysis: Analysis;
  /** The choices made on the dance and customize steps. */
  composition: CompositionSettings;
  /** The finished (or in-progress) video. Cleared whenever the photo or any setting changes. */
  video: VideoState;
  /** Starts making the video from the current photo and settings. */
  generateVideo: () => void;
  /** Stops a video that is being made. */
  cancelVideo: () => void;
  setDance: (id: DanceId) => void;
  setBackground: (id: BackgroundId) => void;
  setFaceAdjustment: (patch: Partial<FaceAdjustment>) => void;
  resetFaceAdjustment: () => void;
  setConsent: (value: boolean) => void;
  selectFile: (file: File) => void;
  retry: () => void;
  /** Builds the face from the crop chosen in the editor, then shows the preview. */
  applyCrop: (settings: CropSettings) => void;
  /** From the preview: back to the crop editor with the same settings. */
  adjustCrop: () => void;
  /** From the editor, when it was opened from a preview: keep the previous crop. */
  cancelAdjust: () => void;
  clearPhoto: () => void;
}

export const DEFAULT_COMPOSITION: CompositionSettings = {
  danceId: "disco",
  backgroundId: DEFAULT_BACKGROUND_ID,
  faceAdjustment: NEUTRAL_FACE_ADJUSTMENT,
};

const StudioContext = createContext<StudioContextValue | null>(null);

export function useStudio(): StudioContextValue {
  const value = useContext(StudioContext);
  if (!value) throw new Error("useStudio must be used inside <StudioProvider>");
  return value;
}

function bitmapsOf(a: Analysis): ImageBitmap[] {
  if (a.status === "ready") return [a.source, a.bitmap, a.sprite];
  if (a.status === "cropping") return [a.source, ...(a.previous ? [a.previous.bitmap, a.previous.sprite] : [])];
  return [];
}

/** Frees the GPU/CPU memory behind bitmaps that the next state no longer uses. */
function release(prev: Analysis, next: Analysis | null) {
  const keep = new Set(next ? bitmapsOf(next) : []);
  for (const bitmap of bitmapsOf(prev)) if (!keep.has(bitmap)) bitmap.close();
}

/**
 * The studio's in-memory session: consent, the chosen photo and what we found in it.
 * Lives in the /create layout, so it survives moving between steps and disappears when the
 * visitor leaves. Nothing is written to storage or sent anywhere.
 */
export function StudioProvider({ children }: { children: ReactNode }) {
  const [consent, setConsentState] = useState(false);
  const [photo, setPhoto] = useState<PhotoInfo | null>(null);
  const [analysis, setAnalysis] = useState<Analysis>({ status: "idle" });
  const [composition, setComposition] = useState<CompositionSettings>(DEFAULT_COMPOSITION);
  const [video, setVideo] = useState<VideoState>({ status: "idle" });

  const consentRef = useRef(false);
  const photoRef = useRef<PhotoInfo | null>(null);
  const analysisRef = useRef<Analysis>({ status: "idle" });
  const fileRef = useRef<File | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const videoRef = useRef<VideoState>({ status: "idle" });
  const videoControllerRef = useRef<AbortController | null>(null);

  const commitVideo = useCallback((next: VideoState) => {
    const prev = videoRef.current;
    if (prev.status === "done" && !(next.status === "done" && next.url === prev.url)) URL.revokeObjectURL(prev.url);
    videoRef.current = next;
    setVideo(next);
  }, []);

  /** Stops any running render and forgets the finished video (its object URL is revoked). */
  const discardVideo = useCallback(() => {
    videoControllerRef.current?.abort();
    videoControllerRef.current = null;
    if (videoRef.current.status !== "idle") commitVideo({ status: "idle" });
  }, [commitVideo]);

  const commitAnalysis = useCallback((next: Analysis) => {
    const prev = analysisRef.current;
    // A different face starts with no manual corrections.
    if (next.status === "ready" && (prev.status !== "ready" || prev.sprite !== next.sprite)) {
      setComposition((c) => ({ ...c, faceAdjustment: NEUTRAL_FACE_ADJUSTMENT }));
    }
    if (prev !== next && (prev.status === "ready" || next.status === "ready")) discardVideo();
    release(prev, next);
    analysisRef.current = next;
    setAnalysis(next);
  }, [discardVideo]);

  const commitPhoto = useCallback((next: PhotoInfo | null) => {
    if (photoRef.current) URL.revokeObjectURL(photoRef.current.previewUrl);
    photoRef.current = next;
    setPhoto(next);
  }, []);

  const clearPhoto = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    fileRef.current = null;
    discardVideo();
    commitPhoto(null);
    commitAnalysis({ status: "idle" });
  }, [commitAnalysis, commitPhoto, discardVideo]);

  const selectFile = useCallback(
    async (file: File) => {
      if (!consentRef.current) return;

      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      const { signal } = controller;

      commitAnalysis({ status: "working", stage: "validating" });

      const validation = await validateImageFile(file);
      if (signal.aborted) return;
      if (!validation.ok) {
        fileRef.current = null;
        commitPhoto(null);
        commitAnalysis({ status: "failed", code: validation.code });
        return;
      }

      fileRef.current = file;
      commitPhoto({ name: file.name, size: file.size, previewUrl: URL.createObjectURL(file) });

      let outcome;
      try {
        outcome = await preparePhoto(file, {
          signal,
          onStage: (stage) => {
            if (!signal.aborted) commitAnalysis({ status: "working", stage });
          },
        });
      } catch (error) {
        if (!isAbortError(error)) throw error;
        return;
      }

      if (outcome.status === "failed") {
        if (!signal.aborted) commitAnalysis({ status: "failed", code: outcome.code });
        return;
      }
      if (signal.aborted) {
        // A newer photo replaced this one while it was processing: just free its memory.
        outcome.source.close();
        return;
      }

      const { source, imageSize, faces, verdict, detector } = outcome;

      // Exactly one clear face: crop it for the person and go straight to the preview.
      if (verdict === "one") {
        const crop = cropForFace(faces[0], imageSize, 0);
        commitAnalysis({ status: "working", stage: "cutting-out" });
        try {
          const built = await buildSpriteFromCrop(source, crop, detector);
          if (signal.aborted) {
            built.cropped.close();
            built.sprite.close();
            source.close();
            return;
          }
          commitAnalysis({
            status: "ready",
            source,
            imageSize,
            faces,
            detector,
            crop,
            face: built.face,
            sprite: built.sprite,
            skinTone: built.skinTone,
            bitmap: built.cropped,
            detected: built.detected,
          });
          return;
        } catch {
          // Fall through to the editor: the person can still position the face themselves.
        }
      }

      if (signal.aborted) {
        source.close();
        return;
      }
      // No face, several faces, or detection unavailable: the person frames it by hand.
      commitAnalysis({
        status: "cropping",
        reason: !detector ? "no-detector" : verdict === "several" ? "several" : "no-face",
        source,
        imageSize,
        faces,
        detector,
        crop:
          verdict === "several" && faces.length > 0
            ? cropForFace(faces[0], imageSize, 0)
            : { area: defaultCropArea(imageSize), rotation: 0, faceIndex: null },
        applying: false,
        error: null,
        previous: null,
      });
    },
    [commitAnalysis, commitPhoto],
  );

  const retry = useCallback(() => {
    if (fileRef.current) void selectFile(fileRef.current);
  }, [selectFile]);

  const applyCrop = useCallback(
    (settings: CropSettings) => {
      const current = analysisRef.current;
      if (current.status !== "cropping" || current.applying) return;
      commitAnalysis({ ...current, crop: settings, applying: true, error: null });

      void (async () => {
        try {
          const built = await buildSpriteFromCrop(current.source, settings, current.detector);
          const now = analysisRef.current;
          if (now.status !== "cropping" || now.source !== current.source) {
            // The photo was cleared or replaced meanwhile.
            built.cropped.close();
            built.sprite.close();
            return;
          }
          commitAnalysis({
            status: "ready",
            source: current.source,
            imageSize: current.imageSize,
            faces: current.faces,
            detector: current.detector,
            crop: settings,
            face: built.face,
            sprite: built.sprite,
            skinTone: built.skinTone,
            bitmap: built.cropped,
            detected: built.detected,
          });
        } catch (error) {
          const now = analysisRef.current;
          if (now.status === "cropping" && now.source === current.source) {
            commitAnalysis({ ...current, crop: settings, applying: false, error: toAppErrorCode(error, "DETECTION_FAILED") });
          }
        }
      })();
    },
    [commitAnalysis],
  );

  const adjustCrop = useCallback(() => {
    const current = analysisRef.current;
    if (current.status !== "ready") return;
    commitAnalysis({
      status: "cropping",
      reason: "adjust",
      source: current.source,
      imageSize: current.imageSize,
      faces: current.faces,
      detector: current.detector,
      crop: current.crop,
      applying: false,
      error: null,
      previous: current,
    });
  }, [commitAnalysis]);

  const cancelAdjust = useCallback(() => {
    const current = analysisRef.current;
    if (current.status === "cropping" && current.previous) commitAnalysis(current.previous);
  }, [commitAnalysis]);

  // Any change to what the video would show makes an existing video out of date, so it is dropped.
  const setDance = useCallback(
    (danceId: DanceId) => {
      discardVideo();
      setComposition((c) => ({ ...c, danceId }));
    },
    [discardVideo],
  );
  const setBackground = useCallback(
    (backgroundId: BackgroundId) => {
      discardVideo();
      setComposition((c) => ({ ...c, backgroundId }));
    },
    [discardVideo],
  );
  const setFaceAdjustment = useCallback(
    (patch: Partial<FaceAdjustment>) => {
      discardVideo();
      setComposition((c) => ({ ...c, faceAdjustment: { ...c.faceAdjustment, ...patch } }));
    },
    [discardVideo],
  );
  const resetFaceAdjustment = useCallback(() => {
    discardVideo();
    setComposition((c) => ({ ...c, faceAdjustment: NEUTRAL_FACE_ADJUSTMENT }));
  }, [discardVideo]);

  const generateVideo = useCallback(() => {
    const current = analysisRef.current;
    if (current.status !== "ready" || videoRef.current.status === "working") return;

    videoControllerRef.current?.abort();
    const controller = new AbortController();
    videoControllerRef.current = controller;
    commitVideo({ status: "working", stage: "preparing", progress: 0 });

    void (async () => {
      try {
        // Loaded on demand: the studio's other pages never download the video code.
        const { localVideoProvider } = await import("@/features/video/local-provider");
        const result = await localVideoProvider.generate(
          { composition, faceSprite: current.sprite, skinTone: current.skinTone },
          {
            signal: controller.signal,
            onProgress: ({ stage, progress }) => {
              if (!controller.signal.aborted) commitVideo({ status: "working", stage, progress });
            },
          },
        );
        if (controller.signal.aborted) return;
        videoControllerRef.current = null;
        commitVideo({
          status: "done",
          video: result,
          url: URL.createObjectURL(result.blob),
          fileName: `santa-dance-${composition.danceId}.mp4`,
        });
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        videoControllerRef.current = null;
        commitVideo({ status: "failed", code: toAppErrorCode(error, "RENDER_FAILED") });
      }
    })();
  }, [commitVideo, composition]);

  const cancelVideo = useCallback(() => discardVideo(), [discardVideo]);

  const setConsent = useCallback(
    (value: boolean) => {
      consentRef.current = value;
      setConsentState(value);
      if (value) preloadFaceDetector();
      else clearPhoto(); // Withdrawing consent removes the photo right away.
    },
    [clearPhoto],
  );

  // On leaving /create: stop work and free the photo and bitmaps.
  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      videoControllerRef.current?.abort();
      if (videoRef.current.status === "done") URL.revokeObjectURL(videoRef.current.url);
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.previewUrl);
      release(analysisRef.current, null);
    };
  }, []);

  const value = useMemo<StudioContextValue>(
    () => ({
      consent,
      photo,
      analysis,
      composition,
      video,
      generateVideo,
      cancelVideo,
      setDance,
      setBackground,
      setFaceAdjustment,
      resetFaceAdjustment,
      setConsent,
      selectFile,
      retry,
      applyCrop,
      adjustCrop,
      cancelAdjust,
      clearPhoto,
    }),
    [
      consent,
      photo,
      analysis,
      composition,
      video,
      generateVideo,
      cancelVideo,
      setDance,
      setBackground,
      setFaceAdjustment,
      resetFaceAdjustment,
      setConsent,
      selectFile,
      retry,
      applyCrop,
      adjustCrop,
      cancelAdjust,
      clearPhoto,
    ],
  );

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}
