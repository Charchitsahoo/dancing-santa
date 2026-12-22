import type { DanceId, DanceTemplateMeta } from "@/types/dance";

export const DANCES: readonly DanceTemplateMeta[] = [
  {
    id: "bollywood",
    name: "Bollywood Santa",
    tagline: "Bulb-screwing hands, thumkas, bhangra hops and a film-star finish.",
    bpm: 126,
    bars: 6,
    accent: "#ff9f1c",
  },
  {
    id: "hip-hop",
    name: "Hip-Hop Santa",
    tagline: "Arm waves, the running man, a shoulder brush and arms folded.",
    bpm: 100,
    bars: 6,
    accent: "#ff5a5f",
  },
  {
    id: "disco",
    name: "Disco Santa",
    tagline: "Finger points, rolling hands, a spin and that famous pose.",
    bpm: 120,
    bars: 6,
    accent: "#f5c451",
  },
  {
    id: "moonwalk",
    name: "Moonwalk Santa",
    tagline: "A backwards glide, a toe stand and the impossible lean.",
    bpm: 108,
    bars: 6,
    accent: "#c7d2fe",
  },
  {
    id: "breakdance",
    name: "Breakdance Santa",
    tagline: "Toprock, floorwork, a headspin and a freeze.",
    bpm: 112,
    bars: 6,
    accent: "#38bdf8",
  },
  {
    id: "funny",
    name: "Funny Santa",
    tagline: "The chicken, a belly laugh, noodle arms and a slip on the ice.",
    bpm: 124,
    bars: 6,
    accent: "#f472b6",
  },
  {
    id: "edm",
    name: "EDM Party Santa",
    tagline: "Fist pumps, shuffling and a huge jump on the drop.",
    bpm: 128,
    bars: 6,
    accent: "#a78bfa",
  },
  {
    id: "christmas-party",
    name: "Classic Christmas Santa",
    tagline: "Bell ringing, a jig, skating, a pirouette and a bow.",
    bpm: 120,
    bars: 6,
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
