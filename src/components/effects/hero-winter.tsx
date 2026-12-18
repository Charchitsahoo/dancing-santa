import type { CSSProperties } from "react";
import { hash01 } from "@/lib/prng";

const STARS = Array.from({ length: 64 }, (_, i) => ({
  left: Math.round(hash01(i + 11) * 1000) / 10,
  top: Math.round(hash01(i + 71) * 560) / 10,
  size: 1 + hash01(i + 131) * 2.2,
  delay: Math.round(hash01(i + 191) * 60) / 10,
  duration: 2.4 + hash01(i + 251) * 3.6,
}));

const GLINTS = Array.from({ length: 22 }, (_, i) => ({
  left: Math.round(hash01(i + 301) * 1000) / 10,
  bottom: Math.round(hash01(i + 351) * 90) / 10,
  delay: Math.round(hash01(i + 401) * 50) / 10,
}));

/**
 * The hero's night sky: aurora curtains, a field of twinkling stars, a glowing moon, frosted
 * edges and rolling snow hills. Server Component, pure CSS: every animation moves `transform`
 * or `opacity`, so none of it runs on the main thread.
 */
export function HeroWinter() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Aurora: tall rays under a soft glow. The parallax variables come from <HeroParallax>. */}
      <div className="aurora" style={{ transform: "translate3d(calc(var(--px, 0) * -26px), calc(var(--py, 0) * -14px), 0)" }}>
        <div className="aurora-glow aurora-glow-a" />
        <div className="aurora-glow aurora-glow-b" />
        <div className="aurora-rays aurora-rays-a" />
        <div className="aurora-rays aurora-rays-b" />
      </div>

      <div className="stars" style={{ transform: "translate3d(calc(var(--px, 0) * -10px), calc(var(--py, 0) * -6px), 0)" }}>
        {STARS.map((s, i) => (
          <span
            key={i}
            className="star"
            style={
              {
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: `${s.delay}s`,
                animationDuration: `${s.duration}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className="moon" />

      {/* Frost creeping in from the corners */}
      <div className="frost" />

      {/* Two ridges of snow, with a few glints catching the light */}
      <svg className="hills hills-back" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="hill-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#bcd7f2" stopOpacity="0.5" />
            <stop offset="1" stopColor="#6d93c4" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id="hill-f" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6fbff" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#bcd6f0" stopOpacity="0.8" />
            <stop offset="1" stopColor="#0b2018" stopOpacity="1" />
          </linearGradient>
        </defs>
        <path
          fill="url(#hill-b)"
          d="M0 120 C160 70 300 60 470 100 C640 140 760 70 940 62 C1120 54 1290 110 1440 82 L1440 220 L0 220Z"
        />
      </svg>
      <svg className="hills hills-front" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <path
          fill="url(#hill-f)"
          d="M0 150 C200 112 340 132 520 152 C700 172 820 118 1000 112 C1180 106 1320 150 1440 128 L1440 220 L0 220Z"
        />
      </svg>
      <div className="glints">
        {GLINTS.map((g, i) => (
          <span key={i} className="glint" style={{ left: `${g.left}%`, bottom: `${g.bottom}%`, animationDelay: `${g.delay}s` } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}
