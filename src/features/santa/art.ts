/**
 * Santa's artwork as plain data. The landing page draws it as SVG and the studio draws the same
 * shapes on a canvas, so the hero Santa and the video Santa are always the same character.
 * Coordinates are in a 320 x 420 box. Body parts are separate lists because they move separately.
 */

export type Shape = {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
} & (
  | { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; rotate?: number }
  | { kind: "path"; d: string }
);

export const SANTA_BOX = { width: 320, height: 420 } as const;

const RED = "#d7263d";
const DARK_RED = "#9e1a2c";
const WHITE = "#f7f4ec";
const BLACK = "#15110f";
const GOLD = "#f5c451";

/** Pivot points for the moving parts, in art coordinates. */
export const PIVOTS = {
  shoulderLeft: { x: 105, y: 200 },
  shoulderRight: { x: 215, y: 200 },
  hipLeft: { x: 135, y: 300 },
  hipRight: { x: 185, y: 300 },
  torso: { x: 160, y: 300 },
  head: { x: 160, y: 165 },
} as const;

/** Where a real face goes on the head: the eyes sit on `eyeMid`, `eyeDistance` apart. */
export const HEAD = {
  eyeMid: { x: 160, y: 116 },
  eyeDistance: 28,
  /** Width of the head circle. Face offsets are fractions of this. */
  width: 88,
  center: { x: 160, y: 125 },
  radius: 44,
} as const;

export const SHADOW: Shape = { kind: "ellipse", cx: 160, cy: 392, rx: 84, ry: 10, fill: "#000", opacity: 0.28 };

export const LEG_LEFT: Shape[] = [
  { kind: "rect", x: 119, y: 296, width: 32, height: 74, rx: 14, fill: DARK_RED },
  {
    kind: "path",
    d: "M112 362 h46 a8 8 0 0 1 8 8 v8 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-2 a14 14 0 0 1 14 -14z",
    fill: BLACK,
  },
  { kind: "rect", x: 108, y: 358, width: 50, height: 10, rx: 5, fill: WHITE },
];

export const LEG_RIGHT: Shape[] = [
  { kind: "rect", x: 169, y: 296, width: 32, height: 74, rx: 14, fill: DARK_RED },
  {
    kind: "path",
    d: "M162 362 h46 a14 14 0 0 1 14 14 v2 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-8 a8 8 0 0 1 8 -8z",
    fill: BLACK,
  },
  { kind: "rect", x: 162, y: 358, width: 50, height: 10, rx: 5, fill: WHITE },
];

export const ARM_LEFT: Shape[] = [
  { kind: "path", d: "M105 202 L62 247", stroke: RED, strokeWidth: 28, fill: "none" },
  { kind: "circle", cx: 60, cy: 249, r: 15, fill: WHITE },
  { kind: "circle", cx: 54, cy: 256, r: 13, fill: BLACK },
];

export const ARM_RIGHT: Shape[] = [
  { kind: "path", d: "M215 202 L258 247", stroke: RED, strokeWidth: 28, fill: "none" },
  { kind: "circle", cx: 260, cy: 249, r: 15, fill: WHITE },
  { kind: "circle", cx: 266, cy: 256, r: 13, fill: BLACK },
];

export const COAT: Shape[] = [
  { kind: "rect", x: 92, y: 170, width: 136, height: 146, rx: 52, fill: RED },
  { kind: "rect", x: 88, y: 294, width: 144, height: 22, rx: 11, fill: WHITE },
  { kind: "rect", x: 153, y: 178, width: 14, height: 124, rx: 7, fill: WHITE },
  { kind: "rect", x: 92, y: 236, width: 136, height: 22, fill: BLACK },
  { kind: "rect", x: 144, y: 230, width: 32, height: 34, rx: 6, fill: "none", stroke: GOLD, strokeWidth: 6 },
  { kind: "circle", cx: 160, cy: 205, r: 4, fill: DARK_RED },
  { kind: "circle", cx: 160, cy: 275, r: 4, fill: DARK_RED },
];

/** The base of the head. With a real face, `skin` is tinted to the person's skin tone. */
export const HEAD_SKIN = (tone = "#f6c9a0"): Shape => ({
  kind: "circle",
  cx: HEAD.center.x,
  cy: HEAD.center.y,
  r: HEAD.radius,
  fill: tone,
});

/** Cartoon face, used on the landing page. Replaced by the person's face in the studio. */
export const CARTOON_FACE: Shape[] = [
  { kind: "circle", cx: 138, cy: 128, r: 7, fill: "#ec7c8a", opacity: 0.45 },
  { kind: "circle", cx: 182, cy: 128, r: 7, fill: "#ec7c8a", opacity: 0.45 },
  { kind: "circle", cx: 146, cy: 116, r: 4.5, fill: "#1b1b1b" },
  { kind: "circle", cx: 174, cy: 116, r: 4.5, fill: "#1b1b1b" },
  { kind: "circle", cx: 147.5, cy: 114.5, r: 1.4, fill: "#fff" },
  { kind: "circle", cx: 175.5, cy: 114.5, r: 1.4, fill: "#fff" },
  { kind: "circle", cx: 160, cy: 130, r: 7.5, fill: "#e8907d" },
  { kind: "ellipse", cx: 160, cy: 152, rx: 6, ry: 4, fill: "#8c2a2a" },
];

/**
 * A horseshoe beard that frames the jaw and leaves the eyes, nose and mouth open,
 * so a real face stays recognisable.
 */
export const BEARD: Shape = {
  kind: "path",
  d: "M110 110 C104 172 128 214 160 214 C192 214 216 172 210 110 C206 130 198 142 190 150 C178 160 142 160 130 150 C122 142 114 130 110 110Z",
  fill: WHITE,
};

export const CARTOON_MUSTACHE: Shape[] = [
  { kind: "ellipse", cx: 146, cy: 141, rx: 17, ry: 9, rotate: 12, fill: WHITE },
  { kind: "ellipse", cx: 174, cy: 141, rx: 17, ry: 9, rotate: -12, fill: WHITE },
];

export const HAT: Shape[] = [
  {
    kind: "path",
    d: "M118 92 C112 46 140 16 178 16 C210 16 228 38 236 68 C239 82 230 90 220 86 L118 92Z",
    fill: RED,
  },
  { kind: "rect", x: 112, y: 78, width: 104, height: 24, rx: 12, fill: WHITE },
  { kind: "circle", cx: 236, cy: 70, r: 13, fill: WHITE },
];
