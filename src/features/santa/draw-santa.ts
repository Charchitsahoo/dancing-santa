import type { Ctx2D } from "./ctx";
import { FACE_SPRITE } from "@/config/face";
import type { FaceAdjustment } from "@/types/face";
import { BEARD, CARTOON_FACE, CARTOON_MUSTACHE, FACE_SHADE, HEAD, HEAD_SKIN, PIVOTS, SHADOW, TEMPLE_HAIR } from "./art";
import { drawShape, drawShapes } from "./draw-shapes";
import { faceDrawTransform } from "./face-placement";
import { drawSprite, PART_BOXES, paintSprite, type FaceSprites, type SantaSprites, type Sprite } from "./sprites";
import type { Pose } from "./pose";
import { RIG, solveRig, type Joint, type Limb, type Skeleton } from "./rig";

export interface SantaFace {
  /** Upright, feathered face cut-out from Phase 3. */
  sprite: ImageBitmap;
  adjustment: FaceAdjustment;
  /** Colour behind the sprite; the person's own skin tone. */
  skinTone: string;
}

/**
 * Draws Santa in art coordinates (320 x 420, floor at y = 388) for one pose. The skeleton says
 * where every joint is; the artwork is hung on it, far things first.
 */
export function drawSanta(ctx: Ctx2D, pose: Pose, sprites: SantaSprites): void {
  const rig = solveRig(pose);
  drawFloorShadow(ctx, rig);

  const legs = [
    { limb: rig.legL, boot: rig.bootL },
    { limb: rig.legR, boot: rig.bootR },
  ].sort((a, b) => a.limb.end.z - b.limb.end.z);
  for (const { limb, boot } of legs) drawLeg(ctx, limb, boot, sprites);

  const arms = [
    { side: -1, limb: rig.armL, point: pose.pointL, open: pose.openL, over: pose.overL },
    { side: 1, limb: rig.armR, point: pose.pointR, open: pose.openR, over: pose.overR },
  ].sort((a, b) => a.limb.mid.z - b.limb.mid.z);
  const behind = (l: Limb) => l.root.z + l.mid.z + l.end.z < -45;
  for (const a of arms) if (behind(a.limb)) drawArm(ctx, a.limb, a.side, a.point, a.open, sprites);

  drawBody(ctx, rig, sprites);
  for (const a of arms) if (!behind(a.limb) && a.over < 0.5) drawArm(ctx, a.limb, a.side, a.point, a.open, sprites);
  drawHead(ctx, rig, pose, sprites);
  for (const a of arms) if (!behind(a.limb) && a.over >= 0.5) drawArm(ctx, a.limb, a.side, a.point, a.open, sprites);
}

/** Soft shadow under whatever is closest to the floor. It spreads and fades as he leaves the ground. */
function drawFloorShadow(ctx: Ctx2D, rig: Skeleton) {
  const xs = [rig.legL.end, rig.legR.end, rig.pelvis].map((j) => ({ x: j.x, y: j.y }));
  const chest = rig.spine(90);
  xs.push({ x: chest.x, y: chest.y });
  const lowest = Math.max(rig.legL.end.y, rig.legR.end.y, rig.pelvis.y + 40, chest.y + 40);
  const gap = Math.max(0, RIG.ankleY - lowest);
  const weigh = xs.map((j) => Math.max(0.05, 1 - Math.max(0, RIG.ankleY - j.y) / 150));
  const total = weigh.reduce((a, b) => a + b, 0);
  const cx = xs.reduce((sum, j, i) => sum + j.x * weigh[i], 0) / total;
  ctx.save();
  ctx.globalAlpha *= 1 - Math.min(0.55, gap / 70);
  ctx.translate(cx, 392);
  ctx.scale(1 + Math.min(0.25, gap / 160), 1);
  ctx.translate(-160, -392);
  drawShape(ctx, SHADOW);
  ctx.restore();
}

/* ---------- limbs ---------- */

interface Cloth {
  color: string;
  edge: string;
  width: number;
}
const SLEEVE: Cloth = { color: "#c5203a", edge: "#6d0d1e", width: 27 };
const TROUSER: Cloth = { color: "#9c1830", edge: "#4f0817", width: 31 };

/** A bending tube of cloth: dark edge, colour, then shade on the underside and light along the top. */
function drawCloth(ctx: Ctx2D, limb: Limb, cloth: Cloth) {
  const { root, mid, end } = limb;
  const path = (dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(root.x + dx, root.y + dy);
    // round the joint a little, so it bends like stuffed cloth and not like a hinge
    const k = 0.72;
    ctx.lineTo(root.x + (mid.x - root.x) * k + dx, root.y + (mid.y - root.y) * k + dy);
    ctx.quadraticCurveTo(mid.x + dx, mid.y + dy, mid.x + (end.x - mid.x) * (1 - k) + dx, mid.y + (end.y - mid.y) * (1 - k) + dy);
    ctx.lineTo(end.x + dx, end.y + dy);
    ctx.stroke();
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = cloth.edge;
  ctx.lineWidth = cloth.width + 2;
  path(0, 0);
  ctx.strokeStyle = cloth.color;
  ctx.lineWidth = cloth.width;
  path(0, 0);
  ctx.strokeStyle = "rgba(40,0,10,0.26)";
  ctx.lineWidth = cloth.width * 0.36;
  path(cloth.width * 0.2, cloth.width * 0.24);
  ctx.strokeStyle = "rgba(255,255,255,0.17)";
  ctx.lineWidth = cloth.width * 0.26;
  path(-cloth.width * 0.18, -cloth.width * 0.22);
}

function drawLeg(ctx: Ctx2D, limb: Limb, boot: { facing: number; angle: number }, sprites: SantaSprites) {
  drawCloth(ctx, limb, TROUSER);
  const grow = 1 + limb.end.z * 0.0022;
  ctx.save();
  ctx.translate(limb.end.x, limb.end.y);
  ctx.rotate(boot.angle);
  ctx.scale(boot.facing * grow, grow);
  ctx.translate(-187, -RIG.ankleY);
  drawSprite(ctx, sprites.boot);
  ctx.restore();
}

function drawArm(ctx: Ctx2D, limb: Limb, side: number, point: number, open: number, sprites: SantaSprites) {
  drawCloth(ctx, limb, SLEEVE);
  const { mid, end } = limb;
  // the way the forearm points; when it comes straight at us there is no direction, so ease towards down
  const dx = end.x - mid.x;
  const dy = end.y - mid.y;
  const angle = Math.atan2(dy + 2, dx);
  const grow = 1 + end.z * 0.0026;
  drawGlove(ctx, end, angle, side, grow, point, open);
  ctx.save();
  ctx.translate(end.x, end.y);
  ctx.rotate(angle - Math.PI / 4);
  ctx.scale(grow, grow);
  ctx.translate(-252, -242); // the cuff in the artwork, where the sleeve runs down to the right
  drawSprite(ctx, sprites.cuff);
  ctx.restore();
}

/** A black leather glove. Fingers grow out of the fist for pointing and for open hands. */
function drawGlove(ctx: Ctx2D, at: Joint, angle: number, side: number, grow: number, point: number, open: number) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  ctx.scale(grow, grow * side); // thumb towards the body
  ctx.lineCap = "round";
  const finger = (x: number, y: number, a: number, length: number, width: number) => {
    if (length < 0.5) return;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    ctx.lineWidth = width;
    ctx.stroke();
  };
  for (const [color, extra] of [["rgba(255,255,255,0.28)", 1.6], ["#17120f", 0]] as const) {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    finger(17, -5, -0.1, 15 * Math.max(point, open), 6.6 + extra);
    finger(18, 1, 0.12, 15 * open, 6.6 + extra);
    finger(17, 6, 0.36, 13 * open, 6.4 + extra);
    finger(15, -9, -0.45, 11 * open, 6 + extra);
    finger(9, 8, 1.15 - 0.2 * open, 9 + 3 * open, 7.4 + extra);
    ctx.beginPath();
    ctx.ellipse(12, 0, 13 + extra / 2, 11.5 + extra / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.ellipse(12, -5, 5, 2.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ---------- body ---------- */

/** The art's hip line: heights above it are measured from here. */
const HIP_Y = PIVOTS.torso.y;
const SLICE = 5;

/** Draws a coat piece in thin bands along the spine, so the body really bends instead of tilting like a board. */
function drawAlongSpine(ctx: Ctx2D, rig: Skeleton, sprite: Sprite, squeeze: number, slide: number) {
  const k = sprite.canvas.height / sprite.h;
  for (let y = sprite.y + sprite.h - SLICE; y >= sprite.y; y -= SLICE) {
    const h = HIP_Y - (y + SLICE / 2);
    const s = rig.spine(h);
    const over = y + SLICE < sprite.y + sprite.h ? 1.2 : 0; // overlap the band below, so no gap opens in a bend
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    // slide: how far round the barrel of the body this piece has moved
    ctx.translate(slide * (52 + 10 * Math.exp(-(((h - 45) / 50) ** 2))), 0);
    ctx.scale(s.width * squeeze, 1);
    ctx.drawImage(
      sprite.canvas,
      0, (y - sprite.y) * k, sprite.canvas.width, (SLICE + over) * k,
      sprite.x - 160, -SLICE / 2, sprite.w, SLICE + over,
    );
    ctx.restore();
  }
}

function drawBody(ctx: Ctx2D, rig: Skeleton, sprites: SantaSprites) {
  drawAlongSpine(ctx, rig, sprites.coat, 1, 0);
  const facing = Math.cos(rig.chestYaw);
  if (facing > 0.08) drawAlongSpine(ctx, rig, sprites.coatFront, facing, Math.sin(rig.chestYaw));
}

/* ---------- head ---------- */

function drawHead(ctx: Ctx2D, rig: Skeleton, pose: Pose, sprites: SantaSprites) {
  const facing = Math.cos(rig.headYaw);
  const side = Math.sin(rig.headYaw);
  ctx.save();
  ctx.translate(rig.neck.x, rig.neck.y);
  ctx.rotate(rig.neck.angle);
  ctx.translate(-PIVOTS.head.x, -PIVOTS.head.y);

  drawSprite(ctx, sprites.hair);
  if (facing > 0.05) {
    // the face slides round the head and narrows as it turns away
    const onHead = (sprite: Sprite, travel: number, narrow: number, lag: number) => {
      ctx.save();
      ctx.translate(160 + side * travel, 125 + pose.nod * 0.12);
      ctx.transform(1, 0, lag, 1, 0, 0);
      ctx.scale(1 - (1 - facing) * narrow, 1);
      ctx.translate(-160, -125);
      drawSprite(ctx, sprite);
      ctx.restore();
    };
    onHead(sprites.face, 22, 0.75, 0);
    onHead(sprites.beard, 20, 0.6, -pose.drag * 0.006);
  }
  // the crown and pom-pom trail behind; the brim stays put
  ctx.save();
  ctx.translate(166, 92);
  ctx.rotate(-pose.drag * 0.016);
  if (facing < 0) ctx.scale(-1, 1);
  ctx.translate(-166, -92);
  drawSprite(ctx, sprites.hat);
  ctx.restore();
  drawSprite(ctx, sprites.brim);
  ctx.restore();
}

/** Skin, the person's face (or the painted one) and the beard around it, ready for `drawSanta`. */
export function paintFaceSprites(pixelsPerUnit: number, face?: SantaFace): FaceSprites {
  return {
    face: paintSprite(PART_BOXES.face, pixelsPerUnit, (ctx) => {
      if (!face) {
        drawShape(ctx, HEAD_SKIN());
        drawShapes(ctx, CARTOON_FACE);
        return;
      }
      ctx.beginPath();
      ctx.arc(HEAD.center.x, HEAD.center.y, HEAD.radius + 3, 0, Math.PI * 2);
      ctx.clip();
      drawShape(ctx, HEAD_SKIN(face.skinTone));
      const t = faceDrawTransform(face.adjustment);
      const size = FACE_SPRITE.size;
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.rotationRad);
      ctx.scale(t.scale, t.scale);
      // Draw so the sprite's eye midpoint sits on the origin.
      ctx.drawImage(face.sprite, -FACE_SPRITE.eyeMidX * size, -FACE_SPRITE.eyeMidY * size, size, size);
      ctx.restore();
      drawShapes(ctx, FACE_SHADE);
    }),
    beard: paintSprite(PART_BOXES.beard, pixelsPerUnit, (ctx) => {
      drawShapes(ctx, TEMPLE_HAIR);
      drawShapes(ctx, BEARD);
      if (!face) drawShapes(ctx, CARTOON_MUSTACHE);
    }),
  };
}
