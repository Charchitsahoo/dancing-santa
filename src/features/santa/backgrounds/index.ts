import type { BackgroundId } from "@/types/dance";
import { aurora } from "./aurora";
import { candyLane } from "./candy-lane";
import { fireplace } from "./fireplace";
import type { BackgroundPainter } from "./helpers";
import { snowyNight } from "./snowy-night";
import { workshop } from "./workshop";

export { STAGE, type BackgroundPainter } from "./helpers";

const FACTORIES: Record<BackgroundId, () => BackgroundPainter> = {
  "snowy-night": snowyNight,
  fireplace,
  workshop,
  "candy-lane": candyLane,
  aurora,
};

export function createBackgroundPainter(id: BackgroundId): BackgroundPainter {
  return FACTORIES[id]();
}
