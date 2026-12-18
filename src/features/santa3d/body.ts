import { Bone, Group, Mesh, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three";
import { addSkin, gridMesh, gridRoot, table, tubeAlong } from "./geo";
import type { SantaMaterials } from "./materials";
import { buildStrands, strandMaterial, type StrandStyle } from "./strands";
import { fbm, smoothstep, type Rng } from "./util";
import { Color } from "three";

export type BoneName =
  | "root" | "hips" | "spine" | "chest" | "neck" | "head"
  | "thighL" | "shinL" | "footL" | "thighR" | "shinR" | "footR"
  | "upperArmL" | "forearmL" | "handL" | "upperArmR" | "forearmR" | "handR";

/** Rest-pose joint positions in metres. +x is Santa's left, +z is the way he faces. */
const REST: Record<BoneName, [number, number, number]> = {
  root: [0, 0, 0],
  hips: [0, 0.95, 0],
  spine: [0, 1.08, 0],
  chest: [0, 1.26, 0],
  neck: [0, 1.48, 0],
  head: [0, 1.56, 0],
  thighL: [0.125, 0.93, 0],
  shinL: [0.13, 0.52, 0.015],
  footL: [0.135, 0.1, 0],
  thighR: [-0.125, 0.93, 0],
  shinR: [-0.13, 0.52, 0.015],
  footR: [-0.135, 0.1, 0],
  upperArmL: [0.225, 1.345, 0],
  forearmL: [0.395, 1.115, 0.04],
  handL: [0.46, 0.865, 0.09],
  upperArmR: [-0.225, 1.345, 0],
  forearmR: [-0.395, 1.115, 0.04],
  handR: [-0.46, 0.865, 0.09],
};
const PARENT: Record<BoneName, BoneName | null> = {
  root: null, hips: "root", spine: "hips", chest: "spine", neck: "chest", head: "neck",
  thighL: "hips", shinL: "thighL", footL: "shinL", thighR: "hips", shinR: "thighR", footR: "shinR",
  upperArmL: "chest", forearmL: "upperArmL", handL: "forearmL",
  upperArmR: "chest", forearmR: "upperArmR", handR: "forearmR",
};
export const BONE_ORDER = Object.keys(REST) as BoneName[];

export interface Rig {
  root: Group;
  bones: Record<BoneName, Bone>;
  skeleton: Skeleton;
  index: (n: BoneName) => number;
}

export function buildRig(): Rig {
  const bones = {} as Record<BoneName, Bone>;
  for (const name of BONE_ORDER) {
    const b = new Bone();
    b.name = name;
    bones[name] = b;
  }
  for (const name of BONE_ORDER) {
    const parent = PARENT[name];
    const w = REST[name];
    if (parent) {
      const pw = REST[parent];
      bones[name].position.set(w[0] - pw[0], w[1] - pw[1], w[2] - pw[2]);
      bones[parent].add(bones[name]);
    } else {
      bones[name].position.set(...w);
    }
  }
  const root = new Group();
  root.add(bones.root);
  root.updateMatrixWorld(true);
  const list = BONE_ORDER.map((n) => bones[n]);
  const skeleton = new Skeleton(list);
  return { root, bones, skeleton, index: (n) => BONE_ORDER.indexOf(n) };
}

/** Coat outline: height, half-width, depth in front of the spine line, depth behind. */
export const COAT = table([
  [0.78, 0.305, 0.275, 0.235],
  [0.86, 0.3, 0.29, 0.232],
  [0.95, 0.288, 0.305, 0.228],
  [1.05, 0.278, 0.318, 0.222],
  [1.15, 0.272, 0.292, 0.214],
  [1.25, 0.268, 0.262, 0.205],
  [1.35, 0.255, 0.225, 0.192],
  [1.42, 0.205, 0.165, 0.17],
  [1.47, 0.15, 0.12, 0.13],
  [1.505, 0.082, 0.075, 0.08],
  [1.525, 0.066, 0.064, 0.068],
]);
const coatA = (y: number) => COAT(y, 0);
const coatF = (y: number) => COAT(y, 1);
const coatB = (y: number) => COAT(y, 2);

/** A point on the coat's surface (before folds) at angle phi (0 = front centre) and height y. */
export function coatPoint(phi: number, y: number, out = new Vector3()): Vector3 {
  const s = Math.sin(phi);
  const c = Math.cos(phi);
  return out.set(coatA(y) * s, y, (c >= 0 ? coatF(y) : coatB(y)) * c);
}

const TWO_PI = Math.PI * 2;
const Y0 = 0.78;
const Y1 = 1.525;

export interface BodyParts {
  meshes: Mesh[];
  /** Fur strand styles that need torso skinning, built by the caller together with other styles. */
  skinTorso: (g: import("three").BufferGeometry, rootAttr?: boolean) => void;
}

/** Folds in the velvet: drapes at the hem, bunching around the belt, soft creases across the chest. */
function coatFold(phi: number, y: number): number {
  const ridge = Math.sin(phi * 11 + 5.5 * fbm(phi * 1.4 + 3, y * 2.2, 2, 4)) * 0.5 + 0.5;
  const drape = 0.017 * smoothstep(0.99, 0.8, y) * (0.3 + 0.7 * ridge);
  const belt = 0.0042 * Math.sin((y - 1.0) * 110 + phi * 3) * Math.exp(-(((y - 1.04) / 0.1) ** 2)) * (0.5 + fbm(phi * 3, y * 4, 2, 9));
  const chest = 0.005 * Math.sin(phi * 7 + y * 18) * smoothstep(1.15, 1.3, y) * smoothstep(1.46, 1.36, y);
  const belly = 0.007 * fbm(phi * 4, y * 5, 3, 12) * smoothstep(0.9, 1.05, y) * smoothstep(1.3, 1.15, y);
  return drape + belt + chest + belly;
}

export function buildBody(rig: Rig, mat: SantaMaterials, rng: Rng, density: number) {
  const meshes: Mesh[] = [];
  const { bones, skeleton, index } = rig;

  const skinMesh = (g: import("three").BufferGeometry, m: import("three").Material) => {
    const mesh = new SkinnedMesh(g, m);
    mesh.bind(skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    rig.root.add(mesh);
    meshes.push(mesh);
    return mesh;
  };

  const torsoBones = [index("hips"), index("spine"), index("chest"), index("neck")];
  const torsoJoints = [1.0, 1.2, 1.465];
  const skinTorso = (g: import("three").BufferGeometry) => {
    const root = g.getAttribute("root") ?? g.getAttribute("position");
    addSkin(g, (i) => root.getY(i), torsoBones, torsoJoints, 0.075);
  };

  // ---------- coat ----------
  const coat = gridMesh(
    (u, v) => {
      const y = Y0 + (Y1 - Y0) * v;
      const phi = u * TWO_PI;
      return coatPoint(phi, y);
    },
    120,
    110,
  );
  {
    const g = coat.geometry;
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const phi = (g.getAttribute("uv").getX(i)) * TWO_PI;
      const f = coatFold(phi, y);
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * f, y + nor.getY(i) * f * 0.5, pos.getZ(i) + nor.getZ(i) * f);
    }
    g.computeVertexNormals();
    g.getAttribute("uv").array.forEach((_, k, arr) => { if (k % 2 === 0) arr[k] *= 5; else arr[k] *= 5; });
    skinTorso(g);
    skinMesh(g, mat.velvet);
  }

  // ---------- belt ----------
  {
    const rows = 8;
    const beltY0 = 0.99;
    const beltY1 = 1.095;
    const belt = gridMesh(
      (u, v) => {
        const y = beltY0 + (beltY1 - beltY0) * v;
        const phi = u * TWO_PI;
        const edge = Math.sin(v * Math.PI);
        const h = 0.006 + 0.008 * Math.pow(edge, 0.22);
        const s = Math.sin(phi);
        const c = Math.cos(phi);
        const yc = 1.04;
        return new Vector3((coatA(yc) + h) * s, y, ((c >= 0 ? coatF(yc) : coatB(yc)) + h) * c);
      },
      120,
      rows,
    );
    belt.geometry.getAttribute("uv").array.forEach((_, k, arr) => { if (k % 2 === 0) arr[k] *= 8; else arr[k] *= 1; });
    skinTorso(belt.geometry);
    skinMesh(belt.geometry, mat.leather);
  }

  // ---------- sleeves ----------
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const pts = [
      new Vector3(s * 0.14, 1.37, 0),
      new Vector3(s * 0.222, 1.342, 0),
      new Vector3(s * 0.395, 1.115, 0.04),
      new Vector3(s * 0.46, 0.872, 0.09),
    ];
    const rad = table([[0, 0.086], [0.12, 0.09], [0.3, 0.082], [0.5, 0.07], [0.7, 0.064], [1, 0.057]]);
    const tube = tubeAlong({
      points: pts,
      radial: 44,
      along: 56,
      radius: (t) => [rad(t), rad(t) * 0.96],
      fold: (th, sPath, t) => {
        const elbow = Math.exp(-(((t - 0.53) / 0.09) ** 2));
        const inner = 0.5 + 0.5 * Math.sin(th - Math.PI / 2 + (s > 0 ? 0 : 0));
        const creases = 0.0055 * elbow * Math.sin(sPath * 150 + th * 2) * (0.4 + 0.6 * inner);
        const wrist = 0.0045 * smoothstep(0.78, 0.97, t) * Math.sin(sPath * 190 + th * 3);
        const upper = 0.003 * Math.sin(th * 4 + sPath * 18) * smoothstep(0.1, 0.35, t) * smoothstep(0.55, 0.4, t);
        return creases + wrist + upper;
      },
    });
    tube.geometry.getAttribute("uv").array.forEach((_, k, arr) => { arr[k] *= 4; });
    const sc = tube.geometry.getAttribute("sCoord");
    const elbowS = tube.length * 0.52;
    addSkin(tube.geometry, (i) => sc.getX(i), [index("chest"), index(`upperArm${side}`), index(`forearm${side}`)], [tube.length * 0.12, elbowS], 0.06);
    skinMesh(tube.geometry, mat.velvet);
  }

  // ---------- trousers ----------
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const pts = [
      new Vector3(s * 0.12, 1.0, 0),
      new Vector3(s * 0.125, 0.93, 0.0),
      new Vector3(s * 0.13, 0.52, 0.015),
      new Vector3(s * 0.135, 0.2, 0),
    ];
    // thigh, knee, a calf swell below it, then a narrower ankle that fits the boot
    const rad = table([[0, 0.13], [0.1, 0.136], [0.3, 0.124], [0.5, 0.106], [0.6, 0.108], [0.72, 0.104], [0.88, 0.094], [1, 0.09]]);
    const tube = tubeAlong({
      points: pts,
      radial: 40,
      along: 44,
      radius: (t) => [rad(t), rad(t) * 0.97],
      fold: (th, sPath, t) => {
        const knee = Math.exp(-(((t - 0.52) / 0.08) ** 2));
        const ankle = smoothstep(0.78, 0.95, t) * 0.6;
        return 0.005 * knee * Math.sin(sPath * 140 + th * 2) + 0.005 * ankle * Math.sin(sPath * 170 + th * 3);
      },
    });
    tube.geometry.getAttribute("uv").array.forEach((_, k, arr) => { arr[k] *= 4; });
    const sc = tube.geometry.getAttribute("sCoord");
    addSkin(tube.geometry, (i) => sc.getX(i), [index(`thigh${side}`), index(`shin${side}`)], [tube.length * 0.5], 0.07);
    skinMesh(tube.geometry, mat.velvet);
  }

  return { meshes, skinMesh, skinTorso };
}

/** A fur-trimmed ring (cuff, hem, collar): a soft tube with strands growing out of it. */
export function furRing(opts: {
  center: Vector3;
  axis: Vector3;
  radiusA: number;
  radiusB?: number;
  minor: number;
  /** For rings that follow the coat, get the centre-line from a function of phi instead. */
  path?: (phi: number) => Vector3;
  strands: number;
  strandLength: number;
  rng: Rng;
  density: number;
  seed: number;
  squash?: number;
  /** Keep strands off the underside and inner face of the ring (used for the hat brim, so no fringe over the eyes). */
  outwardOnly?: boolean;
}) {
  const { center, axis, minor } = opts;
  const up = axis.clone().normalize();
  const ref = Math.abs(up.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const e1 = new Vector3().crossVectors(up, ref).normalize();
  const e2 = new Vector3().crossVectors(up, e1).normalize();
  const N = 72;
  const pts: Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TWO_PI;
    if (opts.path) pts.push(opts.path(a));
    else {
      pts.push(
        center
          .clone()
          .addScaledVector(e1, Math.cos(a) * opts.radiusA)
          .addScaledVector(e2, Math.sin(a) * (opts.radiusB ?? opts.radiusA)),
      );
    }
  }
  const tube = tubeAlong({
    points: pts,
    closed: true,
    radial: 20,
    along: 96,
    radius: () => [minor, minor * (opts.squash ?? 1)],
    ref: up,
  });
  const color = {
    rootColor: new Color("#a7a298"),
    tipColor: new Color("#fffdf8"),
    jitter: 0.07,
  };
  const style: StrandStyle = {
    ...color,
    count: opts.strands,
    root: (r) => {
      for (let tries = 0; tries < 30; tries++) {
        const g = gridRoot(tube.geometry, tube.rows, tube.cols, [0, 0.999], [0, 0.999], r);
        if (!opts.outwardOnly || g.n.y > -0.25) return { p: g.p, n: g.n };
      }
      const g = gridRoot(tube.geometry, tube.rows, tube.cols, [0, 0.999], [0, 0.999], r);
      return { p: g.p, n: g.n };
    },
    dir: (r) => r.n.clone(),
    length: () => opts.strandLength,
    width: 0.003,
    lift: 0.55,
    gravity: new Vector3(0, -1, 0),
    gravityStrength: opts.outwardOnly ? 0.18 : 0.55,
    curl: 1.1,
    curlFreq: 1.4,
    segments: 4,
    phase: (r) => (r.p.x * 53 + r.p.y * 71 + r.p.z * 47) % (Math.PI * 2),
  };
  return { geometry: tube.geometry, style };
}

export { strandMaterial, buildStrands };
export { Quaternion };
