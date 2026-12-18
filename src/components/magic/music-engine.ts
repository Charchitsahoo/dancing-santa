import { BeatDetector } from "./beat-detector";
import { emitMagic } from "./magic-bus";

/**
 * Music for the page, analysed in real time with the Web Audio API.
 *
 * - The built-in track is synthesized from oscillators and noise (a festive sleigh-bell tune in the
 *   public-domain style of "Jingle Bells"), so there are no audio files and no copyright questions.
 * - People can also play a song from their own device. It is decoded and analysed locally and is
 *   never uploaded.
 * - Nothing starts by itself: `start()` must be called from a click or key press, which is what
 *   browsers require before they allow sound.
 *
 * Beats come from the actual audio: low-frequency energy from an AnalyserNode goes through a
 * BeatDetector, and each hit is published on the magic bus.
 */

export interface MusicState {
  playing: boolean;
  source: "synth" | "file" | null;
  fileName: string | null;
  error: string | null;
}

const BPM = 124;
const STEPS_PER_BAR = 16;
const BARS = 8;

const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** [midi note, length in 16th-note steps] for each bar. A simple sleigh-ride melody. */
const MELODY: [number, number][][] = [
  [[76, 4], [76, 4], [76, 8]],
  [[76, 4], [76, 4], [76, 8]],
  [[76, 4], [79, 4], [72, 6], [74, 2]],
  [[76, 16]],
  [[77, 4], [77, 4], [77, 4], [77, 4]],
  [[77, 4], [76, 4], [76, 4], [76, 2], [76, 2]],
  [[76, 4], [74, 4], [74, 4], [76, 4]],
  [[74, 8], [79, 8]],
];
/** Root note of the chord under each bar (C, C, C, C, F, F, C, G). */
const ROOTS = [48, 48, 48, 48, 53, 53, 48, 55];

/** Flattens MELODY to "which note starts on which step of the 8-bar loop". */
export function buildMelodySteps(): (number | null)[] {
  const steps: (number | null)[] = Array(BARS * STEPS_PER_BAR).fill(null);
  MELODY.forEach((bar, b) => {
    let pos = 0;
    for (const [note, len] of bar) {
      steps[b * STEPS_PER_BAR + pos] = note;
      pos += len;
    }
  });
  return steps;
}

type Listener = () => void;

class MusicEngine {
  private state: MusicState = { playing: false, source: null, fileName: null, error: null };
  private subs = new Set<Listener>();

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private raf = 0;
  private nextTime = 0;
  private step = 0;
  private melody = buildMelodySteps();

  private audioEl: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private fileNode: MediaElementAudioSourceNode | null = null;

  private bins = new Uint8Array(0);
  private detector = new BeatDetector();
  /** Smoothed 0..1 level that jumps on each beat and fades out. Drives the CSS pulses. */
  private env = 0;

  /* ---------- store for useSyncExternalStore ---------- */
  subscribe = (fn: Listener) => {
    this.subs.add(fn);
    return () => {
      this.subs.delete(fn);
    };
  };
  getState = () => this.state;
  private set(p: Partial<MusicState>) {
    this.state = { ...this.state, ...p };
    for (const fn of [...this.subs]) fn();
  }

  /** 0..1 beat envelope for visuals. */
  getEnv = () => this.env;

  /** Starts the built-in track. Call it from a user gesture. */
  async start(): Promise<void> {
    if (this.state.playing) return;
    try {
      await this.ensureContext();
      this.stopFileOnly();
      this.step = 0;
      this.nextTime = this.ctx!.currentTime + 0.08;
      this.timer = setInterval(() => this.schedule(), 30);
      this.fadeIn();
      this.beginAnalysis();
      this.set({ playing: true, source: "synth", fileName: null, error: null });
    } catch {
      this.set({ error: "Your browser blocked the audio. Try clicking the button again." });
    }
  }

  /** Plays a song from the person's own device. */
  async playFile(file: File): Promise<void> {
    if (!file.type.startsWith("audio/")) {
      this.set({ error: "That doesn't look like an audio file." });
      return;
    }
    try {
      await this.ensureContext();
      this.stopSynthOnly();
      this.stopFileOnly();
      const el = new Audio();
      el.loop = true;
      this.objectUrl = URL.createObjectURL(file);
      el.src = this.objectUrl;
      this.audioEl = el;
      this.fileNode = this.ctx!.createMediaElementSource(el);
      this.fileNode.connect(this.master!);
      this.fadeIn();
      await el.play();
      this.beginAnalysis();
      this.set({ playing: true, source: "file", fileName: file.name, error: null });
    } catch {
      this.stopFileOnly();
      this.set({ playing: false, source: null, error: "That file couldn't be played." });
    }
  }

  stop(): void {
    if (!this.state.playing && !this.ctx) return;
    this.stopSynthOnly();
    this.stopFileOnly();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.env = 0;
    this.detector.reset();
    const ctx = this.ctx;
    if (ctx && this.master) {
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      // closing the context frees the audio hardware; a fresh one is made on the next start()
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 350);
    }
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.set({ playing: false, source: null, fileName: null });
  }

  /* ---------- internals ---------- */

  private async ensureContext() {
    if (this.ctx && this.ctx.state !== "closed") {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error("no Web Audio");
    const ctx = new Ctor();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    const master = ctx.createGain();
    master.gain.value = 0;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.35;
    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    this.analyser = analyser;
    this.bins = new Uint8Array(analyser.frequencyBinCount);
    // one second of white noise, reused by every drum hit
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
    if (ctx.state === "suspended") await ctx.resume();
  }

  private fadeIn() {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0.75, t + 0.4);
  }

  private stopSynthOnly() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private stopFileOnly() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute("src");
      this.audioEl.load();
    }
    this.fileNode?.disconnect();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.audioEl = null;
    this.fileNode = null;
    this.objectUrl = null;
  }

  /** Looks ahead a little and schedules every note that falls inside the window. */
  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const stepLen = 60 / BPM / 4;
    while (this.nextTime < ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += stepLen;
      this.step = (this.step + 1) % (BARS * STEPS_PER_BAR);
    }
  }

  private playStep(step: number, t: number) {
    const inBar = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const root = ROOTS[bar];
    if (inBar % 4 === 0) this.kick(t);
    if (inBar === 4 || inBar === 12) this.clap(t);
    if (inBar % 4 === 2) this.hat(t, 0.1);
    if (inBar % 2 === 1) this.shaker(t);
    if ([0, 6, 8, 14].includes(inBar)) this.bass(t, root - 12 + (inBar === 14 ? 7 : 0));
    if (inBar % 8 === 2 || inBar % 8 === 6) this.stab(t, root + 12);
    const note = this.melody[step];
    if (note != null) this.bell(t, note);
    // sleigh-bell jingle on every beat
    if (inBar % 4 === 0) this.jingle(t);
  }

  private env2(g: GainNode, t: number, attack: number, peak: number, decay: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    this.env2(g, t, 0.003, 1, 0.26);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.3);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, peak: number, decay: number, q = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env2(g, t, 0.002, peak, decay);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + decay + 0.05);
  }

  private clap(t: number) {
    this.noiseHit(t, "bandpass", 1900, 0.5, 0.14, 0.8);
    this.noiseHit(t + 0.012, "bandpass", 1500, 0.3, 0.1, 0.8);
  }
  private hat(t: number, v: number) {
    this.noiseHit(t, "highpass", 7500, v, 0.05);
  }
  private shaker(t: number) {
    this.noiseHit(t, "bandpass", 6200, 0.05, 0.04, 2);
  }
  private jingle(t: number) {
    for (let i = 0; i < 3; i++) this.noiseHit(t + i * 0.018, "bandpass", 8800 + i * 400, 0.07, 0.07, 6);
  }

  private bass(t: number, midi: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.value = midiToHz(midi);
    f.type = "lowpass";
    f.frequency.value = 420;
    this.env2(g, t, 0.01, 0.5, 0.2);
    o.connect(f).connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.3);
  }

  private stab(t: number, midi: number) {
    const ctx = this.ctx!;
    for (const semis of [0, 4, 7]) {
      const o = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.value = midiToHz(midi + semis);
      f.type = "lowpass";
      f.frequency.value = 1300;
      this.env2(g, t, 0.01, 0.035, 0.18);
      o.connect(f).connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + 0.25);
    }
  }

  /** A glassy bell: a pure tone plus two inharmonic partials that die away quickly. */
  private bell(t: number, midi: number) {
    const ctx = this.ctx!;
    const base = midiToHz(midi);
    for (const [mult, peak, decay] of [[1, 0.22, 0.7], [2.76, 0.08, 0.35], [5.4, 0.035, 0.18]] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = base * mult;
      this.env2(g, t, 0.004, peak, decay);
      o.connect(g).connect(this.master!);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }

  /** Reads the low end of the spectrum every frame and publishes beats. */
  private beginAnalysis() {
    cancelAnimationFrame(this.raf);
    this.detector.reset();
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const an = this.analyser;
      if (!an) return;
      an.getByteFrequencyData(this.bins);
      // about 40-220 Hz: kick drums and bass
      let sum = 0;
      for (let i = 1; i <= 5; i++) sum += this.bins[i];
      const bass = sum / (5 * 255);
      const beat = this.detector.update(bass, now);
      this.env *= Math.exp(-0.016 * 9);
      if (beat) {
        this.env = Math.max(this.env, 0.35 + beat.strength * 0.65);
        emitMagic({ type: "beat", strength: beat.strength, peak: beat.peak });
      }
    };
    this.raf = requestAnimationFrame(tick);
  }
}

export const music = new MusicEngine();
