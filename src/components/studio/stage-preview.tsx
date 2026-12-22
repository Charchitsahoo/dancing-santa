"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createStageRenderer, STAGE_ASPECT, type StageRenderer } from "@/features/santa/stage";
import type { SantaFace } from "@/features/santa/draw-santa";
import { music } from "@/components/magic/music-engine";
import { DanceClock } from "@/features/santa/dance-clock";
import { cn } from "@/lib/utils";
import type { BackgroundId, DanceId } from "@/types/dance";
import type { FaceAdjustment } from "@/types/face";

interface StagePreviewProps {
  danceId: DanceId;
  backgroundId: BackgroundId;
  /** The face cut-out and skin tone. Without it the cartoon face is shown. */
  face: { sprite: ImageBitmap; skinTone: string } | null;
  adjustment: FaceAdjustment;
  playing: boolean;
  /** Accessible description of what the picture shows. */
  label: string;
  className?: string;
}

const MAX_PIXEL_WIDTH = 720;
const FRAME_INTERVAL_MS = 1000 / 60;

/**
 * Live canvas preview of the stage (background, dancing Santa, the person's face).
 * While the page's music plays, the dance follows its beat. It only runs while it is `playing`, on screen and the tab is visible, and draws at 60 fps at most.
 */
export function StagePreview({ danceId, backgroundId, face, adjustment, playing, label, className }: StagePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<StageRenderer | null>(null);
  const clockRef = useRef(new DanceClock(danceId, music.getSongBeat));
  const visibleRef = useRef(true);
  const drawRef = useRef<() => void>(() => {});
  const [pixelWidth, setPixelWidth] = useState(0);

  const santaFace = useMemo<SantaFace | null>(
    () => (face ? { sprite: face.sprite, skinTone: face.skinTone, adjustment } : null),
    [face, adjustment],
  );
  const config = useMemo(() => ({ danceId, backgroundId, face: santaFace }), [danceId, backgroundId, santaFace]);
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config; // Read by the renderer effect below when the canvas size changes.
  }, [config]);

  // Size the canvas to its box (at the device's pixel density, but never above 720 px wide).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = Math.min(MAX_PIXEL_WIDTH, Math.max(120, Math.round(canvas.clientWidth * dpr)));
      // Round to 20 px so a tiny layout change doesn't rebuild the renderer.
      setPixelWidth(Math.round(w / 20) * 20);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // One renderer per canvas size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || pixelWidth === 0) return;
    let renderer: StageRenderer;
    try {
      renderer = createStageRenderer(pixelWidth, configRef.current);
    } catch {
      return; // No 2D canvas: the canvas stays empty and its label still describes it.
    }
    rendererRef.current = renderer;
    canvas.width = renderer.width;
    canvas.height = renderer.height;
    const ctx = canvas.getContext("2d");
    drawRef.current = () => {
      if (!ctx) return;
      try {
        renderer.render(ctx, clockRef.current.seconds);
      } catch {
        // A bitmap closed by a photo change can throw for one frame; the next config redraws.
      }
    };
    drawRef.current();
    return () => {
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
      drawRef.current = () => {};
    };
  }, [pixelWidth]);

  // Dance changed: start it from the top.
  useEffect(() => {
    clockRef.current.setDance(danceId);
  }, [danceId]);

  // Any change to what's shown: redraw right away, even while paused.
  useEffect(() => {
    rendererRef.current?.setConfig(config);
    drawRef.current();
  }, [config, pixelWidth]);

  // Only animate while on screen.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting;
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // The animation loop. Runs only while `playing`.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!visibleRef.current || document.hidden) {
        last = now; // Don't let time jump when we come back.
        return;
      }
      const dt = now - last;
      if (dt < FRAME_INTERVAL_MS - 1) return;
      last = now;
      clockRef.current.advance(dt / 1000);
      drawRef.current();
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      data-playing={playing}
      className={cn("block w-full rounded-2xl bg-forest-900", className)}
      style={{ aspectRatio: `1 / ${STAGE_ASPECT}` }}
    />
  );
}
