import { Color, Euler, Group, Mesh, Object3D, Quaternion, Vector3 } from "three";
import { addSkin, gridMesh, gridRoot } from "./geo";
import { buildBody, buildRig, coatPoint, COAT, furRing, type BoneName, type Rig } from "./body";
import { buildBoot, buildBuckle, buildGlove, buildHat } from "./costume";
import { buildHair } from "./hair";
import { buildHead, HEAD_ORIGIN, type HeadParts } from "./head";
import { createMaterials, type SantaMaterials } from "./materials";
import { buildStrands, strandMaterial, type StrandStyle } from "./strands";
import { makeRng } from "./util";

export type Quality = "high" | "medium" | "low";

const QUALITY = {
  high: { density: 1, skinTexture: 4096, mesh: [240, 170] },
  medium: { density: 0.55, skinTexture: 2048, mesh: [160, 112] },
  low: { density: 0.3, skinTexture: 1024, mesh: [112, 80] },
} as const;

export interface SantaOptions {
  quality?: Quality;
  seed?: number;
}

export type PoseInput = Partial<Record<BoneName, [number, number, number]>> & { position?: [number, number, number] };

export interface Santa3D {
  root: Group;
  rig: Rig;
  head: HeadParts;
  /** Group that sits on the head bone, in head space. Face replacement and hat go here. */
  headSpace: Group;
  setPose(p: PoseInput): void;
  /** Triangle count, for performance budgets. */
  triangles: number;
  dispose(): void;
}

const WHITE = { rootColor: new Color("#a7a298"), tipColor: new Color("#fffdf8"), jitter: 0.07 };

export function createSanta3D(opts: SantaOptions = {}): Santa3D {
  const q = QUALITY[opts.quality ?? "high"];
  const rng = makeRng(opts.seed ?? 2024);
  const mats: SantaMaterials = createMaterials();
  const rig = buildRig();
  const { bones } = rig;
  const body = buildBody(rig, mats, rng, q.density);

  // ---- fur on the coat: front strip, hem and collar, all skinned with the torso ----
  const stripA = 0.045;
  const strip = gridMesh(
    (u, v) => {
      const y = 0.795 + (1.492 - 0.795) * v;
      const x = (u * 2 - 1) * stripA;
      const a = COAT(y, 0);
      const p = coatPoint(0, y);
      p.x = x;
      // the belt runs over the fur, so the strip is thin where they cross
      const thin = 1 - 0.8 * Math.exp(-(((y - 1.04) / 0.07) ** 4));
      p.z = p.z * Math.sqrt(Math.max(0.05, 1 - (x / a) ** 2)) + (0.016 + 0.012 * Math.cos((u - 0.5) * Math.PI)) * thin;
      return p;
    },
    10,
    90,
  );
  body.skinTorso(strip.geometry);
  body.skinMesh(strip.geometry, mats.furBase);

  const hem = furRing({
    center: new Vector3(0, 0.8, 0),
    axis: new Vector3(0, 1, 0),
    radiusA: 0.3,
    minor: 0.036,
    path: (phi) => coatPoint(phi, 0.805).add(new Vector3(Math.sin(phi) * 0.006, -0.004, Math.cos(phi) * 0.006)),
    strands: 9500,
    strandLength: 0.04,
    rng,
    density: q.density,
    seed: 1,
    squash: 0.85,
  });
  body.skinTorso(hem.geometry);
  body.skinMesh(hem.geometry, mats.furBase);

  const collar = furRing({
    center: new Vector3(0, 1.505, 0),
    axis: new Vector3(0, 1, 0),
    radiusA: 0.094,
    minor: 0.028,
    path: (phi) => new Vector3(Math.sin(phi) * 0.098, 1.503, Math.cos(phi) * 0.094),
    strands: 2600,
    strandLength: 0.032,
    rng,
    density: q.density,
    seed: 2,
  });
  body.skinTorso(collar.geometry);
  body.skinMesh(collar.geometry, mats.furBase);

  const stripStyle: StrandStyle = {
    ...WHITE,
    rootColor: new Color("#9f9a90"),
    count: 7500,
    root: (r) => {
      let g = gridRoot(strip.geometry, strip.rows, strip.cols, [0, 1], [0.0, 1.0], r);
      for (let k = 0; k < 20 && Math.abs(g.p.y - 1.04) < 0.062; k++) g = gridRoot(strip.geometry, strip.rows, strip.cols, [0, 1], [0.0, 1.0], r);
      return { p: g.p, n: g.n };
    },
    dir: (r) => new Vector3(r.n.x * 0.7, -0.5, r.n.z * 0.4).add(r.n.clone().multiplyScalar(0.3)),
    length: () => 0.046,
    width: 0.0032,
    lift: 0.72,
    gravity: new Vector3(0, -1, 0.1),
    gravityStrength: 0.4,
    curl: 1.0,
    curlFreq: 1.5,
    segments: 4,
    phase: (r) => (r.p.x * 61 + r.p.y * 83) % (Math.PI * 2),
  };
  const torsoStrands = buildStrands([stripStyle, hem.style, collar.style], 77, q.density);
  body.skinTorso(torsoStrands);
  const torsoFur = body.skinMesh(torsoStrands, strandMaterial({ roughness: 0.85 }));
  torsoFur.castShadow = true;

  // ---- sleeve cuffs, gloves ----
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const end = new Vector3(s * 0.46, 0.872, 0.09);
    const axis = end.clone().sub(new Vector3(s * 0.395, 1.115, 0.04)).normalize();
    const cuff = furRing({
      center: end,
      axis,
      radiusA: 0.062,
      minor: 0.027,
      strands: 2200,
      strandLength: 0.03,
      rng,
      density: q.density,
      seed: 20 + s,
    });
    const g = new Group();
    const base = new Mesh(cuff.geometry, mats.furBase);
    base.castShadow = base.receiveShadow = true;
    g.add(base);
    const fur = new Mesh(buildStrands([cuff.style], 200 + s, q.density), strandMaterial());
    fur.castShadow = true;
    fur.frustumCulled = false;
    g.add(fur);
    rig.root.add(g);
    bones[`forearm${side}`].attach(g);

    const glove = buildGlove(mats, s);
    glove.scale.setScalar(1.5);
    glove.position.copy(end).addScaledVector(axis, -0.012);
    glove.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), axis));
    rig.root.add(glove);
    bones[`hand${side}`].attach(glove);
  }

  // ---- boots ----
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const boot = buildBoot(mats, s, rng, q.density);
    boot.position.set(s * 0.135, 0.1, 0);
    rig.root.add(boot);
    bones[`foot${side}`].attach(boot);
  }

  // ---- buckle ----
  const buckle = buildBuckle(mats, COAT(1.04, 1) + 0.034, 1.04);
  rig.root.add(buckle);
  bones.spine.attach(buckle);

  // ---- head: skin, beard, hat ----
  const head = buildHead({ textureSize: q.skinTexture, meshDetail: [...q.mesh] as [number, number] });
  const hair = buildHair(rng, q.density);
  const hat = buildHat(mats, rng, q.density);
  const headSpace = new Group();
  headSpace.position.copy(HEAD_ORIGIN);
  headSpace.scale.setScalar(1.18); // a slightly larger head reads friendlier and keeps the beard in proportion
  hat.position.y += 0.014;
  hat.rotation.x = -0.09;
  headSpace.add(head.group, hair.group, hat);
  bones.head.add(headSpace);

  rig.root.updateMatrixWorld(true);
  rig.root.traverse((o) => {
    if (o instanceof Mesh) o.matrixAutoUpdate = o.matrixAutoUpdate;
  });

  let triangles = 0;
  rig.root.traverse((o: Object3D) => {
    if (o instanceof Mesh) {
      const g = o.geometry;
      triangles += (g.index ? g.index.count : g.getAttribute("position").count) / 3;
    }
  });

  const rest = new Map<BoneName, Quaternion>();
  const euler = new Euler();
  return {
    root: rig.root,
    rig,
    head,
    headSpace,
    triangles,
    setPose(p) {
      for (const name of Object.keys(bones) as BoneName[]) {
        if (!rest.has(name)) rest.set(name, bones[name].quaternion.clone());
        const r = p[name];
        if (r) bones[name].quaternion.copy(rest.get(name)!).multiply(new Quaternion().setFromEuler(euler.set(r[0], r[1], r[2])));
        else bones[name].quaternion.copy(rest.get(name)!);
      }
      if (p.position) bones.root.position.set(...p.position);
      else bones.root.position.set(0, 0, 0);
      rig.root.updateMatrixWorld(true);
    },
    dispose() {
      mats.dispose();
      rig.root.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
        }
      });
    },
  };
}

export { addSkin };
