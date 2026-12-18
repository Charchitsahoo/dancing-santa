"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Pause, Play } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DANCES, formatDuration, getDanceDurationSec } from "@/config/dances";
import { useRequireFace } from "@/hooks/use-require-face";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { StagePreview } from "./stage-preview";
import { useStudio } from "./studio-provider";

/** Step 2: pick the dance. The chosen card plays live with the person's own face on Santa. */
export function DanceStep() {
  const ready = useRequireFace();
  const { composition, setDance } = useStudio();
  const reducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);

  if (!ready) return <p className="text-muted-foreground">Taking you back to add a photo…</p>;

  const playing = !reducedMotion && !paused;

  return (
    <div className="grid gap-8">
      <fieldset>
        <legend className="sr-only">Dance style</legend>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {DANCES.map((dance) => {
            const selected = composition.danceId === dance.id;
            return (
              <label
                key={dance.id}
                className={cn(
                  "group relative grid cursor-pointer content-start gap-3 rounded-2xl border p-2.5 transition-[border-color,background-color,transform]",
                  "has-[input:focus-visible]:ring-[3px] has-[input:focus-visible]:ring-ring/70",
                  selected
                    ? "border-gold-400 bg-gold-400/[0.08]"
                    : "border-snow/10 bg-forest-900/60 hover:border-snow/30",
                )}
              >
                <input
                  type="radio"
                  name="dance"
                  value={dance.id}
                  checked={selected}
                  onChange={() => setDance(dance.id)}
                  className="sr-only"
                />
                <div className="relative overflow-hidden rounded-xl">
                  <StagePreview
                    danceId={dance.id}
                    backgroundId={composition.backgroundId}
                    face={ready}
                    adjustment={composition.faceAdjustment}
                    playing={selected && playing}
                    label={`${dance.name} preview with your face`}
                  />
                  {selected && (
                    <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-gold-400 text-forest-950">
                      <Check className="size-4" aria-hidden />
                      <span className="sr-only">Selected</span>
                    </span>
                  )}
                </div>
                <div className="px-1 pb-1">
                  <p className="font-semibold leading-tight">{dance.name}</p>
                  <p className="mt-1 text-xs leading-snug text-muted-foreground">{dance.tagline}</p>
                  <p className="mt-2 text-xs tabular-nums text-gold-300">
                    {formatDuration(getDanceDurationSec(dance))} · {dance.bpm} BPM
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>

      {reducedMotion && (
        <p className="text-sm text-muted-foreground">
          Your device asks for less motion, so previews are paused. You can still pick any dance.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline">
          <Link href="/create">
            <ArrowLeft aria-hidden />
            Change photo
          </Link>
        </Button>
        {!reducedMotion && (
          <Button variant="outline" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
            {paused ? "Play preview" : "Pause preview"}
          </Button>
        )}
        <Button asChild variant="gold" className="sm:ml-auto">
          <Link href="/create/customize">
            Customize
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
