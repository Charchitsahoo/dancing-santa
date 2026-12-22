"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { emitMagic, getMagicState, onMagic, subscribeMagicState } from "./magic-bus";
import { music } from "./music-engine";
import { exitSurprise } from "./surprise";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Everything that sits on top of the page for the magic effects, none of it clickable except the
 * exit and music controls:
 *  - a soft spotlight that follows the cursor, and a golden-violet tint in Surprise mode
 *  - light flashes (on events, and now and then by themselves)
 *  - the "MERRY CHRISTMAS!" finale
 *  - beat pulses: while music plays, `--beat` is written to every element marked `data-beat`
 */
export function MagicLayer() {
  const state = useSyncExternalStore(subscribeMagicState, getMagicState, getMagicState);
  const audio = useSyncExternalStore(music.subscribe, music.getState, music.getState);
  const veil = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const exitBtn = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const surprise = state.mode === "surprise";
  const onLanding = usePathname() === "/";

  // music housekeeping: saved volume, background tabs, and making room for a video's own soundtrack
  useEffect(() => {
    music.restore();
    const onVisibility = () => music.onVisibility(document.hidden);
    const onMediaPlay = () => {
      const { playing, loading } = music.getState();
      if (playing || loading) music.stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("play", onMediaPlay, true); // "play" doesn't bubble, so listen on the way down
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("play", onMediaPlay, true);
    };
  }, []);

  // The party starts with the visitor's first click or tap on the landing page: browsers don't allow
  // sound any earlier. Anyone who switched the music off before is left in peace.
  useEffect(() => {
    if (!onLanding || !music.wantsMusic()) return;
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const preload = saveData ? undefined : setTimeout(() => music.preload(), 1200);
    const onFirstClick = (e: MouseEvent) => {
      document.removeEventListener("click", onFirstClick, true);
      // these controls start (or choose) the music themselves
      if (e.target instanceof Element && e.target.closest(".music-pill, #santa-surprise")) return;
      if (music.wantsMusic()) void music.start();
    };
    document.addEventListener("click", onFirstClick, true);
    return () => {
      clearTimeout(preload);
      document.removeEventListener("click", onFirstClick, true);
    };
  }, [onLanding]);

  // mark the page so CSS can fade between normal and surprise looks
  useEffect(() => {
    document.documentElement.dataset.magic = state.mode;
    return () => {
      delete document.documentElement.dataset.magic;
    };
  }, [state.mode]);

  // keyboard: Escape leaves the show; move focus to the exit button when it starts from the keyboard
  useEffect(() => {
    if (!surprise) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exitSurprise();
    window.addEventListener("keydown", onKey);
    if (document.activeElement?.id === "santa-surprise" && document.activeElement.matches(":focus-visible")) {
      exitBtn.current?.focus();
    }
    return () => window.removeEventListener("keydown", onKey);
  }, [surprise]);

  // the cursor spotlight: one element, two custom properties, updated at most once per frame
  useEffect(() => {
    const el = veil.current;
    if (!el || reducedMotion() || !window.matchMedia("(pointer: fine)").matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      raf = 0;
      el.style.setProperty("--mx", `${x}px`);
      el.style.setProperty("--my", `${y}px`);
    };
    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  // flashes: triggered by events, plus a magical one every so often
  useEffect(() => {
    if (reducedMotion()) return;
    const doFlash = (strength = 0.5) => {
      flash.current?.animate(
        [{ opacity: 0 }, { opacity: Math.min(1, strength) * 0.42, offset: 0.14 }, { opacity: 0 }],
        { duration: 900, easing: "ease-out" },
      );
    };
    const off = onMagic((e) => e.type === "flash" && doFlash(e.strength));
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      const wait = (state.mode === "surprise" ? 5000 : 14000) + Math.random() * 11000;
      t = setTimeout(() => {
        if (!document.hidden && window.scrollY < window.innerHeight * 1.2) {
          emitMagic({ type: "flash", strength: 0.45 });
          emitMagic({
            type: "explode",
            x: window.innerWidth * (0.15 + Math.random() * 0.7),
            y: window.innerHeight * (0.12 + Math.random() * 0.4),
            power: 0.4,
          });
        }
        loop();
      }, wait);
    };
    loop();
    return () => {
      off();
      clearTimeout(t);
    };
  }, [state.mode]);

  // beat pulses: a few elements get --beat (0..1) every frame while music is playing
  useEffect(() => {
    if (!audio.playing || reducedMotion()) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-beat]"));
    let raf = 0;
    let lastV = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = music.getEnv();
      if (Math.abs(v - lastV) < 0.02) return;
      lastV = v;
      const s = v.toFixed(2);
      for (const el of els) el.style.setProperty("--beat", s);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      for (const el of els) el.style.removeProperty("--beat");
    };
  }, [audio.playing]);

  return (
    <>
      <div ref={veil} aria-hidden className="magic-veil" data-mode={state.mode} />
      <div ref={flash} aria-hidden className="magic-flash" />

      {state.phase === "merry" && <Merry />}

      {surprise && (
        <button ref={exitBtn} type="button" onClick={exitSurprise} className="magic-exit">
          <span aria-hidden>✕</span> Back to normal <span className="hidden text-xs opacity-70 sm:inline">(Esc)</span>
        </button>
      )}

      <div className="music-pill">
        <button
          type="button"
          aria-pressed={audio.playing}
          onClick={() => music.toggle()}
          className="music-btn"
          title={audio.playing ? "Pause the music" : "Play the music"}
        >
          {audio.playing || audio.loading ? <Pause aria-hidden className="size-3.5" /> : <Play aria-hidden className="size-3.5" />}
          <span aria-hidden data-beat className="eq">
            <i />
            <i />
            <i />
          </span>
          {audio.loading ? "Loading music…" : audio.playing ? (audio.source === "file" ? "Playing your song" : "Music on") : "Music off"}
        </button>
        {audio.playing && (
          <label className="music-btn music-volume" title="Volume">
            {audio.volume === 0 ? <VolumeX aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(audio.volume * 100)}
              onChange={(e) => music.setVolume(Number(e.target.value) / 100)}
              aria-label="Music volume"
            />
          </label>
        )}
        <button
          type="button"
          className="music-btn music-btn-icon"
          onClick={() => fileInput.current?.click()}
          aria-label="Play a song from your device"
          title="Play a song from your device. It stays on your device."
        >
          <span aria-hidden>♫</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void music.playFile(f);
            e.target.value = "";
          }}
        />
        {audio.error && (
          <p role="status" className="music-error">
            {audio.error}
          </p>
        )}
      </div>
    </>
  );
}

/** The finale. Each letter rises in with a stagger, then the whole line shimmers gold. */
function Merry() {
  const words = ["MERRY", "CHRISTMAS!"];
  let n = 0;
  return (
    <div role="status" aria-live="polite" className="merry">
      <span className="sr-only">Merry Christmas!</span>
      <div aria-hidden className="merry-glow" />
      <div aria-hidden className="merry-title">
        {words.map((word) => (
          <span key={word} className="merry-word">
            {word.split("").map((ch) => (
              <span key={n} className="merry-letter" style={{ "--i": n++ } as React.CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        ))}
      </div>
      <p aria-hidden className="merry-sub">
        Wishing you a magical holiday ✨
      </p>
    </div>
  );
}
