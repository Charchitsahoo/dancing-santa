"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import {
  ARM_LEFT,
  ARM_RIGHT,
  BEARD,
  CARTOON_FACE,
  CARTOON_MUSTACHE,
  COAT,
  COLLAR,
  GRADIENTS,
  HAT,
  HEAD_SKIN,
  LEG_LEFT,
  LEG_RIGHT,
  SANTA_BOX,
  SHADOW,
  TEMPLE_HAIR,
  furLayers,
  type Fill,
  type Shape,
} from "@/features/santa/art";
import { cn } from "@/lib/utils";
import type { DanceId } from "@/types/dance";

interface SantaArtProps {
  dance: DanceId;
  /** Pauses every animation when false. */
  playing?: boolean;
  className?: string;
  /** Accessible description. Omit to hide the figure from assistive tech (decorative). */
  label?: string;
}

/**
 * Cartoon Santa as SVG, built from the same shape data (`features/santa/art`) that the studio
 * draws on a canvas. CSS classes move the parts; see the `.santa` rules in globals.css.
 */
/** Gradient and clip-path ids must be unique per SVG on the page, so each figure gets its own prefix. */
const IdPrefix = createContext("santa");

export function SantaArt({ dance, playing = true, className, label }: SantaArtProps) {
  const prefix = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <IdPrefix.Provider value={prefix}>
      <svg
        viewBox={`0 0 ${SANTA_BOX.width} ${SANTA_BOX.height}`}
        className={cn("santa", className)}
        data-dance={dance}
        data-playing={playing}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        focusable="false"
      >
        <defs>
          {Object.entries(GRADIENTS).map(([name, g]) => {
            const stops = g.stops.map(([offset, color]) => <stop key={offset + color} offset={offset} stopColor={color} />);
            return g.kind === "linear" ? (
              <linearGradient key={name} id={`${prefix}-${name}`} gradientUnits="userSpaceOnUse" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2}>
                {stops}
              </linearGradient>
            ) : (
              <radialGradient key={name} id={`${prefix}-${name}`} gradientUnits="userSpaceOnUse" cx={g.cx} cy={g.cy} r={g.r}>
                {stops}
              </radialGradient>
            );
          })}
        </defs>

        <ShapeSvg shape={SHADOW} />

        <g className="santa-body">
          <g className="santa-leg-l">
            <Shapes list={LEG_LEFT} />
          </g>
          <g className="santa-leg-r">
            <Shapes list={LEG_RIGHT} />
          </g>

          <g className="santa-torso">
            <g className="santa-arm-l">
              <Shapes list={ARM_LEFT} />
            </g>
            <g className="santa-arm-r">
              <Shapes list={ARM_RIGHT} />
            </g>
            <Shapes list={COAT} />
            <Shapes list={COLLAR} />

            <g className="santa-head">
              <ShapeSvg shape={HEAD_SKIN()} />
              <Shapes list={CARTOON_FACE} />
              <Shapes list={TEMPLE_HAIR} />
              <Shapes list={BEARD} />
              <Shapes list={CARTOON_MUSTACHE} />
              <Shapes list={HAT} />
            </g>
          </g>
        </g>
      </svg>
    </IdPrefix.Provider>
  );
}

function Shapes({ list }: { list: readonly Shape[] }): ReactNode {
  return list.map((shape, i) => <ShapeSvg key={i} shape={shape} />);
}

function useFill() {
  const prefix = useContext(IdPrefix);
  return (fill: Fill | undefined): string | undefined =>
    fill === undefined ? undefined : typeof fill === "string" ? fill : `url(#${prefix}-${fill.gradient})`;
}

function ShapeSvg({ shape }: { shape: Shape }) {
  const prefix = useContext(IdPrefix);
  const resolve = useFill();

  if (shape.kind === "fur") {
    const clipId = `${prefix}-clip-${shape.id}`;
    return (
      <g opacity={shape.opacity}>
        <clipPath id={clipId}>
          <path d={shape.clip} />
        </clipPath>
        <g clipPath={`url(#${clipId})`} fill="none" strokeLinecap="round">
          {furLayers(shape).map((layer, i) => (
            <path key={i} d={layer.d} stroke={layer.color} strokeWidth={layer.width} opacity={layer.opacity} />
          ))}
        </g>
      </g>
    );
  }

  const style = {
    fill: resolve(shape.fill),
    stroke: shape.stroke,
    strokeWidth: shape.strokeWidth,
    opacity: shape.opacity,
    strokeLinecap: shape.stroke ? ("round" as const) : undefined,
  };
  switch (shape.kind) {
    case "rect":
      return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} style={style} />;
    case "circle":
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} style={style} />;
    case "ellipse":
      return (
        <ellipse
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          transform={shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined}
          style={style}
        />
      );
    case "path":
      return <path d={shape.d} style={style} />;
  }
}
