export const DANCE_IDS = [
  "bollywood",
  "hip-hop",
  "disco",
  "moonwalk",
  "breakdance",
  "funny",
  "edm",
  "christmas-party",
] as const;

export type DanceId = (typeof DANCE_IDS)[number];

/** Catalogue data for a dance. The motion itself lives in src/features/santa (Phase 4). */
export interface DanceTemplateMeta {
  id: DanceId;
  name: string;
  tagline: string;
  /** Beats per minute; the motion curves and the music are both driven by this. */
  bpm: number;
  /** Length of the clip in 4/4 bars. Duration is derived from bpm and bars. */
  bars: number;
  /** Accent colour used for the card and the stage lights (hex). */
  accent: string;
}

export interface BackgroundSceneMeta {
  id: BackgroundId;
  name: string;
  description: string;
  /** Gradient stops from top to bottom (hex). The scene renderer adds detail on top. */
  sky: readonly [string, string, string];
}

export const BACKGROUND_IDS = [
  "snowy-night",
  "fireplace",
  "workshop",
  "candy-lane",
  "aurora",
] as const;

export type BackgroundId = (typeof BACKGROUND_IDS)[number];
