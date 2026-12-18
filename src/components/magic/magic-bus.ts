import type { DanceId } from "@/types/dance";

/**
 * A tiny event bus that lets the effects talk to each other without importing each other:
 * Santa's click, the music analyser and the Surprise timeline all publish here, and the snow,
 * fireworks and overlay layers listen. No dependencies, no re-renders.
 */
export type MagicEvent =
  /** A golden burst with a shockwave. Coordinates are viewport pixels. */
  | { type: "explode"; x: number; y: number; power?: number }
  | { type: "fireworks"; count: number; big?: boolean }
  | { type: "confetti"; count: number }
  /** Temporarily multiplies the amount of snow (1 = normal). */
  | { type: "snow-boost"; level: number; ms: number }
  | { type: "beat"; strength: number; peak: boolean }
  | { type: "flash"; strength?: number }
  | { type: "dance"; id: DanceId };

type Listener = (e: MagicEvent) => void;

const listeners = new Set<Listener>();

/** Subscribes to every event. Returns the unsubscribe function. */
export function onMagic(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitMagic(e: MagicEvent): void {
  // copy first, so a listener that unsubscribes while handling an event can't skip its neighbour
  for (const fn of [...listeners]) fn(e);
}

export function listenerCount(): number {
  return listeners.size;
}

/* ---------------- the page mode ---------------- */

export type MagicMode = "normal" | "surprise";
/** Where the Surprise show is: `merry` is the final "MERRY CHRISTMAS!" screen. */
export type SurprisePhase = "idle" | "show" | "merry";

interface MagicState {
  mode: MagicMode;
  phase: SurprisePhase;
}

let state: MagicState = { mode: "normal", phase: "idle" };
const stateSubs = new Set<() => void>();

export const getMagicState = (): MagicState => state;
export const getMagicMode = (): MagicMode => state.mode;
export function subscribeMagicState(fn: () => void): () => void {
  stateSubs.add(fn);
  return () => {
    stateSubs.delete(fn);
  };
}
export function setMagicState(next: Partial<MagicState>): void {
  const merged = { ...state, ...next };
  if (merged.mode === state.mode && merged.phase === state.phase) return;
  state = merged; // a new object each change, as useSyncExternalStore expects
  for (const fn of [...stateSubs]) fn();
}
