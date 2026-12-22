"use client";

import { useEffect, useRef, useState } from "react";
import { Dancer } from "@/components/landing/dancer";
import { SantaArt } from "@/components/landing/santa-art";
import { getDance } from "@/config/dances";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import type { DanceId } from "@/types/dance";
import { emitMagic, onMagic } from "./magic-bus";

/**
 * The hero Santa. Pressing him sets off a golden Christmas explosion; the Surprise show switches
 * his dance and wraps him in a golden aura. It is a real button, so the keyboard works too.
 */
export function HeroSanta() {
  const [dance, setDance] = useState<DanceId>("disco");
  const [ready, setReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => onMagic((e) => e.type === "dance" && setDance(e.id)), []);

  const pop = () => {
    const el = btn.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    emitMagic({ type: "explode", x: r.left + r.width / 2, y: r.top + r.height * 0.42, power: 1.7 });
    emitMagic({ type: "flash", strength: 0.45 });
    emitMagic({ type: "fireworks", count: 1 });
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // a little hop, using the independent `scale` property so it doesn't fight the parallax transform
      box.current?.animate(
        [{ scale: 1 }, { scale: 1.1, offset: 0.25 }, { scale: 0.97, offset: 0.55 }, { scale: 1 }],
        { duration: 560, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" },
      );
    }
  };

  return (
    <div ref={box} className="relative" data-beat>
      <div aria-hidden className="santa-aura">
        <span className="santa-aura-rays" />
        <span className="santa-aura-glow" />
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="aura-orbit" style={{ "--a": `${i * 45}deg`, "--d": `${i * -0.9}s` } as React.CSSProperties}>
            <i />
          </span>
        ))}
      </div>
      <button
        ref={btn}
        type="button"
        data-santa-hit
        onClick={pop}
        className="santa-hit relative block w-full cursor-pointer rounded-[2rem] outline-offset-4 focus-visible:outline-2 focus-visible:outline-gold-300"
        aria-label={`Santa is doing the ${getDance(dance).name} dance. Press him for a burst of Christmas magic.`}
      >
        {/* The drawing is there from the first paint; the dancer takes over once it is running. */}
        <SantaArt className={cn("absolute left-[4%] top-[11.5%] w-[92%] transition-opacity duration-300", ready && "opacity-0")} />
        <Dancer dance={dance} playing={!reducedMotion} onReady={() => setReady(true)} className="relative w-full" />
      </button>
      <p aria-hidden className="tap-hint pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold-300/40 bg-forest-950/80 px-3 py-1 text-xs font-semibold text-gold-200 backdrop-blur-sm">
        ✨ Tap Santa
      </p>
    </div>
  );
}
