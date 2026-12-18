"use client";

import { CircleCheck, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppErrorCode } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { CropEditor } from "./crop-editor";
import { CropPreview } from "./crop-preview";
import { ErrorNotice } from "./error-notice";
import { Panel } from "./panel";
import { useStudio, type PhotoInfo } from "./studio-provider";

const STAGE_TEXT = {
  validating: "Checking your photo…",
  decoding: "Preparing your photo…",
  "loading-model": "Starting face detection… the first time takes a few seconds.",
  detecting: "Looking for a face…",
  "cutting-out": "Cutting out the face…",
} as const;

const RETRYABLE: ReadonlySet<AppErrorCode> = new Set(["FACE_MODEL_LOAD_FAILED", "DETECTION_FAILED", "FILE_UNREADABLE"]);

/**
 * Everything after a photo is chosen:
 *   working   → the photo with a scanning effect
 *   cropping  → the crop editor (automatic result is only ever a starting point)
 *   ready     → preview of the crop with Retake / Adjust Crop / Confirm
 */
export function PhotoReview({ photo }: { photo: PhotoInfo }) {
  const { analysis, clearPhoto, retry } = useStudio();

  if (analysis.status === "cropping") return <CropEditor analysis={analysis} />;
  if (analysis.status === "ready") return <CropPreview analysis={analysis} fileName={photo.name} />;

  if (analysis.status === "failed") {
    return (
      <div className="mx-auto w-full max-w-2xl">
      <ErrorNotice code={analysis.code}>
        {RETRYABLE.has(analysis.code) && (
          <Button variant="gold" onClick={retry}>
            Try again
          </Button>
        )}
        <Button variant="outline" onClick={clearPhoto}>
          Choose a different photo
        </Button>
      </ErrorNotice>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Panel>
        <div className="grid items-center gap-6 md:grid-cols-[1.1fr_0.9fr]">
          <figure className="grid gap-3">
            <div className="relative mx-auto aspect-[4/3] max-h-[24rem] w-full overflow-hidden rounded-2xl bg-forest-950 ring-1 ring-snow/10">
              {/* A plain <img> on purpose: this is a local blob: URL, which next/image can't optimize. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.previewUrl} alt="The photo you chose" className="size-full object-contain" />
              <ScanEffect />
            </div>
            <figcaption className="flex items-center justify-between gap-3 text-xs text-muted-foreground sm:text-sm">
              <span className="truncate">{photo.name}</span>
              <span className="shrink-0 tabular-nums">{formatBytes(photo.size)}</span>
            </figcaption>
          </figure>

          {analysis.status === "working" && (
            <div aria-live="polite" className="rounded-2xl border border-snow/10 bg-forest-950/50 p-5">
              <p className="flex items-center gap-2 font-semibold">
                <LoaderCircle className="size-5 shrink-0 animate-spin text-gold-400" aria-hidden />
                {STAGE_TEXT[analysis.stage]}
              </p>
              <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-snow/10">
                <div
                  className="absolute inset-y-0 w-2/5 rounded-full bg-gradient-to-r from-berry-500 to-gold-400"
                  style={{ animation: "slide-x 1.4s ease-in-out infinite" }}
                />
              </div>
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <CircleCheck className="size-4 shrink-0" aria-hidden />
                You&rsquo;ll be able to crop it yourself next.
              </p>
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-center">
          <Button variant="outline" className="h-12 px-6" onClick={clearPhoto}>
            <Trash2 aria-hidden />
            Clear photo
          </Button>
        </div>
      </Panel>
    </div>
  );
}

function ScanEffect() {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden")}>
      <div
        className="h-1/3 w-full bg-gradient-to-b from-transparent via-gold-400/30 to-transparent"
        style={{ animation: "scan-y 1.8s ease-in-out infinite" }}
      />
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
