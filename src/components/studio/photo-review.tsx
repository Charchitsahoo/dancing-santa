"use client";

import Link from "next/link";
import { ArrowRight, CircleCheck, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AppErrorCode } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { DetectedFace } from "@/types/face";
import type { ImageSize } from "@/types/media";
import { ErrorNotice } from "./error-notice";
import { FaceSpriteCanvas } from "./face-sprite-canvas";
import { useStudio, type Analysis, type PhotoInfo } from "./studio-provider";

const STAGE_TEXT = {
  validating: "Checking your photo…",
  decoding: "Preparing your photo…",
  "loading-model": "Starting face detection… the first time takes a few seconds.",
  detecting: "Looking for a face…",
  "cutting-out": "Cutting out the face…",
} as const;

const RETRYABLE: ReadonlySet<AppErrorCode> = new Set(["FACE_MODEL_LOAD_FAILED", "DETECTION_FAILED"]);

/** Shows the chosen photo, what we found in it, and what to do next. */
export function PhotoReview({ photo }: { photo: PhotoInfo }) {
  const { analysis, clearPhoto, retry, acceptLargestFace } = useStudio();

  const imageSize = analysis.status === "ready" || analysis.status === "failed" ? analysis.imageSize : null;
  const working = analysis.status === "working";
  const faces: DetectedFace[] =
    analysis.status === "ready" ? [analysis.face] : analysis.status === "failed" ? analysis.faces : [];

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
        <figure className="grid gap-3">
          <div
            className="relative mx-auto w-full overflow-hidden rounded-2xl bg-forest-900"
            style={{ aspectRatio: imageSize ? imageSize.width / imageSize.height : 4 / 3, maxHeight: "30rem" }}
          >
            {/* A plain <img> on purpose: this is a local blob: URL, which next/image can't optimize. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.previewUrl} alt="The photo you chose" className="size-full object-contain" />
            {imageSize && faces.length > 0 && <DetectionOverlay imageSize={imageSize} faces={faces} ok={analysis.status === "ready"} />}
            {working && <ScanEffect />}
          </div>
          <figcaption className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <span className="truncate">{photo.name}</span>
            <span className="shrink-0 tabular-nums">{formatBytes(photo.size)}</span>
          </figcaption>
        </figure>

        <div className="grid content-start gap-4">
          <StatusPanel analysis={analysis} />
        </div>
      </div>

      {analysis.status === "failed" && (
        <ErrorNotice code={analysis.code}>
          {analysis.code === "MULTIPLE_FACES" && analysis.bitmap && (
            <Button variant="gold" onClick={acceptLargestFace}>
              Use the largest face
            </Button>
          )}
          {RETRYABLE.has(analysis.code) && (
            <Button variant="gold" onClick={retry}>
              Try again
            </Button>
          )}
          <Button variant="outline" onClick={clearPhoto}>
            Choose a different photo
          </Button>
        </ErrorNotice>
      )}

      {analysis.status !== "failed" && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={clearPhoto}>
            <Trash2 aria-hidden />
            Clear photo
          </Button>
          {analysis.status === "ready" && (
            <Button asChild variant="gold">
              <Link href="/create/dance">
                Choose a dance
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function StatusPanel({ analysis }: { analysis: Analysis }) {
  if (analysis.status === "working") {
    return (
      <div aria-live="polite" className="rounded-xl border border-snow/10 bg-forest-900/70 p-5">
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
      </div>
    );
  }

  if (analysis.status === "ready") {
    return (
      <div aria-live="polite" className="rounded-xl border border-gold-400/30 bg-gold-400/[0.06] p-5">
        <p className="flex items-center gap-2 font-semibold">
          <CircleCheck className="size-5 shrink-0 text-gold-400" aria-hidden />
          Face found
        </p>
        <FaceSpriteCanvas sprite={analysis.sprite} className="mt-4" />
        <p className="mt-3 text-sm text-muted-foreground">
          This cut-out goes under Santa&rsquo;s hat and beard. Detection confidence{" "}
          <span className="tabular-nums text-foreground">{Math.round(analysis.face.score * 100)}%</span>.
        </p>
      </div>
    );
  }

  return null;
}

function DetectionOverlay({ imageSize, faces, ok }: { imageSize: ImageSize; faces: DetectedFace[]; ok: boolean }) {
  const dot = imageSize.width * 0.006;
  return (
    <svg
      viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full"
      aria-hidden
    >
      {faces.map((f, i) => {
        // For several faces, the largest (first) is gold and the others red.
        const colour = ok || i === 0 ? "var(--color-gold-400)" : "var(--color-berry-400)";
        return (
          <g key={i}>
            <rect
              x={f.box.x}
              y={f.box.y}
              width={f.box.width}
              height={f.box.height}
              rx={f.box.width * 0.12}
              fill="none"
              stroke={colour}
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
            />
            {ok &&
              [f.keypoints.rightEye, f.keypoints.leftEye, f.keypoints.noseTip, f.keypoints.mouth].map((p, k) => (
                <circle key={k} cx={p.x * imageSize.width} cy={p.y * imageSize.height} r={dot} fill={colour} />
              ))}
          </g>
        );
      })}
    </svg>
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
