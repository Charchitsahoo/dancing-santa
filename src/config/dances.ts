import type { DanceId, DanceTemplateMeta } from "@/types/dance";

export const DANCES: readonly DanceTemplateMeta[] = [
  {
    id: "disco",
    name: "Disco Santa",
    tagline: "Finger points, hip sways and a mirror-ball glow.",
    bpm: 120,
    bars: 4,
    accent: "#f5c451",
  },
  {
    id: "hip-hop",
    name: "Hip-Hop Santa",
    tagline: "Head bobs, shoulder bounces and a big finish.",
    bpm: 96,
    bars: 3,
    accent: "#ff5a5f",
  },
  {
    id: "bollywood",
    name: "Bollywood Santa",
    tagline: "Bulb-screwing hands, shoulder shimmies and pure joy.",
    bpm: 120,
    bars: 5,
    accent: "#ff9f1c",
  },
  {
    id: "moonwalk",
    name: "Moonwalk Santa",
    tagline: "Smooth glides, a hat tip and a toe stand.",
    bpm: 100,
    bars: 4,
    accent: "#c7d2fe",
  },
  {
    id: "christmas-party",
    name: "Christmas Party Santa",
    tagline: "Jumps, claps and a full-belly wiggle.",
    bpm: 126,
    bars: 5,
    accent: "#4ade80",
  },
] as const;

/** Seconds of video for a dance: bars × 4 beats × seconds per beat. */
export function getDanceDurationSec(dance: Pick<DanceTemplateMeta, "bpm" | "bars">): number {
  return (dance.bars * 4 * 60) / dance.bpm;
}

export function formatDuration(seconds: number): string {
  return `${seconds.toFixed(1).replace(/\.0$/, "")}s`;
}

export function getDance(id: DanceId): DanceTemplateMeta {
  const dance = DANCES.find((d) => d.id === id);
  if (!dance) throw new Error(`Unknown dance: ${id}`);
  return dance;
}
