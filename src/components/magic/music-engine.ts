import { BeatDetector } from "./beat-detector";
import { emitMagic } from "./magic-bus";
import { BEAT_SEC, beatAt, LOOP_END, LOOP_START, songToFile, TRACK_URL, wrapSong } from "./party-track";

/**
 * Music for the page, played with the Web Audio API.
 *
 * - The built-in track is our own dance arrangement of two public-domain carols (see
 *   scripts/music/make_party_track.py). It is decoded into memory and looped by the audio engine
 *   itself, so the loop is sample-accurate and never depends on timers.
 * - People can also play a song from their own device. It is analysed locally and never uploaded.
 * - Browsers only allow sound after a click or tap, so `start()` must be called from one.
 *
 * Beats go out on the magic bus. For the built-in track they come from its known beat grid; for
 * someone's own song they are detected from its low-frequency energy.
 */

export interface MusicState {
  playing: boolean;
  /** Pressed play, but the track is still downloading or decoding. */
  loading: boolean;
  source: "track" | "file" | null;
  fileName: string | null;
  error: string | null;
  /** 0..1, where the slider is. */
  volume: number;
}

const STORE_KEY = "santa-music";
const DEFAULT_VOLUME = 0.7;

type Listener = () => void;

/** Rejects if `p` takes too long: some browsers leave resume() pending instead of refusing it. */
const within = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

class MusicEngine {
  private state: MusicState = {
    playing: false,
    loading: false,
    source: null,
    fileName: null,
    error: null,
    volume: DEFAULT_VOLUME,
  };
  private subs = new Set<Listener>();
  /** The person switched the music off, now or on an earlier visit. */
  private optedOut = false;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null; // fades
  private out: GainNode | null = null; // volume; after the analyser, so quiet music still moves the lights
  private analyser: AnalyserNode | null = null;
  private bytes: Promise<ArrayBuffer> | null = null;
  private buffer: AudioBuffer | null = null;
  private src: AudioBufferSourceNode | null = null;
  /** Context time at which the song's first beat was (or would have been) played. */
  private zeroAt = 0;
  /** Song position to resume from after a pause. */
  private resumeAt = 0;
  private lastBeat = -1;
  /** Bumped by every start and stop, so a slow load can tell it is no longer wanted. */
  private turn = 0;
  private raf = 0;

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

  /**
   * The beat of the party track being heard right now (fractional), or null when it isn't playing.
   * Dancers use it to stay on the music.
   */
  getSongBeat = (): number | null =>
    this.state.playing && this.src && this.ctx ? Math.max(0, wrapSong(this.heardSec()) / BEAT_SEC) : null;

  /* ---------- preferences ---------- */

  /** Reads the saved volume and on/off choice. Call once, after mount. */
  restore(): void {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") as { volume?: unknown; off?: unknown };
      this.optedOut = saved.off === true;
      if (typeof saved.volume === "number" && saved.volume >= 0 && saved.volume <= 1) this.set({ volume: saved.volume });
    } catch {
      // storage blocked or damaged: the defaults are fine
    }
  }
  private save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ volume: this.state.volume, off: this.optedOut }));
    } catch {
      // private mode: the choice just isn't remembered
    }
  }
  wantsMusic = () => !this.optedOut;

  setVolume(v: number): void {
    const volume = Math.min(1, Math.max(0, v));
    this.set({ volume });
    this.save();
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(volume * volume, this.ctx.currentTime, 0.02);
  }

  /** Downloads the track ahead of time, so the first press starts at once. */
  preload(): void {
    this.fetchTrack().catch(() => {});
  }

  /* ---------- playing ---------- */

  /** The play/pause button. Remembers the choice for the next visit. */
  toggle(): void {
    const on = this.state.playing || this.state.loading;
    this.optedOut = on;
    this.save();
    if (on) this.stop();
    else void this.start();
  }

  /**
   * Starts (or resumes) the built-in track. Call it from a click.
   * `cueSec` jumps to that point of the song, counted from the moment of the call: if loading
   * takes a while, playback joins further in and stays in time with whatever else began then.
   */
  async start(cueSec?: number): Promise<void> {
    if (this.state.playing && (cueSec === undefined || this.state.source === "file")) return;
    const turn = ++this.turn;
    const calledAt = performance.now();
    if (!this.state.playing) this.set({ loading: true, error: null });
    try {
      // the context has to be made and resumed inside the click, before anything is awaited
      const ready = this.ensureContext();
      const [buffer] = await Promise.all([this.loadTrack(), ready]);
      if (turn !== this.turn) return;
      const ctx = this.ctx!;
      const lead = 0.04;
      const late = (performance.now() - calledAt) / 1000;
      const song = wrapSong(cueSec === undefined ? this.resumeAt : cueSec + late + lead);
      this.stopTrackOnly();
      this.stopFileOnly();
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = LOOP_START;
      src.loopEnd = LOOP_END;
      src.connect(this.master!);
      src.start(ctx.currentTime + lead, songToFile(song));
      this.src = src;
      this.zeroAt = ctx.currentTime + lead - song;
      this.lastBeat = -1;
      this.fadeIn(0.06);
      this.beginBeats();
      this.set({ playing: true, loading: false, source: "track", fileName: null, error: null });
    } catch {
      if (turn !== this.turn) return;
      this.set({ loading: false, error: "The music couldn't start. Tap the button to try again." });
    }
  }

  /** Plays a song from the person's own device. */
  async playFile(file: File): Promise<void> {
    if (!file.type.startsWith("audio/")) {
      this.set({ error: "That doesn't look like an audio file." });
      return;
    }
    const turn = ++this.turn;
    try {
      const ready = this.ensureContext();
      this.stopTrackOnly();
      this.stopFileOnly();
      const el = new Audio();
      el.loop = true;
      this.objectUrl = URL.createObjectURL(file);
      el.src = this.objectUrl;
      this.audioEl = el;
      this.fileNode = this.ctx!.createMediaElementSource(el);
      this.fileNode.connect(this.master!);
      await ready;
      await el.play();
      if (turn !== this.turn) return;
      this.fadeIn(0.4);
      this.beginBeats();
      this.set({ playing: true, loading: false, source: "file", fileName: file.name, error: null });
    } catch {
      if (turn !== this.turn) return;
      this.stopFileOnly();
      this.set({ playing: false, loading: false, source: null, error: "That file couldn't be played." });
    }
  }

  /** Pauses. The built-in track carries on from the same place next time. */
  stop(): void {
    const turn = ++this.turn;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.env = 0;
    this.detector.reset();
    const ctx = this.ctx;
    if (ctx && this.master) {
      if (this.src) this.resumeAt = wrapSong(ctx.currentTime - this.zeroAt);
      this.stopTrackOnly(0.12);
      this.stopFileOnly();
      this.master.gain.cancelScheduledValues(ctx.currentTime);
      this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      // let go of the audio hardware once the fade is done
      setTimeout(() => {
        if (turn === this.turn) ctx.suspend().catch(() => {});
      }, 250);
    }
    this.set({ playing: false, loading: false, source: null, fileName: null });
  }

  /** Quiet while the page is in the background; picks up again when it returns (also after a phone call). */
  onVisibility(hidden: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.state.playing || this.state.source !== "track") return;
    if (hidden) ctx.suspend().catch(() => {});
    else within(ctx.resume(), 1500).catch(() => this.stop());
  }

  /* ---------- internals ---------- */

  private fetchTrack(): Promise<ArrayBuffer> {
    this.bytes ??= fetch(TRACK_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`track ${r.status}`);
        return r.arrayBuffer();
      })
      .catch((e) => {
        this.bytes = null; // so the next press tries again
        throw e;
      });
    return this.bytes;
  }

  private async loadTrack(): Promise<AudioBuffer> {
    if (this.buffer) return this.buffer;
    const bytes = await this.fetchTrack();
    // decodeAudioData empties the array it is given, so hand it a copy
    this.buffer = await this.ctx!.decodeAudioData(bytes.slice(0));
    this.bytes = null;
    return this.buffer;
  }

  private async ensureContext(): Promise<void> {
    if (!this.ctx || this.ctx.state === "closed") {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) throw new Error("no Web Audio");
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.35;
      const out = ctx.createGain();
      out.gain.value = this.state.volume ** 2; // squared: closer to how loudness is heard
      master.connect(analyser);
      analyser.connect(out);
      out.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.analyser = analyser;
      this.out = out;
      this.bins = new Uint8Array(analyser.frequencyBinCount);
    }
    // covers "suspended" and Safari's "interrupted"
    if (this.ctx.state !== "running") await within(this.ctx.resume(), 3000);
  }

  private fadeIn(sec: number) {
    const t = this.ctx!.currentTime;
    const g = this.master!.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(1, t + sec);
  }

  private stopTrackOnly(after = 0) {
    const src = this.src;
    this.src = null;
    if (!src || !this.ctx) return;
    src.onended = () => src.disconnect();
    src.stop(this.ctx.currentTime + after);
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

  private hit(strength: number, peak: boolean) {
    this.env = Math.max(this.env, 0.35 + strength * 0.65);
    emitMagic({ type: "beat", strength, peak });
  }

  /** Publishes beats every frame: from the song's grid, or detected when it is someone's own file. */
  private beginBeats() {
    cancelAnimationFrame(this.raf);
    this.detector.reset();
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      this.env *= Math.exp(-0.016 * 9);
      if (this.src) this.gridBeat();
      else this.detectedBeat(now);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Seconds of the song heard so far: what is audible now, not what is being mixed (Bluetooth adds a real delay). */
  private heardSec(): number {
    return this.ctx!.currentTime - (this.ctx!.outputLatency || 0) - this.zeroAt;
  }

  private gridBeat() {
    const heard = this.heardSec();
    const index = Math.floor(heard / BEAT_SEC);
    if (index <= this.lastBeat || heard < 0) return;
    this.lastBeat = index;
    const beat = beatAt(index);
    this.hit(beat.strength, beat.peak);
    if (beat.drop) emitMagic({ type: "fireworks", count: 2 });
  }

  private detectedBeat(now: number) {
    this.analyser!.getByteFrequencyData(this.bins);
    // about 40-220 Hz: kick drums and bass
    let sum = 0;
    for (let i = 1; i <= 5; i++) sum += this.bins[i];
    const beat = this.detector.update(sum / (5 * 255), now);
    if (beat) this.hit(beat.strength, beat.peak);
  }
}

export const music = new MusicEngine();
