import type { BackgroundId, BackgroundSceneMeta } from "@/types/dance";

/**
 * Backgrounds are drawn in code (Phase 4), so there are no image files to download.
 * These colours are the base gradient each scene is painted on.
 */
export const BACKGROUNDS: readonly BackgroundSceneMeta[] = [
  {
    id: "snowy-night",
    name: "Snowy Night",
    description: "Falling snow over a sleeping village.",
    sky: ["#0b1d3a", "#16325c", "#2b4a78"],
  },
  {
    id: "fireplace",
    name: "Cozy Fireplace",
    description: "Stockings, warm firelight and a crackling hearth.",
    sky: ["#2a0f0a", "#5c1f12", "#a3401c"],
  },
  {
    id: "workshop",
    name: "North Pole Workshop",
    description: "Shelves of toys and strings of lights.",
    sky: ["#0f2a1d", "#1c4a32", "#2f6b4a"],
  },
  {
    id: "candy-lane",
    name: "Candy Cane Lane",
    description: "Peppermint stripes and sugar-dusted trees.",
    sky: ["#3b0a1a", "#7a1530", "#d94a64"],
  },
  {
    id: "aurora",
    name: "Aurora Sky",
    description: "Northern lights over snowy pines.",
    sky: ["#04121f", "#0b2e3a", "#12594f"],
  },
] as const;

export const DEFAULT_BACKGROUND_ID: BackgroundId = "snowy-night";

export function getBackground(id: BackgroundId): BackgroundSceneMeta {
  const bg = BACKGROUNDS.find((b) => b.id === id);
  if (!bg) throw new Error(`Unknown background: ${id}`);
  return bg;
}
