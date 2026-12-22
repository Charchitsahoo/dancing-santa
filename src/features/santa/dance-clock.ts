import { getDance } from "@/config/dances";
import type { DanceId } from "@/types/dance";

/** A still that shows the dance off, for paused previews: the beat of each routine's signature pose. */
export const POSTER_BEAT: Record<DanceId, number> = {
  bollywood: 13,
  "hip-hop": 12.5,
  disco: 0,
  moonwalk: 0.5,
  breakdance: 8,
  funny: 20.4,
  edm: 12,
  "christmas-party": 6,
};

/**
 * Keeps a dancer in time. With no music it counts at the dance's own tempo. When the page's song is
 * playing it moves onto the song's beat, easing over instead of jumping, and stays there.
 */
export class DanceClock {
  private beat: number;
  /** While following a song: dance beat = song beat + base + ahead, where `ahead` melts away. */
  private base = 0;
  private ahead = 0;
  private lastSong: number | null = null;

  constructor(
    private id: DanceId,
    private readonly songBeat: () => number | null,
  ) {
    this.beat = POSTER_BEAT[id];
  }

  /** Position in the dance as seconds at its own tempo, which is what the stage renderer takes. */
  get seconds(): number {
    return (this.beat * 60) / getDance(this.id).bpm;
  }
  get beats(): number {
    return this.beat;
  }

  setDance(id: DanceId): void {
    if (id === this.id) return;
    this.id = id;
    this.beat = POSTER_BEAT[id];
    this.lastSong = null;
  }

  advance(sec: number): void {
    const dt = Math.min(sec, 0.1);
    const { bpm, bars } = getDance(this.id);
    const song = this.songBeat();
    if (song === null) {
      this.lastSong = null;
      this.beat += (dt * bpm) / 60;
    } else {
      // just started following, or the song jumped (looped, or skipped to the Surprise cue):
      // line up on whole bars, so beat 1 of the dance is a beat 1 of the song, the shortest way round
      if (this.lastSong === null || song < this.lastSong - 0.5 || song > this.lastSong + 4) {
        const gap = this.beat - song;
        this.base = Math.round(gap / 4) * 4;
        this.ahead = gap - this.base;
      }
      this.lastSong = song;
      this.ahead *= Math.exp(-dt * 3);
      this.beat = song + this.base + this.ahead;
    }
    const total = bars * 4;
    if (this.beat >= total * 2) {
      this.beat -= total;
      this.base -= total;
    }
  }
}
