"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clapperboard, Pause, Play, RotateCcw } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { BACKGROUNDS } from "@/config/backgrounds";
import { DANCES } from "@/config/dances";
import { useRequireFace } from "@/hooks/use-require-face";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { ADJUSTMENT_LIMITS } from "@/features/santa/face-placement";
import { cn } from "@/lib/utils";
import { NEUTRAL_FACE_ADJUSTMENT, type FaceAdjustment } from "@/types/face";
import { StagePreview } from "./stage-preview";
import { useStudio } from "./studio-provider";

/** Step 3: backgrounds, dance and face adjustment, with a live preview. */
export function CustomizeStep() {
  const ready = useRequireFace();
  const { composition, video, generateVideo, setDance, setBackground, setFaceAdjustment, resetFaceAdjustment } =
    useStudio();
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);

  if (!ready) return <p className="text-muted-foreground">Taking you back to add a photo…</p>;

  const playing = !reducedMotion && !paused;
  const adjusted = (Object.keys(NEUTRAL_FACE_ADJUSTMENT) as (keyof FaceAdjustment)[]).some(
    (k) => composition.faceAdjustment[k] !== NEUTRAL_FACE_ADJUSTMENT[k],
  );
  const dance = DANCES.find((d) => d.id === composition.danceId)!;
  const background = BACKGROUNDS.find((b) => b.id === composition.backgroundId)!;

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
      <div className="grid gap-3 md:sticky md:top-24">
        <StagePreview
          danceId={composition.danceId}
          backgroundId={composition.backgroundId}
          face={ready}
          adjustment={composition.faceAdjustment}
          playing={playing}
          label={`${dance.name} on the ${background.name} background, wearing your face`}
          className="mx-auto w-full max-w-xs shadow-2xl shadow-black/40"
        />
        <Button
          variant="outline"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          className="mx-auto"
        >
          {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          {paused ? "Play preview" : "Pause preview"}
        </Button>
        {reducedMotion && (
          <p className="text-center text-sm text-muted-foreground">
            Your device asks for less motion. Press Play to watch anyway.
          </p>
        )}
      </div>

      <div className="grid gap-8">
        <Section title="Dance">
          <div role="radiogroup" aria-label="Dance style" className="flex flex-wrap gap-2">
            {DANCES.map((d) => (
              <Choice
                key={d.id}
                name="dance"
                checked={composition.danceId === d.id}
                onSelect={() => setDance(d.id)}
              >
                {d.name.replace(" Santa", "")}
              </Choice>
            ))}
          </div>
        </Section>

        <Section title="Background">
          <div role="radiogroup" aria-label="Background" className="grid grid-cols-5 gap-2 sm:gap-3">
            {BACKGROUNDS.map((b) => {
              const selected = composition.backgroundId === b.id;
              return (
                <label
                  key={b.id}
                  className={cn(
                    "grid cursor-pointer gap-1.5 rounded-xl border p-1.5 text-center transition-colors",
                    "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/70",
                    selected ? "border-gold-400 bg-gold-400/[0.08]" : "border-snow/10 hover:border-snow/30",
                  )}
                >
                  <input
                    type="radio"
                    name="background"
                    value={b.id}
                    checked={selected}
                    onChange={() => setBackground(b.id)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className="aspect-[3/4] rounded-lg"
                    style={{ background: `linear-gradient(${b.sky[0]}, ${b.sky[1]} 55%, ${b.sky[2]})` }}
                  />
                  <span className="text-[0.7rem] font-semibold leading-tight sm:text-xs">{b.name}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{background.description}</p>
        </Section>

        <Section
          title="Fit your face"
          action={
            <Button variant="ghost" size="sm" onClick={resetFaceAdjustment} disabled={!adjusted}>
              <RotateCcw aria-hidden />
              Reset
            </Button>
          }
        >
          <div className="grid gap-4">
            <Slider
              label="Left / right"
              limits={ADJUSTMENT_LIMITS.offsetX}
              value={composition.faceAdjustment.offsetX}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(offsetX) => setFaceAdjustment({ offsetX })}
            />
            <Slider
              label="Up / down"
              limits={ADJUSTMENT_LIMITS.offsetY}
              value={composition.faceAdjustment.offsetY}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(offsetY) => setFaceAdjustment({ offsetY })}
            />
            <Slider
              label="Size"
              limits={ADJUSTMENT_LIMITS.scale}
              value={composition.faceAdjustment.scale}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(scale) => setFaceAdjustment({ scale })}
            />
            <Slider
              label="Tilt"
              limits={ADJUSTMENT_LIMITS.rotationDeg}
              value={composition.faceAdjustment.rotationDeg}
              format={(v) => `${v}°`}
              onChange={(rotationDeg) => setFaceAdjustment({ rotationDeg })}
            />
          </div>
        </Section>

        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline">
            <Link href="/create/dance">
              <ArrowLeft aria-hidden />
              Back to dances
            </Link>
          </Button>
          <Button
            variant="gold"
            size="lg"
            className="sm:ml-auto"
            aria-describedby="make-video-note"
            onClick={() => {
              // A video that already matches these settings is reused instead of made again.
              if (video.status !== "done") generateVideo();
              router.push("/create/result");
            }}
          >
            <Clapperboard aria-hidden />
            Make my video
          </Button>
          <p id="make-video-note" className="w-full text-sm text-muted-foreground sm:text-right">
            Made on your device in under a minute. Keep this tab open while it works.
          </p>
        </div>
      </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Choice({
  name,
  checked,
  onSelect,
  children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
        "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/70",
        checked ? "border-gold-400 bg-gold-400 text-forest-950" : "border-snow/20 bg-snow/5 hover:bg-snow/10",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  );
}

function Slider({
  label,
  limits,
  value,
  format,
  onChange,
}: {
  label: string;
  limits: { min: number; max: number; step: number };
  value: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id} className="tabular-nums text-muted-foreground">
          {format(value)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={limits.min}
        max={limits.max}
        step={limits.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 w-full cursor-pointer accent-[var(--color-gold-400)]"
      />
    </div>
  );
}
