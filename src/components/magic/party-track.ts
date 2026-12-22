/**
 * Facts about public/audio/santa-party.mp3, the site's own party track (rendered by
 * scripts/music/make_party_track.py; keep the numbers in step with that script).
 *
 * Because the tempo and the arrangement are known exactly, the lights and the Surprise show follow
 * the song's own beat grid instead of guessing beats from the sound.
 */
export const TRACK_URL = "/audio/santa-party.mp3";
const BPM = 128;
const BARS = 48;
/** The file has this much of the loop repeated at each end, so MP3 padding never lands in the loop. */
const PAD_SEC = 0.5;

export const BEAT_SEC = 60 / BPM;
export const BAR_SEC = BEAT_SEC * 4;
export const LOOP_SEC = BARS * BAR_SEC;
/** Where the player loops, in file time: inside the padding, exactly one song length apart. */
export const LOOP_START = PAD_SEC / 2;
export const LOOP_END = LOOP_START + LOOP_SEC;

/** Bars where the full beat comes in. */
const DROP_BARS = [0, 28];
/** The Surprise show lasts this many bars before its finale, which lands on the second drop. */
export const SHOW_BARS = 5;
export const SHOW_CUE_SEC = (DROP_BARS[1] - SHOW_BARS) * BAR_SEC;

/** Wraps any time into 0..LOOP_SEC. */
export const wrapSong = (sec: number) => ((sec % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;

/** Song time (0 = first beat) to a position in the file, always inside the loop points. */
export function songToFile(sec: number): number {
  const at = PAD_SEC + wrapSong(sec);
  return at >= LOOP_END ? at - LOOP_SEC : at;
}

export interface GridBeat {
  /** 0..1: how hard this beat should move the lights. */
  strength: number;
  /** First beat of a bar. */
  peak: boolean;
  /** The beat where a drop lands. */
  drop: boolean;
}

/** What beat number `index` (0 = first beat of the song) should feel like. */
export function beatAt(index: number): GridBeat {
  const total = BARS * 4;
  const i = ((index % total) + total) % total;
  const bar = Math.floor(i / 4);
  const peak = i % 4 === 0;
  const drop = peak && DROP_BARS.includes(bar);
  let strength = 0.6; // the lighter "Deck the Halls" section and the outro
  if (bar < 16 || (bar >= 28 && bar < 44)) strength = 0.85;
  else if (bar >= 24 && bar < 28) strength = 0.3 + ((i - 96) / 16) * 0.5; // the build rises
  return { strength: drop ? 1 : strength, peak, drop };
}
