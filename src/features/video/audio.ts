import { getDance } from "@/config/dances";
import type { DanceId } from "@/types/dance";

/**
 * The soundtrack is synthesized from scratch in plain JavaScript: drums, a bass line and
 * sleigh-bell notes, all original. No audio files, no licensing, and it runs anywhere
 * (including a Web Worker, where the Web Audio API isn't available).
 */

export const AUDIO_SAMPLE_RATE = 44_100;

interface Groove {
  /** 16 steps per bar (sixteenth notes): 1 = hit. */
  kick: string;
  snare: string;
  hat: string;
  openHat: string;
  /** Bass note per step as semitones above `rootHz`; "." is silence. Cycles through bars. */
  bass: string[];
  rootHz: number;
  /** Bell melody as scale degrees per step; "." is silence. */
  bells: string;
  /** Swing: delay applied to off-sixteenths, as a fraction of a step. */
  swing: number;
}

// Notes in a major pentatonic scale (semitones). Degrees 0-9 index into it, wrapping up an octave.
const PENTATONIC = [0, 2, 4, 7, 9];

const GROOVES: Record<DanceId, Groove> = {
  disco: {
    kick: "1000100010001000",
    snare: "0000100000001000",
    hat: "0010001000100010",
    openHat: "0010001000100010",
    bass: ["0", ".", "0", "12", ".", "7", ".", "0", "5", ".", "5", "12", ".", "7", ".", "5"],
    rootHz: 55,
    bells: "5.7.9.7.5.7.9.>",
    swing: 0,
  },
  "hip-hop": {
    kick: "1000001000100000",
    snare: "0000100000001000",
    hat: "1010101010101010",
    openHat: "0000000000000010",
    bass: ["0", ".", ".", ".", ".", ".", "0", ".", "3", ".", ".", ".", "5", ".", ".", "."],
    rootHz: 49,
    bells: "..4...2.....3...",
    swing: 0.22,
  },
  bollywood: {
    kick: "1001001010010010",
    snare: "0000100000101000",
    hat: "1111111111111111",
    openHat: "0000000000000000",
    bass: ["0", ".", "0", ".", "5", ".", "5", ".", "7", ".", "7", ".", "5", ".", "3", "."],
    rootHz: 55,
    bells: "9.7.5.7.9.>.7.5.",
    swing: 0,
  },
  moonwalk: {
    kick: "1000000010000000",
    snare: "0000100000001000",
    hat: "0010001000100010",
    openHat: "0000000000000000",
    bass: ["0", ".", ".", "0", ".", ".", "7", ".", "5", ".", ".", "5", ".", ".", "3", "."],
    rootHz: 46,
    bells: "4...2...3...5...",
    swing: 0.12,
  },
  breakdance: {
    kick: "1001001000100100",
    snare: "0000100000001000",
    hat: "1011101110111011",
    openHat: "0000000000000100",
    bass: ["0", ".", ".", "0", ".", ".", "3", ".", "0", ".", "5", ".", ".", "3", ".", "."],
    rootHz: 52,
    bells: "..7...5...7.9...",
    swing: 0.1,
  },
  funny: {
    kick: "1000000010000000",
    snare: "0000100000001000",
    hat: "0010001000100011",
    openHat: "0000000000000000",
    bass: ["0", ".", ".", ".", "7", ".", ".", ".", "0", ".", ".", ".", "7", ".", "5", "3"],
    rootHz: 65,
    bells: "5.6.5...7.8.7.9.",
    swing: 0.16,
  },
  edm: {
    kick: "1000100010001000",
    snare: "0000100000001000",
    hat: "1010101010101010",
    openHat: "0010001000100010",
    bass: [".", ".", "0", "0", ".", ".", "0", "0", ".", ".", "7", "7", ".", ".", "5", "12"],
    rootHz: 49,
    bells: "9.9.>.9.7.9.>.>.",
    swing: 0,
  },
  "christmas-party": {
    kick: "1000001010000010",
    snare: "0000100000001000",
    hat: "0101010101010101",
    openHat: "0000000000000000",
    bass: ["0", ".", "12", ".", "0", ".", "12", ".", "5", ".", "17", ".", "7", ".", "19", "."],
    rootHz: 58,
    bells: "7.9.>.9.7.5.7.9.",
    swing: 0,
  },
};

/** A small deterministic noise source, so the same dance always produces the same sound. */
function makeNoise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

const semitone = (hz: number, n: number) => hz * Math.pow(2, n / 12);

/** Degree character to a frequency: "0".."9" climb the pentatonic scale, ">" is the octave above 9. */
function bellHz(ch: string): number | null {
  if (ch === ".") return null;
  const degree = ch === ">" ? 10 : Number(ch);
  if (!Number.isFinite(degree)) return null;
  const octave = Math.floor(degree / PENTATONIC.length);
  const note = PENTATONIC[degree % PENTATONIC.length] + 12 * octave;
  return semitone(523.25, note); // From C5.
}

/** Number of samples for a clip of `durationSec`. */
export function soundtrackLength(durationSec: number, sampleRate = AUDIO_SAMPLE_RATE): number {
  return Math.round(durationSec * sampleRate);
}

/**
 * Mono soundtrack for a dance, exactly as long as the video, in [-1, 1].
 * It starts and ends with a short fade so there are no clicks.
 */
export function synthesizeSoundtrack(danceId: DanceId, sampleRate = AUDIO_SAMPLE_RATE): Float32Array {
  const dance = getDance(danceId);
  const groove = GROOVES[danceId];
  const stepSec = 60 / dance.bpm / 4;
  const steps = dance.bars * 16;
  const total = soundtrackLength(steps * stepSec, sampleRate);
  const out = new Float32Array(total);
  const noise = makeNoise(7 + danceId.length);

  const add = (start: number, length: number, voice: (n: number, t: number) => number) => {
    const from = Math.max(0, Math.round(start * sampleRate));
    const to = Math.min(total, from + Math.round(length * sampleRate));
    for (let i = from; i < to; i++) out[i] += voice(i - from, (i - from) / sampleRate);
  };

  for (let step = 0; step < steps; step++) {
    const inBar = step % 16;
    const swing = inBar % 2 === 1 ? groove.swing * stepSec : 0;
    const at = step * stepSec + swing;

    if (groove.kick[inBar] === "1") {
      let phase = 0;
      add(at, 0.3, (_n, t) => {
        phase += (2 * Math.PI * (45 + 95 * Math.exp(-t * 32))) / sampleRate;
        return Math.sin(phase) * Math.exp(-t * 9) * 0.85;
      });
    }

    if (groove.snare[inBar] === "1") {
      add(at, 0.2, (_n, t) => (noise() * 0.5 + Math.sin(2 * Math.PI * 190 * t) * 0.35) * Math.exp(-t * 22));
    }

    if (groove.hat[inBar] === "1") {
      let prev = 0;
      add(at, 0.07, (_n, t) => {
        const x = noise();
        const hp = x - prev; // A crude high-pass: keeps the fizzy part of the noise.
        prev = x;
        return hp * Math.exp(-t * 70) * 0.22;
      });
    }
    if (groove.openHat[inBar] === "1" && groove.hat[inBar] !== "1") {
      let prev = 0;
      add(at, 0.25, (_n, t) => {
        const x = noise();
        const hp = x - prev;
        prev = x;
        return hp * Math.exp(-t * 14) * 0.18;
      });
    }

    // a crash where each phrase of eight counts begins, and a fill leading into it, like the choreography
    if (step % 32 === 0) {
      let prev = 0;
      add(at, 1.1, (_n, t) => {
        const x = noise();
        const hp = x - prev;
        prev = x;
        return hp * Math.exp(-t * 4) * 0.2;
      });
    }
    if (step % 32 >= 28 && groove.snare[inBar] !== "1") {
      add(at, 0.12, (_n, t) => (noise() * 0.4 + Math.sin(2 * Math.PI * (170 + 25 * (step % 4)) * t) * 0.4) * Math.exp(-t * 26) * 0.7);
    }

    const bassNote = groove.bass[inBar];
    if (bassNote !== ".") {
      const hz = semitone(groove.rootHz, Number(bassNote));
      add(at, stepSec * 1.9, (_n, t) => {
        const env = Math.min(1, t * 200) * Math.exp(-t * 4.5);
        const w = Math.sin(2 * Math.PI * hz * t) + 0.4 * Math.sin(4 * Math.PI * hz * t) + 0.15 * Math.sin(6 * Math.PI * hz * t);
        return w * env * 0.3;
      });
    }

    const bell = bellHz(groove.bells[inBar]);
    if (bell) {
      add(at, 0.9, (_n, t) => {
        const env = Math.min(1, t * 400) * Math.exp(-t * 4.2);
        const w = Math.sin(2 * Math.PI * bell * t) + 0.45 * Math.sin(2 * Math.PI * bell * 2.76 * t) + 0.2 * Math.sin(2 * Math.PI * bell * 5.4 * t);
        return w * env * 0.11;
      });
    }
  }

  // Soft-clip anything hot, normalize to a comfortable peak, then fade the edges.
  let peak = 0;
  for (let i = 0; i < total; i++) {
    out[i] = Math.tanh(out[i] * 1.2);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  const gain = peak > 0 ? 0.8 / peak : 1;
  const fadeIn = Math.round(0.02 * sampleRate);
  const fadeOut = Math.round(0.25 * sampleRate);
  for (let i = 0; i < total; i++) {
    let g = gain;
    if (i < fadeIn) g *= i / fadeIn;
    if (i >= total - fadeOut) g *= (total - 1 - i) / fadeOut;
    out[i] *= g;
  }
  return out;
}
