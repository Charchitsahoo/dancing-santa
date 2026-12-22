import { getDance } from "@/config/dances";
import type { DanceId } from "@/types/dance";
import { danceAt } from "./choreography";
import type { Pose } from "./pose";
import { ROUTINES } from "./routines";

/** Santa's pose at a beat of the dance (fractions welcome). Loops, so any beat number is fine. */
export function getPoseAtBeat(id: DanceId, beat: number): Pose {
  return danceAt(ROUTINES[id], beat);
}

/** Santa's pose `tSec` seconds into the dance, at the dance's own tempo. */
export function getPose(id: DanceId, tSec: number): Pose {
  return getPoseAtBeat(id, (tSec * getDance(id).bpm) / 60);
}
