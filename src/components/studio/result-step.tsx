"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, LoaderCircle, RotateCcw, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDance } from "@/config/dances";
import { useBrowserCapabilities } from "@/hooks/use-browser-capabilities";
import { useRequireFace } from "@/hooks/use-require-face";
import { canShareVideo, shareVideo } from "@/lib/share";
import type { RenderStage } from "@/types/render";
import { ErrorNotice } from "./error-notice";
import { useStudio } from "./studio-provider";

const STAGE_TEXT: Record<RenderStage, string> = {
  preparing: "Getting Santa ready…",
  rendering: "Teaching Santa the moves…",
  encoding: "Recording the video…",
  finalizing: "Wrapping it up…",
};

/** Step 4: progress while the video is made, then the player with download and share. */
export function ResultStep() {
  const ready = useRequireFace();
  const router = useRouter();
  const { video, composition, generateVideo, cancelVideo, clearPhoto } = useStudio();
  const capabilities = useBrowserCapabilities();

  // Arriving here with nothing started (a refresh keeps nothing, so this means a stale link) goes back.
  const idle = video.status === "idle";
  useEffect(() => {
    if (ready && idle) router.replace("/create/customize");
  }, [ready, idle, router]);

  if (!ready) return <p className="text-muted-foreground">Taking you back to add a photo…</p>;
  const dance = getDance(composition.danceId);

  if (video.status === "failed") {
    return (
      <div className="grid gap-6">
        <Heading title="That didn't work" text="Nothing was uploaded or lost. Your photo and settings are still here." />
        <ErrorNotice code={video.code}>
          <Button variant="gold" onClick={generateVideo}>
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/create/customize">
              <ArrowLeft aria-hidden />
              Back to customize
            </Link>
          </Button>
        </ErrorNotice>
      </div>
    );
  }

  if (video.status === "working" || video.status === "idle") {
    const progress = video.status === "working" ? video.progress : 0;
    const stage: RenderStage = video.status === "working" ? video.stage : "preparing";
    const percent = Math.round(progress * 100);
    return (
      <div className="grid gap-6">
        <Heading title="Making your video" text={`${dance.name} is getting its moves. Keep this tab open.`} />
        <div
          aria-live="polite"
          className="mx-auto grid w-full max-w-md gap-4 rounded-2xl border border-snow/10 bg-forest-900/70 p-6"
        >
          <p className="flex items-center gap-2 font-semibold">
            <LoaderCircle className="size-5 shrink-0 animate-spin text-gold-400" aria-hidden />
            {STAGE_TEXT[stage]}
          </p>
          <div
            role="progressbar"
            aria-label="Video progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2.5 overflow-hidden rounded-full bg-snow/10"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-berry-500 to-gold-400 transition-[width] duration-200"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-sm tabular-nums text-muted-foreground">{percent}%</p>
          <Button
            variant="outline"
            onClick={() => {
              cancelVideo();
              router.push("/create/customize");
            }}
          >
            <X aria-hidden />
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <DoneView
      key={video.url}
      url={video.url}
      fileName={video.fileName}
      bytes={video.video.blob.size}
      durationSec={video.video.durationSec}
      hasAudio={video.video.hasAudio}
      blob={video.video.blob}
      title={dance.name}
      shareSupported={capabilities.status === "ready" && capabilities.caps.shareFiles === true}
      onStartAgain={clearPhoto}
    />
  );
}

function DoneView({
  url,
  fileName,
  bytes,
  durationSec,
  hasAudio,
  blob,
  title,
  shareSupported,
  onStartAgain,
}: {
  url: string;
  fileName: string;
  bytes: number;
  durationSec: number;
  hasAudio: boolean;
  blob: Blob;
  title: string;
  shareSupported: boolean;
  onStartAgain: () => void;
}) {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const canShare = shareSupported && canShareVideo();

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
      <video
        // The #t fragment makes the browser show the first frame instead of a blank box.
        src={`${url}#t=0.1`}
        controls
        playsInline
        loop
        preload="auto"
        aria-label={`Your ${title} video`}
        className="mx-auto block w-full max-w-xs rounded-2xl bg-forest-900 shadow-2xl shadow-black/40"
        style={{ aspectRatio: "9 / 16" }}
      />

      <div className="grid content-start gap-6">
        <Heading title="Your dancing Santa is ready" text="Press play, then save it or send it to someone who needs a laugh." />

        <p className="text-sm tabular-nums text-muted-foreground">
          {title} · {Math.round(durationSec * 10) / 10} s · {formatBytes(bytes)} · MP4
          {!hasAudio && " · no sound (this browser can't encode audio)"}
        </p>

        <div className="flex flex-wrap gap-3">
          <Button asChild variant="gold" size="lg">
            <a href={url} download={fileName}>
              <Download aria-hidden />
              Download MP4
            </a>
          </Button>
          {canShare && (
            <Button
              variant="default"
              size="lg"
              onClick={async () => {
                const outcome = await shareVideo(blob, fileName, `${title} with my face`);
                setShareNote(outcome === "failed" ? "Sharing didn't work here. Please download the video instead." : null);
              }}
            >
              <Share2 aria-hidden />
              Share
            </Button>
          )}
        </div>
        {shareNote && (
          <p role="status" className="text-sm text-berry-400">
            {shareNote}
          </p>
        )}

        <div className="flex flex-wrap gap-3 border-t border-snow/10 pt-6">
          <Button asChild variant="outline">
            <Link href="/create/customize">
              <ArrowLeft aria-hidden />
              Change settings
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/create" onClick={onStartAgain}>
              <RotateCcw aria-hidden />
              Start again
            </Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          This video only exists on your device. Changing settings or starting again removes it, so download it first.
        </p>
      </div>
    </div>
  );
}

function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted-foreground">{text}</p>
    </div>
  );
}

function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
