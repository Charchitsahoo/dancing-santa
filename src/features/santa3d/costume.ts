import {
  CapsuleGeometry,
  Color,
  ExtrudeGeometry,
  Group,
  Mesh,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3,
} from "three";
import { furRing } from "./body";
import { gridRoot, tubeAlong } from "./geo";
import type { SantaMaterials } from "./materials";
import { buildStrands, strandMaterial, type StrandStyle } from "./strands";
import { smoothstep, type Rng } from "./util";

const WHITE = { rootColor: new Color("#a7a298"), tipColor: new Color("#fffdf8"), jitter: 0.07 };

function strandMesh(styles: StrandStyle[], seed: number, density: number, shadow = false) {
  const m = new Mesh(buildStrands(styles, seed, density), strandMaterial({ roughness: 0.85 }));
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

const addMesh = (g: Group, geo: import("three").BufferGeometry, mat: import("three").Material, shadow = true) => {
  const m = new Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  g.add(m);
  return m;
};

/** The red hat: a velvet cone that flops over to one side, a rolled fur brim, and a fluffy pom-pom. Head space. */
export function buildHat(mat: SantaMaterials, rng: Rng, density: number): Group {
  const g = new Group();
  const rx = 0.083;
  const rz = 0.096;
  const brimPath = (phi: number) => new Vector3(rx * Math.sin(phi), 0.078 - 0.02 * Math.cos(phi), -0.007 + rz * Math.cos(phi));

  const pts = [
    new Vector3(0, 0.09, -0.012),
    new Vector3(0, 0.15, -0.014),
    new Vector3(0, 0.21, -0.026),
    new Vector3(0, 0.256, -0.056),
    new Vector3(0.012, 0.276, -0.106),
    new Vector3(0.046, 0.264, -0.158),
    new Vector3(0.08, 0.218, -0.198),
    new Vector3(0.093, 0.168, -0.222),
  ];
  const ra = [0.0, 0.082, 0.25, 0.074, 0.45, 0.06, 0.6, 0.048, 0.8, 0.036, 1, 0.028];
  const rad = (t: number) => {
    for (let i = 0; i < ra.length - 2; i += 2) {
      if (t <= ra[i + 2]) {
        const k = (t - ra[i]) / (ra[i + 2] - ra[i]);
        return ra[i + 1] + (ra[i + 3] - ra[i + 1]) * k;
      }
    }
    return ra[ra.length - 1];
  };
  const body = tubeAlong({
    points: pts,
    radial: 56,
    along: 72,
    radius: (t) => [rad(t), rad(t) * 1.15],
    fold: (th, s, t) =>
      0.0055 * Math.sin(th * 4 + s * 22) * smoothstep(0.15, 0.6, t) +
      0.004 * Math.sin(th * 7 - s * 40) * smoothstep(0.4, 0.8, t) +
      0.006 * Math.exp(-(((t - 0.52) / 0.07) ** 2)) * Math.sin(th * 2 + 1),
  });
  body.geometry.getAttribute("uv").array.forEach((_, k, arr) => { arr[k] *= 4; });
  addMesh(g, body.geometry, mat.velvet);

  const brim = furRing({
    center: new Vector3(0, 0.078, -0.007),
    axis: new Vector3(0, 1, 0),
    radiusA: rx,
    minor: 0.023,
    path: brimPath,
    strands: 7000,
    strandLength: 0.03,
    rng,
    density,
    seed: 11,
    squash: 0.92,
    outwardOnly: true,
  });
  addMesh(g, brim.geometry, mat.furBase);
  g.add(strandMesh([brim.style], 101, density));

  // pom-pom
  const pomC = pts[pts.length - 1].clone().add(new Vector3(0.002, -0.03, -0.012));
  const pom = new Mesh(new SphereGeometry(0.038, 28, 20), mat.furBase);
  pom.position.copy(pomC);
  pom.castShadow = true;
  g.add(pom);
  g.add(
    strandMesh(
      [
        {
          ...WHITE,
          count: 2400,
          root: (r) => {
            const d = r.unitVector();
            return { p: pomC.clone().addScaledVector(d, 0.036), n: d };
          },
          dir: (r) => r.n.clone(),
          length: () => 0.026,
          width: 0.0034,
          lift: 0.8,
          gravity: new Vector3(0, -1, 0),
          gravityStrength: 0.35,
          curl: 1.2,
          curlFreq: 1.3,
          segments: 3,
        },
      ],
      102,
      density,
      true,
    ),
  );
  return g;
}

/** A black leather glove hanging relaxed. Built in hand space: the wrist is the origin and -y runs down the fingers. */
export function buildGlove(mat: SantaMaterials, side: 1 | -1): Group {
  const g = new Group();
  const palm = new Mesh(new SphereGeometry(1, 28, 20), mat.leather);
  palm.scale.set(0.039, 0.052, 0.026);
  palm.position.set(0, -0.058, 0);
  g.add(palm);
  const cuff = new Mesh(new SphereGeometry(1, 24, 16), mat.leather);
  cuff.scale.set(0.047, 0.038, 0.043);
  cuff.position.set(0, -0.005, 0);
  g.add(cuff);

  const finger = (x: number, len: number, curl: number, z = 0, tilt = 0) => {
    const f = new Group();
    f.position.set(x, -0.098, z);
    f.rotation.z = tilt;
    const seg = (l: number, r: number, bend: number, yOff: number) => {
      const sg = new Group();
      sg.position.y = yOff;
      sg.rotation.x = bend;
      const cap = new Mesh(new CapsuleGeometry(r, l, 6, 12), mat.leather);
      cap.position.y = -l / 2 - r * 0.5;
      sg.add(cap);
      return sg;
    };
    const s1 = seg(len * 0.55, 0.0136, curl * 0.6, 0);
    const s2 = seg(len * 0.45, 0.0126, curl * 1.15, -len * 0.6);
    s1.add(s2);
    f.add(s1);
    return f;
  };
  const xs = [-0.019, -0.0064, 0.0064, 0.019];
  const lens = [0.046, 0.054, 0.05, 0.04];
  xs.forEach((x, i) => g.add(finger(x, lens[i], 0.75 + i * 0.07, -0.002 + i * 0.0006, 0)));
  // thumb on the inner side, pointing forward and down
  const thumb = new Group();
  thumb.position.set(-side * 0.033, -0.06, 0.004);
  thumb.rotation.set(0.35, 0, side * 0.5);
  const t1 = new Mesh(new CapsuleGeometry(0.0105, 0.03, 6, 12), mat.leather);
  t1.position.y = -0.02;
  const t2 = new Mesh(new CapsuleGeometry(0.0095, 0.022, 6, 12), mat.leather);
  t2.position.set(0, -0.052, 0.008);
  t2.rotation.x = 0.35;
  thumb.add(t1, t2);
  g.add(thumb);
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

/** A tall black leather boot with a chunky sole and a fur top. Local space: ankle at the origin, y up, toes towards +z. */
export function buildBoot(mat: SantaMaterials, side: 1 | -1, rng: Rng, density: number): Group {
  const g = new Group();
  const shaft = tubeAlong({
    points: [new Vector3(0, 0.3, 0), new Vector3(0, 0.12, 0), new Vector3(0, -0.01, 0)],
    radial: 40,
    along: 36,
    radius: (t) => [0.102 - 0.006 * t, 0.1 - 0.01 * t],
    fold: (th, s, t) => 0.0042 * Math.sin(s * 150 + th * 2) * smoothstep(0.45, 0.85, t) * (0.5 + 0.5 * Math.cos(th)),
    ref: new Vector3(0, 0, 1),
  });
  shaft.geometry.getAttribute("uv").array.forEach((_, k, arr) => { arr[k] *= 2; });
  addMesh(g, shaft.geometry, mat.boot);

  const foot = new Group();
  foot.rotation.y = side * 0.08; // toes splay slightly
  const parts: [number, number, number, number, number, number][] = [
    [0.074, 0.052, 0.225, 0, -0.04, 0.085], // long, lower foot
    [0.066, 0.058, 0.07, 0, -0.04, -0.03], // heel
  ];
  for (const [sx, sy, sz, x, y, z] of parts) {
    const m = addMesh(foot, new SphereGeometry(1, 48, 32), mat.boot);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
  }
  // sole and heel
  const outline = (rxx: number, rzz: number) => {
    const sh = new Shape();
    sh.absellipse(0, 0.07, rxx, rzz, 0, Math.PI * 2, false, 0);
    return sh;
  };
  const sole = new ExtrudeGeometry(outline(0.08, 0.228), {
    depth: 0.014,
    bevelEnabled: true,
    bevelSize: 0.005,
    bevelThickness: 0.005,
    bevelSegments: 3,
    curveSegments: 40,
  });
  sole.rotateX(Math.PI / 2);
  const soleMesh = addMesh(foot, sole, mat.sole);
  soleMesh.position.set(0, -0.082, 0.0);
  const heel = new ExtrudeGeometry(outline(0.076, 0.07), {
    depth: 0.02,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
    curveSegments: 28,
  });
  heel.rotateX(Math.PI / 2);
  const heelMesh = addMesh(foot, heel, mat.sole);
  heelMesh.position.set(0, -0.107, -0.1);
  g.add(foot);

  const cuff = furRing({
    center: new Vector3(0, 0.272, 0),
    axis: new Vector3(0, 1, 0),
    radiusA: 0.108,
    minor: 0.031,
    strands: 2200,
    strandLength: 0.03,
    rng,
    density,
    seed: 5,
  });
  addMesh(g, cuff.geometry, mat.furBase);
  g.add(strandMesh([cuff.style], 300 + side, density));
  return g;
}

/** Gold belt buckle: a rectangular frame with a centre bar. Built in body space and attached to the spine. */
export function buildBuckle(mat: SantaMaterials, z: number, y: number): Group {
  const g = new Group();
  const rr = (w: number, h: number, r: number) => {
    const s = new Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  };
  const outer = rr(0.118, 0.098, 0.014);
  const hole = rr(0.082, 0.062, 0.008);
  outer.holes.push(hole);
  const frame = new ExtrudeGeometry(outer, {
    depth: 0.01,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 3,
  });
  addMesh(g, frame, mat.gold);
  const bar = new Mesh(new CapsuleGeometry(0.004, 0.07, 4, 10), mat.gold);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.0, 0.006);
  bar.castShadow = true;
  g.add(bar);
  g.position.set(0, y, z);
  return g;
}

export { gridRoot, Quaternion };
