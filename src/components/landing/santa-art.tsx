import type { ReactNode } from "react";
import {
  ARM_LEFT,
  ARM_RIGHT,
  BEARD,
  CARTOON_FACE,
  CARTOON_MUSTACHE,
  COAT,
  HAT,
  HEAD_SKIN,
  LEG_LEFT,
  LEG_RIGHT,
  SANTA_BOX,
  SHADOW,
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
export function SantaArt({ dance, playing = true, className, label }: SantaArtProps) {
  return (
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

          <g className="santa-head">
            <ShapeSvg shape={HEAD_SKIN()} />
            <Shapes list={CARTOON_FACE} />
            <ShapeSvg shape={BEARD} />
            <Shapes list={CARTOON_MUSTACHE} />
            <Shapes list={HAT} />
          </g>
        </g>
      </g>
    </svg>
  );
}

function Shapes({ list }: { list: readonly Shape[] }): ReactNode {
  return list.map((shape, i) => <ShapeSvg key={i} shape={shape} />);
}

function ShapeSvg({ shape }: { shape: Shape }) {
  const style = {
    fill: shape.fill,
    stroke: shape.stroke,
    strokeWidth: shape.strokeWidth,
    opacity: shape.opacity,
    strokeLinecap: shape.stroke ? ("round" as const) : undefined,
  };
  switch (shape.kind) {
    case "rect":
      return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} rx={shape.rx} {...style} />;
    case "circle":
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...style} />;
    case "ellipse":
      return (
        <ellipse
          cx={shape.cx}
          cy={shape.cy}
          rx={shape.rx}
          ry={shape.ry}
          transform={shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined}
          {...style}
        />
      );
    case "path":
      return <path d={shape.d} {...style} />;
  }
}
