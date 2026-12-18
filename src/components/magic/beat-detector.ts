/**
 * Picks beats out of a stream of bass-energy readings (0..1), one per animation frame.
 * A beat is a reading that jumps well above the recent average, is still rising, and comes
 * a sensible time after the last beat. Every fourth beat (or a very strong one) is a "peak".
 */
export interface BeatInfo {
  /** 0..1, how far the hit stands out from the background. */
  strength: number;
  peak: boolean;
}

export class BeatDetector {
  private avg = 0.15;
  private prev = 0;
  private lastAt = -Infinity;
  private count = 0;

  constructor(
    private readonly minGapMs = 240,
    private readonly sensitivity = 1.3,
    private readonly floor = 0.2,
  ) {}

  update(bass: number, nowMs: number): BeatInfo | null {
    const rising = bass > this.prev;
    const threshold = Math.max(this.floor, this.avg * this.sensitivity);
    let beat: BeatInfo | null = null;
    if (bass > threshold && rising && nowMs - this.lastAt >= this.minGapMs) {
      this.lastAt = nowMs;
      this.count++;
      const strength = Math.min(1, Math.max(0.15, (bass - this.avg) / Math.max(0.2, 1 - this.avg)));
      beat = { strength, peak: this.count % 4 === 1 || strength > 0.88 };
    }
    // the average follows slowly, so a steady loud passage stops counting as "a beat" each frame
    this.avg += (bass - this.avg) * 0.04;
    this.prev = bass;
    return beat;
  }

  reset(): void {
    this.avg = 0.15;
    this.prev = 0;
    this.lastAt = -Infinity;
    this.count = 0;
  }
}
