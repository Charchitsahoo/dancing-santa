import type { DanceId } from "@/types/dance";
import { cn } from "@/lib/utils";

interface SantaArtProps {
  dance: DanceId;
  /** Pauses every animation when false. */
  playing?: boolean;
  className?: string;
  /** Accessible description. Omit to hide the figure from assistive tech (decorative). */
  label?: string;
}

/**
 * Vector Santa. Body parts are separate groups so CSS (landing page) and, in Phase 4,
 * the canvas rig can move them independently. The head group holds the face area:
 * Phase 4 draws the user's face sprite over the cartoon face, under the hat and beard.
 */
export function SantaArt({ dance, playing = true, className, label }: SantaArtProps) {
  return (
    <svg
      viewBox="0 0 320 420"
      className={cn("santa", className)}
      data-dance={dance}
      data-playing={playing}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <ellipse cx="160" cy="392" rx="84" ry="10" fill="#000" opacity="0.28" />

      <g className="santa-body">
        {/* Legs and boots */}
        <g className="santa-leg-l">
          <rect x="119" y="296" width="32" height="74" rx="14" fill="#9e1a2c" />
          <path d="M112 362 h46 a8 8 0 0 1 8 8 v8 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-2 a14 14 0 0 1 14 -14z" fill="#15110f" />
          <rect x="108" y="358" width="50" height="10" rx="5" fill="#f7f4ec" />
        </g>
        <g className="santa-leg-r">
          <rect x="169" y="296" width="32" height="74" rx="14" fill="#9e1a2c" />
          <path d="M162 362 h46 a14 14 0 0 1 14 14 v2 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-8 a8 8 0 0 1 8 -8z" fill="#15110f" />
          <rect x="162" y="358" width="50" height="10" rx="5" fill="#f7f4ec" />
        </g>

        <g className="santa-torso">
          {/* Arms sit behind the coat so shoulders tuck in */}
          <g className="santa-arm-l">
            <path d="M105 202 L62 247" stroke="#d7263d" strokeWidth="28" strokeLinecap="round" fill="none" />
            <circle cx="60" cy="249" r="15" fill="#f7f4ec" />
            <circle cx="54" cy="256" r="13" fill="#15110f" />
          </g>
          <g className="santa-arm-r">
            <path d="M215 202 L258 247" stroke="#d7263d" strokeWidth="28" strokeLinecap="round" fill="none" />
            <circle cx="260" cy="249" r="15" fill="#f7f4ec" />
            <circle cx="266" cy="256" r="13" fill="#15110f" />
          </g>

          {/* Coat */}
          <rect x="92" y="170" width="136" height="146" rx="52" fill="#d7263d" />
          <rect x="88" y="294" width="144" height="22" rx="11" fill="#f7f4ec" />
          <rect x="153" y="178" width="14" height="124" rx="7" fill="#f7f4ec" />
          <rect x="92" y="236" width="136" height="22" fill="#15110f" />
          <rect x="144" y="230" width="32" height="34" rx="6" fill="none" stroke="#f5c451" strokeWidth="6" />
          <circle cx="160" cy="205" r="4" fill="#9e1a2c" />
          <circle cx="160" cy="275" r="4" fill="#9e1a2c" />

          {/* Head: face, beard, hat */}
          <g className="santa-head">
            <circle cx="160" cy="125" r="44" fill="#f6c9a0" />
            <circle cx="140" cy="132" r="8" fill="#ec7c8a" opacity="0.45" />
            <circle cx="180" cy="132" r="8" fill="#ec7c8a" opacity="0.45" />
            <circle cx="146" cy="113" r="4.5" fill="#1b1b1b" />
            <circle cx="174" cy="113" r="4.5" fill="#1b1b1b" />
            <circle cx="147.5" cy="111.5" r="1.4" fill="#fff" />
            <circle cx="175.5" cy="111.5" r="1.4" fill="#fff" />
            <path d="M118 124 C112 176 134 208 160 208 C186 208 208 176 202 124 C190 154 130 154 118 124Z" fill="#f7f4ec" />
            <ellipse cx="144" cy="140" rx="20" ry="11" fill="#f7f4ec" transform="rotate(12 144 140)" />
            <ellipse cx="176" cy="140" rx="20" ry="11" fill="#f7f4ec" transform="rotate(-12 176 140)" />
            <circle cx="160" cy="130" r="7.5" fill="#e8907d" />
            <ellipse cx="160" cy="156" rx="7" ry="4.5" fill="#8c2a2a" />
            <path d="M118 96 C112 50 140 20 178 20 C210 20 228 42 236 72 C239 86 230 94 220 90 L118 96Z" fill="#d7263d" />
            <rect x="112" y="84" width="104" height="24" rx="12" fill="#f7f4ec" />
            <circle cx="236" cy="74" r="13" fill="#f7f4ec" />
          </g>
        </g>
      </g>
    </svg>
  );
}
