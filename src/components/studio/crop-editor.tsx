"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import {
  Camera,
  LoaderCircle,
  Minus,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  ScanFace,
  Sparkles,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CROP_FRAME, FACE_SPRITE } from "@/config/face";
import { cropAreaForFace, cropForFace, defaultCropArea, normalizeRotation, type CropSettings } from "@/features/face";
import { areaToPixels } from "@/features/face/crop-math";
import { cn } from "@/lib/utils";
import { BitmapCanvas } from "./bitmap-canvas";
import { ErrorNotice } from "./error-notice";
import { ActionBar, Panel, PanelHeading } from "./panel";
import { PrivacyNote } from "./privacy-note";
import { useStudio, type CropReason, type CroppingAnalysis } from "./studio-provider";

/** The photo the editor shows is a lighter copy of the decoded one; crops are in percent, so it needn't match. */
const DISPLAY_LONG_EDGE = 1400;

const REASON_TEXT: Record<CropReason, string> = {
  manual: "Drag the photo and zoom until your face fills the oval, with your eyes on the two dots.",
  "no-face": "We couldn't spot a face automatically, and that's okay. Drag the photo and zoom until your face fills the oval.",
  several: "We found more than one face. Tap yours below, or drag the photo yourself.",
  "no-detector": "Automatic detection isn't available right now, but you can still place your face by hand.",
  adjust: "Move the photo or zoom until your face sits inside the oval, with your eyes on the two dots.",
};

/** Turns the decoded photo into a blob: URL the cropper can display. Revoked when no longer needed. */
function useDisplayUrl(source: ImageBitmap): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let made: string | null = null;
    const k = Math.min(1, DISPLAY_LONG_EDGE / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.width * k);
    canvas.height = Math.round(source.height * k);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    try {
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    } catch {
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (!blob || cancelled) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      "image/jpeg",
      0.92,
    );
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [source]);
  return url;
}

/** Size of an element, kept up to date. */
function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

const ZOOM_MAX_LN = Math.log(CROP_FRAME.maxZoom);

/**
 * Manual face cropping. The person drags the photo under a fixed square frame, zooms and turns it
 * until the face sits in the oval, then asks for a preview. Detected faces are offered as a
 * starting point, never as a requirement.
 */
export function CropEditor({ analysis }: { analysis: CroppingAnalysis }) {
  const { applyCrop, cancelAdjust, clearPhoto } = useStudio();
  const { source, imageSize, faces, crop: initial, reason, applying, error, previous } = analysis;

  const displayUrl = useDisplayUrl(source);
  const [stageRef, stage] = useElementSize<HTMLDivElement>();
  const frame = Math.floor(Math.min(stage.width, stage.height) * 0.86);

  // The cropper restores a saved crop only when it mounts, so choosing another face or pressing
  // "reset" remounts it with the new starting crop.
  const [start, setStart] = useState<CropSettings>(initial);
  const [instance, setInstance] = useState(0);
  const [point, setPoint] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(initial.rotation);
  const [area, setArea] = useState<Area | null>(null);
  const [faceIndex, setFaceIndex] = useState<number | null>(initial.faceIndex);

  const restart = useCallback((next: CropSettings) => {
    setStart(next);
    setRotation(next.rotation);
    setFaceIndex(next.faceIndex);
    setArea(null);
    setInstance((n) => n + 1);
  }, []);

  const pickFace = (index: number) => restart(cropForFace(faces[index], imageSize, index));
  const startOver = () => restart({ area: defaultCropArea(imageSize), rotation: 0, faceIndex: null });

  const rotate = (deg: number) => setRotation((r) => normalizeRotation(r + deg));

  const onDone = () => {
    if (!area) return;
    applyCrop({ area, rotation, faceIndex });
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      <Panel>
        <PanelHeading title="Position your face inside the frame.">{REASON_TEXT[reason]}</PanelHeading>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-8">
          {/* The stage: the photo moves, the frame stays put. */}
          <div
            ref={stageRef}
            className="relative mx-auto h-[min(54svh,26rem)] w-full touch-none overflow-hidden rounded-2xl bg-forest-950 ring-1 ring-snow/10 sm:h-[min(62svh,32rem)]"
            data-testid="crop-stage"
          >
            {displayUrl && frame > 0 && (
              <Cropper
                key={instance}
                image={displayUrl}
                crop={point}
                zoom={zoom}
                rotation={rotation}
                aspect={1}
                minZoom={1}
                maxZoom={CROP_FRAME.maxZoom}
                zoomSpeed={0.6}
                keyboardStep={8}
                objectFit="cover"
                cropShape="rect"
                showGrid={false}
                cropSize={{ width: frame, height: frame }}
                initialCroppedAreaPercentages={start.area}
                onCropChange={setPoint}
                onZoomChange={setZoom}
                onRotationChange={(r) => setRotation(normalizeRotation(r))}
                onCropComplete={(pct) => setArea(pct)}
                style={{
                  containerStyle: { background: "transparent" },
                  cropAreaStyle: {
                    border: "2px solid rgb(255 255 255 / 0.4)",
                    borderRadius: "1rem",
                    color: "rgb(4 12 9 / 0.74)",
                  },
                }}
              />
            )}
            {!displayUrl && (
              <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                <LoaderCircle className="size-6 animate-spin" aria-hidden />
              </div>
            )}

            {frame > 0 && <FrameGuide size={frame} />}
            <p className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5 text-xs text-snow/70">
              <Move className="size-3.5" aria-hidden />
              Drag to move · pinch or scroll to zoom
            </p>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-5">
            <div className="grid gap-5 rounded-2xl border border-snow/10 bg-forest-950/50 p-4 sm:p-5">
              <SliderRow label="Zoom" htmlFor="crop-zoom" value={`${zoom.toFixed(1)}×`}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-10"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(1, z / 1.25))}
                >
                  <Minus aria-hidden />
                </Button>
                <input
                  id="crop-zoom"
                  type="range"
                  min={0}
                  max={ZOOM_MAX_LN}
                  step={0.01}
                  value={Math.log(zoom)}
                  onChange={(e) => setZoom(Math.exp(Number(e.target.value)))}
                  className="h-10 min-w-0 flex-1 accent-gold-400"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-10"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(CROP_FRAME.maxZoom, z * 1.25))}
                >
                  <Plus aria-hidden />
                </Button>
              </SliderRow>

              <SliderRow label="Rotate" htmlFor="crop-rotation" value={`${Math.round(rotation)}°`}>
                <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Rotate 90 degrees left" onClick={() => rotate(-90)}>
                  <RotateCcw aria-hidden />
                </Button>
                <input
                  id="crop-rotation"
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                  className="h-10 min-w-0 flex-1 accent-gold-400"
                />
                <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Rotate 90 degrees right" onClick={() => rotate(90)}>
                  <RotateCw aria-hidden />
                </Button>
              </SliderRow>
            </div>

            {faces.length > 0 && (
              <div className="grid gap-3">
                <p className="text-sm font-semibold">{faces.length === 1 ? "Detected face" : `Detected faces (${faces.length})`}</p>
                <ul className="flex flex-wrap gap-3">
                  {faces.slice(0, 8).map((face, i) => (
                    <li key={i}>
                      <FaceChoice
                        source={source}
                        imageSize={imageSize}
                        face={face}
                        number={i + 1}
                        selected={faceIndex === i}
                        onSelect={() => pickFace(i)}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {faces.length > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={() => pickFace(faceIndex ?? 0)}>
                  <ScanFace aria-hidden />
                  Snap to detected face
                </Button>
              )}
              <Button type="button" variant="ghost" size="sm" onClick={startOver}>
                <Undo2 aria-hidden />
                Start over
              </Button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-6">
            <ErrorNotice code={error} />
          </div>
        )}

        <ActionBar
          secondary={
            <>
              <Button type="button" variant="outline" className="h-12 px-6" onClick={clearPhoto} disabled={applying}>
                <Camera aria-hidden />
                Retake
              </Button>
              {previous && (
                <Button type="button" variant="outline" className="h-12 px-6" onClick={cancelAdjust} disabled={applying}>
                  Cancel
                </Button>
              )}
            </>
          }
          primary={
            <Button type="button" variant="gold" className="h-12 px-8 text-base" onClick={onDone} disabled={!area || applying}>
              {applying ? <LoaderCircle className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
              {applying ? "Cutting out your face…" : "Preview crop"}
            </Button>
          }
        />
      </Panel>
      <PrivacyNote />
    </div>
  );
}

/** A labelled control row: name and current value above, then the buttons and slider on one line. */
function SliderRow({ label, htmlFor, value, children }: { label: string; htmlFor: string; value: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between text-sm">
        <label htmlFor={htmlFor} className="font-semibold">
          {label}
        </label>
        <span className="tabular-nums text-muted-foreground">{value}</span>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

/** The oval and eye marks drawn over the stage. Same shape as the mask that cuts the face out. */
function FrameGuide({ size }: { size: number }) {
  const { cx, cy, rx, ry } = FACE_SPRITE.mask;
  const eyeY = FACE_SPRITE.eyeMidY * 100;
  const half = (FACE_SPRITE.eyeDistance / 2) * 100;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      aria-hidden
      data-testid="crop-guide"
    >
      <ellipse
        cx={cx * 100}
        cy={cy * 100}
        rx={rx * 100}
        ry={ry * 100}
        fill="none"
        stroke="var(--color-gold-400)"
        strokeWidth={0.9}
        strokeDasharray="3 2.2"
        vectorEffect="non-scaling-stroke"
        style={{ strokeWidth: 2 }}
      />
      <circle cx={50 - half} cy={eyeY} r={1.5} fill="var(--color-gold-400)" opacity={0.95} />
      <circle cx={50 + half} cy={eyeY} r={1.5} fill="var(--color-gold-400)" opacity={0.95} />
    </svg>
  );
}

function FaceChoice({
  source,
  imageSize,
  face,
  number,
  selected,
  onSelect,
}: {
  source: ImageBitmap;
  imageSize: { width: number; height: number };
  face: CroppingAnalysis["faces"][number];
  number: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const region = useMemo(() => {
    const a = areaToPixels(cropAreaForFace(face, imageSize), imageSize);
    return { x: a.x, y: a.y, width: a.width, height: a.height };
  }, [face, imageSize]);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Use face ${number}`}
      className={cn(
        "relative size-16 overflow-hidden rounded-xl ring-2 outline-none transition focus-visible:ring-gold-300",
        selected ? "ring-gold-400" : "ring-snow/15 hover:ring-snow/40",
      )}
    >
      <BitmapCanvas bitmap={source} region={region} pixels={96} label={`Face ${number}`} className="size-full" />
      <span className="absolute bottom-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-forest-950/80 text-[0.7rem] font-semibold">
        {number}
      </span>
    </button>
  );
}
