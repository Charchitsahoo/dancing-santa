"use client";

import { useEffect, useRef } from "react";
import { music } from "@/components/magic/music-engine";
import { DanceClock } from "@/features/santa/dance-clock";
import { getPoseAtBeat } from "@/features/santa/dances";
import { drawSanta, paintFaceSprites } from "@/features/santa/draw-santa";
import { paintBodySprites, type SantaSprites } from "@/features/santa/sprites";
import { cn } from "@/lib/utils";
import type { DanceId } from "@/types/dance";

/** What the canvas shows, in art units: Santa's standing height plus room for jumps and wide arms. */
const VIEW = { x: -14, y: -52, w: 348, h: 452 } as const;
export const DANCER_ASPECT = VIEW.w / VIEW.h;

/** Dancers of the same size share one set of painted parts. */
const painted = new Map<number, SantaSprites>();
function spritesFor(scale: number): SantaSprites {
  const key = Math.round(scale * 10) / 10;
  let s = painted.get(key);
  if (!s) {
    if (painted.size > 2) painted.clear();
    s = { ...paintBodySprites(key), ...paintFaceSprites(key) };
    painted.set(key, s);
  }
  return s;
}

interface DancerProps {
  dance: DanceId;
  playing: boolean;
  className?: string;
  /** Called once the first picture is on the canvas. */
  onReady?: () => void;
}

/**
 * Santa on a clear background, dancing the same routines as the studio and the finished video. In time
 * with the page's music when it is on. Decorative: whoever uses it provides the words.
 */
export function Dancer({ dance, playing, className, onReady }: DancerProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const clock = useRef<DanceClock | null>(null);
  const latest = useRef({ dance, onReady });
  const draw = useRef<() => void>(() => {});
  useEffect(() => {
    latest.current = { dance, onReady };
  });

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let told = false;
    let seen = false;
    draw.current = () => {
      if (!canvas.width || !seen) return;
      const scale = canvas.width / VIEW.w;
      clock.current ??= new DanceClock(latest.current.dance, music.getSongBeat);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, -VIEW.x * scale, -VIEW.y * scale);
      ctx.imageSmoothingQuality = "high";
      drawSanta(ctx, getPoseAtBeat(latest.current.dance, clock.current.beats), spritesFor(scale * 1.3));
      if (!told) {
        told = true;
        latest.current.onReady?.();
      }
    };
    const size = () => {
      const w = Math.min(760, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
      if (!w || w === canvas.width) return;
      canvas.width = w;
      canvas.height = Math.round(w / DANCER_ASPECT);
      draw.current();
    };
    size();
    const resize = new ResizeObserver(size);
    resize.observe(canvas);
    // paint the first picture only when he is about to come into view
    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen = true;
        view.disconnect();
        draw.current();
      },
      { rootMargin: "300px" },
    );
    view.observe(canvas);
    return () => {
      resize.disconnect();
      view.disconnect();
      draw.current = () => {};
    };
  }, []);

  useEffect(() => {
    clock.current?.setDance(dance);
    draw.current();
  }, [dance]);

  useEffect(() => {
    const canvas = ref.current;
    if (!playing || !canvas) return;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    view.observe(canvas);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      if (dt < 15) return; // 60 pictures a second is plenty
      last = now;
      if (!visible) return;
      clock.current?.advance(dt / 1000);
      draw.current();
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      view.disconnect();
    };
  }, [playing]);

  return (
    <canvas ref={ref} aria-hidden data-dance={dance} data-playing={playing} className={cn("block", className)} style={{ aspectRatio: DANCER_ASPECT }} />
  );
}
