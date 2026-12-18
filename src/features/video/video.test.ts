import { describe, expect, it } from "vitest";
import { DANCES, getDanceDurationSec } from "@/config/dances";
import { VIDEO_OUTPUT } from "@/config/limits";
import { DANCE_IDS } from "@/types/dance";
import { AUDIO_SAMPLE_RATE, soundtrackLength, synthesizeSoundtrack } from "./audio";
import { getFrameCount, getFrameTime } from "./timeline";

describe.each(DANCE_IDS)("%s soundtrack", (id) => {
  const dance = DANCES.find((d) => d.id === id)!;
  const pcm = synthesizeSoundtrack(id);

  it("is exactly as long as the video", () => {
    expect(pcm.length).toBe(soundtrackLength(getDanceDurationSec(dance)));
    // The video is a whole number of frames, so it can be at most one frame longer than the music.
    const videoSec = getFrameCount(id) / VIDEO_OUTPUT.fps;
    expect(Math.abs(videoSec - getDanceDurationSec(dance))).toBeLessThanOrEqual(1 / VIDEO_OUTPUT.fps / 2 + 1e-9);
  });

  it("is audible, in range and free of NaN", () => {
    let peak = 0;
    let energy = 0;
    let finite = true;
    // One check at the end: calling expect() on every one of ~400,000 samples made this test take seconds.
    for (const v of pcm) {
      if (!Number.isFinite(v)) finite = false;
      peak = Math.max(peak, Math.abs(v));
      energy += v * v;
    }
    expect(finite).toBe(true);
    expect(peak).toBeLessThanOrEqual(0.81);
    expect(peak).toBeGreaterThan(0.5);
    expect(Math.sqrt(energy / pcm.length)).toBeGreaterThan(0.05); // Not silence.
  });

  it("fades in and out so it doesn't click", () => {
    expect(Math.abs(pcm[0])).toBeLessThan(0.01);
    expect(Math.abs(pcm[pcm.length - 1])).toBeLessThan(0.01);
  });

  it("is the same every time", () => {
    expect(Array.from(synthesizeSoundtrack(id).slice(0, 2000))).toEqual(Array.from(pcm.slice(0, 2000)));
  });

  it("has a rhythm: loudness rises and falls with the beat instead of staying flat", () => {
    const window = Math.round(((60 / dance.bpm) * AUDIO_SAMPLE_RATE) / 4);
    const levels: number[] = [];
    for (let from = window * 8; from + window < pcm.length - AUDIO_SAMPLE_RATE; from += window) {
      let e = 0;
      for (let i = from; i < from + window; i++) e += pcm[i] * pcm[i];
      levels.push(Math.sqrt(e / window));
    }
    expect(Math.max(...levels) / Math.min(...levels)).toBeGreaterThan(1.3);
  });
});

describe("dances sound different", () => {
  it("no two soundtracks match", () => {
    const heads = DANCE_IDS.map((id) => Array.from(synthesizeSoundtrack(id).slice(5000, 5200)).map((v) => v.toFixed(3)).join());
    expect(new Set(heads).size).toBe(DANCE_IDS.length);
  });
});

describe("timeline", () => {
  it("steps frames at the output frame rate", () => {
    expect(getFrameTime(0)).toBe(0);
    expect(getFrameTime(30)).toBe(1);
    expect(getFrameCount("disco")).toBe(240);
    expect(getFrameCount("hip-hop")).toBe(225);
  });
});
