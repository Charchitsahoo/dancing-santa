/**
 * Santa's artwork as plain data. The landing page draws it as SVG and the studio draws the same
 * shapes on a canvas, so the hero Santa and the video Santa are always the same character.
 * Coordinates are in a 320 x 420 box. Body parts are separate lists because they move separately.
 *
 * The look is a shaded illustration: gradients for volume, darker fold lines, and fur made of
 * many short curved strokes. Nothing is a bitmap, so it stays sharp at any size.
 */
import { hash01 } from "@/lib/prng";

export type GradientStop = readonly [offset: number, color: string];

export type Gradient =
  | { kind: "linear"; x1: number; y1: number; x2: number; y2: number; stops: readonly GradientStop[] }
  | { kind: "radial"; cx: number; cy: number; r: number; stops: readonly GradientStop[] };

/** A flat colour, or the name of an entry in `GRADIENTS`. */
export type Fill = string | { gradient: string };

export interface FurSpec {
  /** Unique name. The SVG uses it for the clip path's id. */
  id: string;
  /** SVG path that the strokes are clipped to (the fur's outline). */
  clip: string;
  box: { x: number; y: number; w: number; h: number };
  /** Strokes per layer. */
  count: number;
  seed: number;
  length: number;
  /** How the hairs lie: hanging down, lying side to side, or growing out from the centre. */
  dir: "down" | "across" | "radial";
  color: string;
  width: number;
  opacity?: number;
}

export type Shape = {
  fill?: Fill;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
} & (
  | { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number; rotate?: number }
  | { kind: "path"; d: string }
  | ({ kind: "fur" } & FurSpec)
);

export const SANTA_BOX = { width: 320, height: 420 } as const;

const WHITE = "#f4f0e7";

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

const stops = (...s: GradientStop[]) => s;

export const GRADIENTS: Record<string, Gradient> = {
  coat: { kind: "linear", x1: 92, y1: 0, x2: 228, y2: 0, stops: stops([0, "#e7424f"], [0.4, "#c91f39"], [1, "#74101f"]) },
  coatSheen: { kind: "radial", cx: 128, cy: 205, r: 80, stops: stops([0, "rgba(255,255,255,0.26)"], [1, "rgba(255,255,255,0)"]) },
  coatShade: { kind: "linear", x1: 150, y1: 0, x2: 230, y2: 0, stops: stops([0, "rgba(40,0,10,0)"], [1, "rgba(40,0,10,0.45)"]) },
  pantsL: { kind: "linear", x1: 119, y1: 0, x2: 151, y2: 0, stops: stops([0, "#b3213a"], [0.5, "#8f1429"], [1, "#620c1c"]) },
  pantsR: { kind: "linear", x1: 169, y1: 0, x2: 201, y2: 0, stops: stops([0, "#b3213a"], [0.5, "#8f1429"], [1, "#620c1c"]) },
  boot: { kind: "linear", x1: 0, y1: 362, x2: 0, y2: 386, stops: stops([0, "#4a423d"], [0.35, "#1b1614"], [1, "#070605"]) },
  belt: { kind: "linear", x1: 0, y1: 236, x2: 0, y2: 262, stops: stops([0, "#3a322d"], [0.4, "#16110f"], [1, "#050403"]) },
  gold: { kind: "linear", x1: 142, y1: 232, x2: 178, y2: 268, stops: stops([0, "#fff0b0"], [0.35, "#e9b73f"], [0.7, "#b8791a"], [1, "#f4cd5f"]) },
  hat: { kind: "linear", x1: 112, y1: 20, x2: 236, y2: 96, stops: stops([0, "#e94656"], [0.5, "#c61f38"], [1, "#7c1120"]) },
  pom: { kind: "radial", cx: 232, cy: 66, r: 16, stops: stops([0, "#ffffff"], [1, "#d9d4c8"]) },
  beard: { kind: "linear", x1: 0, y1: 110, x2: 0, y2: 214, stops: stops([0, "#fbf9f4"], [0.55, "#ebe7de"], [1, "#c9c4b9"]) },
  skinPainted: { kind: "radial", cx: 150, cy: 112, r: 54, stops: stops([0, "#ffdcbb"], [0.65, "#f3b78e"], [1, "#d98c66"]) },
  cheekL: { kind: "radial", cx: 140, cy: 129, r: 11, stops: stops([0, "rgba(232,100,110,0.55)"], [1, "rgba(232,100,110,0)"]) },
  cheekR: { kind: "radial", cx: 180, cy: 129, r: 11, stops: stops([0, "rgba(232,100,110,0.55)"], [1, "rgba(232,100,110,0)"]) },
  // Light and shadow laid over a real face so it looks like it sits under the hat and above the beard.
  faceShade: {
    kind: "linear",
    x1: 0,
    y1: 80,
    x2: 0,
    y2: 169,
    stops: stops(
      [0, "rgba(40,8,8,0.55)"],
      [0.3, "rgba(40,8,8,0)"],
      [0.62, "rgba(40,8,8,0)"],
      [1, "rgba(40,8,8,0.4)"],
    ),
  },
  faceEdge: {
    kind: "radial",
    cx: 160,
    cy: 125,
    r: 44,
    stops: stops([0.7, "rgba(40,8,8,0)"], [1, "rgba(40,8,8,0.3)"]),
  },
  floorShadow: { kind: "radial", cx: 160, cy: 392, r: 90, stops: stops([0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]) },
};

/** A rounded rectangle as an SVG path, for clipping fur to it. */
export function roundRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${x + rr} ${y}H${x + w - rr}A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}V${y + h - rr}` +
    `A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}H${x + rr}A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}` +
    `V${y + rr}A${rr} ${rr} 0 0 1 ${x + rr} ${y}Z`
  );
}

const ellipsePath = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;

const strokeCache = new Map<string, string>();

/**
 * One SVG path string holding all of a fur layer's short curved hairs. Both the SVG and the canvas
 * draw this exact string, so the fur is identical in both.
 */
export function furStrokes(spec: FurSpec, layer: number): string {
  const key = `${spec.id}:${layer}:${spec.count}`;
  const cached = strokeCache.get(key);
  if (cached) return cached;

  const { box, count, seed, length, dir } = spec;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const h = seed + layer * 977 + i * 13.37;
    const x = box.x + hash01(h) * box.w;
    const y = box.y + hash01(h + 1.7) * box.h;
    let angle: number; // Radians; 0 points right, PI/2 points down.
    if (dir === "down") angle = Math.PI / 2 + ((x - cx) / box.w) * 0.9 + (hash01(h + 3) - 0.5) * 0.5;
    else if (dir === "across") angle = (hash01(h + 3) - 0.5) * 0.7 + ((y - cy) / box.h) * 0.4;
    else angle = Math.atan2(y - cy, x - cx) + (hash01(h + 3) - 0.5) * 0.5;
    const len = length * (0.6 + hash01(h + 5) * 0.8);
    const bend = (hash01(h + 7) - 0.5) * len * 0.6;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const mx = (x + ex) / 2 - Math.sin(angle) * bend;
    const my = (y + ey) / 2 + Math.cos(angle) * bend;
    parts.push(`M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
  }
  const path = parts.join("");
  strokeCache.set(key, path);
  return path;
}

/** The three tones every fur patch is drawn with, from back to front. */
export const FUR_LAYERS = [
  { color: "#b8b2a6", width: 1.5, opacity: 0.55, share: 0.5 },
  { color: "#e4dfd3", width: 1.3, opacity: 0.8, share: 0.8 },
  { color: "#ffffff", width: 1.1, opacity: 0.95, share: 1 },
] as const;

/** The hair strokes of a fur patch, one entry per tone, back to front. */
export function furLayers(spec: FurSpec, detail = 1): { d: string; color: string; width: number; opacity: number }[] {
  return FUR_LAYERS.map((layer, i) => ({
    d: furStrokes({ ...spec, count: Math.max(1, Math.round(spec.count * layer.share * detail)) }, i),
    color: layer.color,
    width: layer.width,
    opacity: layer.opacity * (spec.opacity ?? 1),
  }));
}

function fur(
  id: string,
  clip: string,
  box: FurSpec["box"],
  dir: FurSpec["dir"],
  count: number,
  length: number,
  seed: number,
): Shape {
  return { kind: "fur", id, clip, box, dir, count, length, seed, color: "#ffffff", width: 1.1 };
}

/** A patch of white fur: a base shape plus the hairs on top. */
function furRect(id: string, x: number, y: number, w: number, h: number, r: number, dir: FurSpec["dir"], seed: number): Shape[] {
  const count = Math.round((w * h) / 22);
  return [
    { kind: "rect", x, y, width: w, height: h, rx: r, fill: WHITE },
    fur(id, roundRectPath(x, y, w, h, r), { x, y, w, h }, dir, count, 9, seed),
  ];
}

export const SHADOW: Shape = { kind: "ellipse", cx: 160, cy: 392, rx: 92, ry: 12, fill: { gradient: "floorShadow" } };

const boot = (side: "l" | "r"): Shape[] => {
  const left = side === "l";
  const d = left
    ? "M112 362 h46 a8 8 0 0 1 8 8 v8 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-2 a14 14 0 0 1 14 -14z"
    : "M162 362 h46 a14 14 0 0 1 14 14 v2 a8 8 0 0 1 -8 8 h-52 a8 8 0 0 1 -8 -8 v-8 a8 8 0 0 1 8 -8z";
  return [
    { kind: "path", d, fill: { gradient: "boot" } },
    { kind: "ellipse", cx: left ? 126 : 196, cy: 375, rx: 12, ry: 3.2, rotate: left ? -12 : 12, fill: "#fff", opacity: 0.2 },
    { kind: "rect", x: left ? 98 : 154, y: 383, width: 68, height: 4, rx: 2, fill: "#050403", opacity: 0.8 },
  ];
};

export const LEG_LEFT: Shape[] = [
  { kind: "rect", x: 119, y: 296, width: 32, height: 74, rx: 14, fill: { gradient: "pantsL" } },
  { kind: "path", d: "M127 310 C124 330 125 350 128 362", stroke: "rgba(255,255,255,0.14)", strokeWidth: 3, fill: "none" },
  { kind: "path", d: "M146 308 C148 328 147 346 145 360", stroke: "rgba(40,0,10,0.3)", strokeWidth: 2.5, fill: "none" },
  ...boot("l"),
  ...furRect("furCuffL", 108, 354, 50, 13, 6, "across", 11),
];

export const LEG_RIGHT: Shape[] = [
  { kind: "rect", x: 169, y: 296, width: 32, height: 74, rx: 14, fill: { gradient: "pantsR" } },
  { kind: "path", d: "M177 310 C174 330 175 350 178 362", stroke: "rgba(255,255,255,0.14)", strokeWidth: 3, fill: "none" },
  { kind: "path", d: "M196 308 C198 328 197 346 195 360", stroke: "rgba(40,0,10,0.3)", strokeWidth: 2.5, fill: "none" },
  ...boot("r"),
  ...furRect("furCuffR", 162, 354, 50, 13, 6, "across", 12),
];

function arm(side: "l" | "r"): Shape[] {
  const left = side === "l";
  const sx = left ? 105 : 215; // Shoulder.
  const hx = left ? 62 : 258; // End of the sleeve.
  const gx = left ? 60 : 260; // Glove centre.
  const cx = left ? 68 : 252; // Fur cuff centre, just before the glove.
  // Light comes from above: a highlight along the sleeve's upper edge and a shadow along the lower edge.
  const hl = left ? [-4.3, -4.1] : [4.3, -4.1];
  return [
    { kind: "path", d: `M${sx} 202 L${hx} 247`, stroke: "#bf1d37", strokeWidth: 28, fill: "none" },
    { kind: "path", d: `M${sx - hl[0]} ${202 - hl[1]} L${hx - hl[0]} ${247 - hl[1]}`, stroke: "rgba(40,0,10,0.35)", strokeWidth: 9, fill: "none" },
    { kind: "path", d: `M${sx + hl[0]} ${202 + hl[1]} L${hx + hl[0]} ${247 + hl[1]}`, stroke: "rgba(255,255,255,0.2)", strokeWidth: 8, fill: "none" },
    // Fur cuff, turned across the wrist.
    { kind: "ellipse", cx, cy: 242, rx: 17, ry: 11, rotate: left ? 44 : -44, fill: WHITE },
    fur(`furCuff${side}`, ellipsePath(cx, 242, 17, 11), { x: cx - 17, y: 231, w: 34, h: 22 }, "radial", 50, 7, left ? 21 : 22),
    // Black leather glove with a thumb and a glossy highlight.
    { kind: "circle", cx: gx, cy: 252, r: 13, fill: "#17120f" },
    { kind: "ellipse", cx: left ? gx + 9 : gx - 9, cy: 258, rx: 5.5, ry: 8, rotate: left ? -25 : 25, fill: "#17120f" },
    { kind: "ellipse", cx: left ? gx - 3 : gx + 3, cy: 247, rx: 4.5, ry: 2.5, rotate: left ? -30 : 30, fill: "#fff", opacity: 0.22 },
  ];
}

export const ARM_LEFT: Shape[] = arm("l");
export const ARM_RIGHT: Shape[] = arm("r");

export const COAT: Shape[] = [
  { kind: "rect", x: 92, y: 170, width: 136, height: 146, rx: 52, fill: { gradient: "coat" } },
  { kind: "rect", x: 92, y: 170, width: 136, height: 146, rx: 52, fill: { gradient: "coatSheen" } },
  { kind: "rect", x: 92, y: 170, width: 136, height: 146, rx: 52, fill: { gradient: "coatShade" } },
  // Folds in the fabric.
  { kind: "path", d: "M108 192 C100 214 100 234 106 250", stroke: "rgba(70,0,14,0.35)", strokeWidth: 2.5, fill: "none" },
  { kind: "path", d: "M122 270 C130 286 130 300 126 308", stroke: "rgba(70,0,14,0.3)", strokeWidth: 2.5, fill: "none" },
  { kind: "path", d: "M198 268 C192 286 194 300 200 308", stroke: "rgba(70,0,14,0.38)", strokeWidth: 2.5, fill: "none" },
  { kind: "path", d: "M116 262 C140 276 180 276 204 262", stroke: "rgba(70,0,14,0.28)", strokeWidth: 3, fill: "none" },
  { kind: "path", d: "M112 190 C116 176 122 174 130 176", stroke: "rgba(255,255,255,0.18)", strokeWidth: 3, fill: "none" },
  // Fur: hem, the opening down the front, and the collar around the neck.
  ...furRect("furHem", 88, 292, 144, 26, 12, "across", 31),
  ...furRect("furFront", 149, 172, 22, 124, 8, "down", 32),
  // Belt.
  { kind: "rect", x: 92, y: 238, width: 136, height: 24, fill: { gradient: "belt" } },
  { kind: "rect", x: 92, y: 238, width: 136, height: 2.5, fill: "#fff", opacity: 0.16 },
  { kind: "path", d: "M96 256 H224", stroke: "rgba(220,200,150,0.35)", strokeWidth: 1, fill: "none" },
  // Buckle.
  { kind: "rect", x: 140, y: 231, width: 40, height: 38, rx: 7, fill: { gradient: "gold" } },
  { kind: "rect", x: 149, y: 240, width: 22, height: 20, rx: 3, fill: "#17110d" },
  { kind: "rect", x: 140, y: 231, width: 40, height: 38, rx: 7, fill: "none", stroke: "#9a6612", strokeWidth: 1.6 },
  { kind: "path", d: "M146 236 H168", stroke: "rgba(255,255,255,0.7)", strokeWidth: 2, fill: "none" },
  { kind: "circle", cx: 160, cy: 205, r: 4, fill: "#7a1020" },
  { kind: "circle", cx: 160, cy: 283, r: 4, fill: "#7a1020" },
];

/** Fur collar. Drawn before the head so the beard sits over it. */
export const COLLAR: Shape[] = [
  { kind: "ellipse", cx: 160, cy: 176, rx: 56, ry: 15, fill: WHITE },
  fur("furCollar", ellipsePath(160, 176, 56, 15), { x: 104, y: 161, w: 112, h: 30 }, "across", 140, 9, 41),
];

/** The base of the head. With a real face, this is tinted to the person's skin tone. */
export const HEAD_SKIN = (tone?: string): Shape => ({
  kind: "circle",
  cx: HEAD.center.x,
  cy: HEAD.center.y,
  r: HEAD.radius,
  fill: tone ?? { gradient: "skinPainted" },
});

/** A painted face for the landing page. In the studio the person's own face replaces it. */
export const CARTOON_FACE: Shape[] = [
  { kind: "circle", cx: 140, cy: 129, r: 11, fill: { gradient: "cheekL" } },
  { kind: "circle", cx: 180, cy: 129, r: 11, fill: { gradient: "cheekR" } },
  // Bushy white eyebrows.
  { kind: "path", d: "M132 105 Q145 97 158 104", stroke: "#f2eee5", strokeWidth: 5.5, fill: "none" },
  { kind: "path", d: "M162 104 Q175 97 188 105", stroke: "#f2eee5", strokeWidth: 5.5, fill: "none" },
  // Eyes: white, iris, pupil, a catch-light, and a soft lid line.
  { kind: "ellipse", cx: 146, cy: 116, rx: 6.6, ry: 4.2, fill: "#fbfaf7" },
  { kind: "ellipse", cx: 174, cy: 116, rx: 6.6, ry: 4.2, fill: "#fbfaf7" },
  { kind: "circle", cx: 146, cy: 116, r: 3.4, fill: "#3b6e92" },
  { kind: "circle", cx: 174, cy: 116, r: 3.4, fill: "#3b6e92" },
  { kind: "circle", cx: 146, cy: 116, r: 1.7, fill: "#0e0d0d" },
  { kind: "circle", cx: 174, cy: 116, r: 1.7, fill: "#0e0d0d" },
  { kind: "circle", cx: 147.3, cy: 114.8, r: 0.9, fill: "#fff" },
  { kind: "circle", cx: 175.3, cy: 114.8, r: 0.9, fill: "#fff" },
  { kind: "path", d: "M139 114 Q146 110 153 114", stroke: "rgba(90,40,30,0.6)", strokeWidth: 1.2, fill: "none" },
  { kind: "path", d: "M167 114 Q174 110 181 114", stroke: "rgba(90,40,30,0.6)", strokeWidth: 1.2, fill: "none" },
  // Nose, with a highlight and two shaded nostrils.
  { kind: "ellipse", cx: 160, cy: 130, rx: 8, ry: 8.5, fill: "#eea383" },
  { kind: "ellipse", cx: 157.5, cy: 127, rx: 3, ry: 2.4, fill: "#fff", opacity: 0.35 },
  { kind: "ellipse", cx: 156, cy: 135.5, rx: 2, ry: 1.2, fill: "#a85a48", opacity: 0.7 },
  { kind: "ellipse", cx: 164, cy: 135.5, rx: 2, ry: 1.2, fill: "#a85a48", opacity: 0.7 },
  // Smiling mouth under the moustache.
  { kind: "path", d: "M149 150 Q160 163 171 150 Q160 154 149 150Z", fill: "#7e1f26" },
  { kind: "path", d: "M152 151 Q160 156 168 151 Q160 153 152 151Z", fill: "#fbf6ee" },
];

/** Soft shadows and light laid over a real face so it sits naturally under the hat and over the beard. */
export const FACE_SHADE: Shape[] = [
  { kind: "circle", cx: 160, cy: 125, r: 44, fill: { gradient: "faceShade" } },
  { kind: "circle", cx: 160, cy: 125, r: 44, fill: { gradient: "faceEdge" } },
];

const BEARD_PATH =
  "M110 110 C104 172 128 214 160 214 C192 214 216 172 210 110 C206 130 198 142 190 150 C178 160 142 160 130 150 C122 142 114 130 110 110Z";

/** Hair at the temples that joins the beard to the hat. */
const TEMPLE_L = "M110 84 C103 100 103 118 109 132 C118 122 124 106 126 86Z";
const TEMPLE_R = "M210 84 C217 100 217 118 211 132 C202 122 196 106 194 86Z";

export const TEMPLE_HAIR: Shape[] = [
  { kind: "path", d: TEMPLE_L, fill: WHITE },
  fur("furTempleL", TEMPLE_L, { x: 102, y: 84, w: 26, h: 50 }, "down", 40, 9, 51),
  { kind: "path", d: TEMPLE_R, fill: WHITE },
  fur("furTempleR", TEMPLE_R, { x: 192, y: 84, w: 26, h: 50 }, "down", 40, 9, 52),
];

/** A horseshoe beard that frames the jaw and leaves the eyes, nose and mouth open. */
export const BEARD: Shape[] = [
  { kind: "path", d: BEARD_PATH, fill: { gradient: "beard" } },
  fur("furBeard", BEARD_PATH, { x: 104, y: 110, w: 112, h: 106 }, "down", 320, 15, 61),
  // A touch of shadow under the lip, where the beard curls out.
  { kind: "path", d: "M128 150 C140 160 180 160 192 150", stroke: "rgba(120,110,100,0.35)", strokeWidth: 3, fill: "none" },
];

const MUSTACHE_PATH =
  "M160 137 C152 130 132 131 124 143 C122 150 136 156 150 151 C155 149 158 146 160 144 C162 146 165 149 170 151 C184 156 198 150 196 143 C188 131 168 130 160 137Z";

export const CARTOON_MUSTACHE: Shape[] = [
  { kind: "path", d: MUSTACHE_PATH, fill: WHITE },
  fur("furMustache", MUSTACHE_PATH, { x: 122, y: 130, w: 76, h: 28 }, "radial", 90, 8, 71),
];

const HAT_PATH = "M118 92 C112 46 140 16 178 16 C210 16 228 38 236 68 C239 82 230 90 220 86 L118 92Z";

export const HAT: Shape[] = [
  { kind: "path", d: HAT_PATH, fill: { gradient: "hat" } },
  // Folds and a highlight along the crown.
  { kind: "path", d: "M134 82 C138 60 148 42 164 30", stroke: "rgba(70,0,14,0.32)", strokeWidth: 3, fill: "none" },
  { kind: "path", d: "M172 84 C180 62 196 46 214 40", stroke: "rgba(70,0,14,0.3)", strokeWidth: 3, fill: "none" },
  { kind: "path", d: "M126 70 C128 52 140 36 156 26", stroke: "rgba(255,255,255,0.22)", strokeWidth: 4, fill: "none" },
  // Fur brim and pom-pom.
  { kind: "rect", x: 112, y: 78, width: 104, height: 24, rx: 12, fill: WHITE },
  fur("furBrim", roundRectPath(112, 78, 104, 24, 12), { x: 112, y: 78, w: 104, h: 24 }, "across", 150, 9, 81),
  { kind: "circle", cx: 236, cy: 70, r: 13, fill: { gradient: "pom" } },
  fur("furPom", ellipsePath(236, 70, 13, 13), { x: 223, y: 57, w: 26, h: 26 }, "radial", 70, 6, 91),
];

/* ---- the same artwork cut into the pieces the dancing rig moves separately ---- */

const isFront = (i: number) => i === 10 || i === 11 || i >= 15; // fur opening, buckle and buttons in COAT
export const COAT_BASE: Shape[] = COAT.filter((_, i) => !isFront(i));
export const COAT_FRONT: Shape[] = [
  ...COAT.slice(10, 12),
  { kind: "rect", x: 148, y: 238, width: 24, height: 24, fill: { gradient: "belt" } },
  ...COAT.slice(15),
];
/** A boot with its fur cuff, toes to the right. */
export const BOOT: Shape[] = LEG_RIGHT.slice(3);
/** The fur at the end of a sleeve. */
export const CUFF: Shape[] = ARM_RIGHT.slice(3, 5);
export const HAT_CROWN: Shape[] = [...HAT.slice(0, 4), ...HAT.slice(6)];
export const HAT_BRIM: Shape[] = HAT.slice(4, 6);
/** The back of his head, seen when he turns round. */
export const BACK_HAIR: Shape[] = [
  { kind: "circle", cx: 160, cy: 126, r: 48, fill: { gradient: "beard" } },
  fur("furBack", ellipsePath(160, 126, 48, 48), { x: 112, y: 78, w: 96, h: 96 }, "down", 240, 13, 95),
];

/** Every fur patch in the artwork. The landing page defines them once for all its Santas. */
export function allFurShapes(): Extract<Shape, { kind: "fur" }>[] {
  const lists: readonly Shape[][] = [
    LEG_LEFT,
    LEG_RIGHT,
    ARM_LEFT,
    ARM_RIGHT,
    COAT,
    COLLAR,
    TEMPLE_HAIR,
    BEARD,
    CARTOON_MUSTACHE,
    HAT,
  ];
  return lists.flat().filter((shape): shape is Extract<Shape, { kind: "fur" }> => shape.kind === "fur");
}
