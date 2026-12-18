"use client";

import { useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { DANCES, formatDuration, getDanceDurationSec } from "@/config/dances";
import { cn } from "@/lib/utils";
import type { DanceId } from "@/types/dance";

/**
 * Five dance cards. Only one Santa animates at a time, which keeps the page light on phones:
 * the Preview button on each card picks which one, so it works the same with mouse, touch and keyboard.
 * The card's heading and details are plain HTML, so the section reads fine without JS.
 */
export function DanceShowcase({ art }: { art: Record<DanceId, ReactNode> }) {
  const [activeId, setActiveId] = useState<DanceId | null>(null);

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {DANCES.map((dance) => {
        const playing = activeId === dance.id;
        return (
          <li
            key={dance.id}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-snow/10 bg-forest-900/80 transition-colors hover:border-snow/25"
          >
            <div
              className="relative px-4 pt-5"
              style={{
                background: `radial-gradient(70% 60% at 50% 55%, ${dance.accent}38, transparent 72%)`,
              }}
            >
              {/* The figure is drawn on the server and passed in, so its artwork never ships as JavaScript. */}
              <div
                data-santa-paused={!playing}
                className={cn("mx-auto h-52 w-fit transition-transform duration-300", playing && "scale-105")}
              >
                {art[dance.id]}
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xl font-semibold leading-tight">{dance.name}</h3>
                <span className="shrink-0 rounded-full bg-snow/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-gold-200">
                  {formatDuration(getDanceDurationSec(dance))}
                </span>
              </div>
              <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{dance.tagline}</p>
              <button
                type="button"
                aria-pressed={playing}
                aria-label={`${playing ? "Pause" : "Play"} ${dance.name} preview`}
                onClick={() => setActiveId(playing ? null : dance.id)}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-snow/20 bg-snow/5 text-sm font-semibold outline-none transition-colors hover:bg-snow/10 focus-visible:ring-[3px] focus-visible:ring-ring/60"
              >
                {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                {playing ? "Pause" : "Preview"}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
