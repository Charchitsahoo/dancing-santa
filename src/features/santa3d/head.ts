import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { HEAD_RADII, paintEye, paintSkin } from "./textures";
import { gaussian3, smoothstep } from "./util";

/** Where the head's centre sits relative to the head bone (which pivots at the base of the skull). */
export const HEAD_ORIGIN = new Vector3(0, 0.1, 0.012);

type Feature = [cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, amp: number];

/** Gaussian bumps and dents that sculpt a face out of an ellipsoid. All in metres, head space. */
const FEATURES: Feature[] = (() => {
  const f: Feature[] = [];
  const mirror = (x: number, y: number, z: number, sx: number, sy: number, sz: number, amp: number) => {
    f.push([x, y, z, sx, sy, sz, amp], [-x, y, z, sx, sy, sz, amp]);
  };
  // forehead and brow
  f.push([0, 0.072, 0.09, 0.05, 0.03, 0.03, 0.005]);
  mirror(0.034, 0.038, 0.092, 0.03, 0.009, 0.02, 0.0022); // brow ridge
  f.push([0, 0.034, 0.098, 0.014, 0.012, 0.02, 0.0004]); // glabella
  mirror(0.075, 0.03, 0.04, 0.012, 0.03, 0.05, -0.004); // temples
  // eye sockets: a deep almond well the eyeball sits in, plus a softer hollow around it
  mirror(0.0345, 0.0122, 0.088, 0.0148, 0.0074, 0.014, -0.0225);
  mirror(0.0345, 0.0125, 0.088, 0.026, 0.017, 0.02, -0.0055);
  mirror(0.0345, -0.0095, 0.088, 0.021, 0.0065, 0.015, 0.006); // lower lids pushed up by the smile
  // nose
  f.push([0, 0.012, 0.096, 0.008, 0.026, 0.02, 0.0125]); // bridge
  f.push([0, -0.018, 0.104, 0.0125, 0.021, 0.024, 0.0205]); // body
  f.push([0, -0.034, 0.108, 0.0135, 0.0095, 0.02, 0.0165]); // tip, a little round and full
  mirror(0.0135, -0.031, 0.098, 0.0075, 0.0085, 0.012, 0.0075); // nostril wings
  mirror(0.0072, -0.0412, 0.104, 0.0042, 0.0034, 0.008, -0.0034); // nostrils
  f.push([0, -0.045, 0.1, 0.01, 0.004, 0.012, -0.002]); // under the nose
  // cheeks: full, high, jolly
  mirror(0.051, -0.017, 0.07, 0.029, 0.026, 0.032, 0.026); // high apple cheeks
  mirror(0.064, -0.002, 0.058, 0.018, 0.02, 0.03, 0.006);
  mirror(0.06, -0.062, 0.045, 0.03, 0.03, 0.04, 0.009); // jowls
  // laugh lines
  mirror(0.0305, -0.05, 0.088, 0.0055, 0.022, 0.014, -0.0034);
  // a warm open smile: the mouth line is a shallow bowl, the corners lifted and dimpled
  const arcY = (x: number) => -0.0685 + 0.0095 * (x / 0.046) ** 2;
  const arcZ = (x: number) => 0.093 - 0.009 * (x / 0.046) ** 2;
  for (const x of [-0.04, -0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03, 0.04]) {
    f.push([x, arcY(x) + 0.0068, arcZ(x), 0.0085, 0.0058, 0.014, 0.0052]); // upper lip
    f.push([x, arcY(x) - 0.0072, arcZ(x) - 0.004, 0.0095, 0.0062, 0.014, 0.0066]); // fuller lower lip
    f.push([x, arcY(x) - 0.0008, arcZ(x) - 0.003, 0.0095, 0.0042, 0.013, -0.005]); // the opening
  }
  mirror(0.0525, -0.0555, 0.078, 0.0045, 0.005, 0.01, -0.0042); // dimpled corners
  f.push([0, -0.0485, 0.099, 0.0042, 0.0075, 0.012, -0.0012]); // philtrum
  f.push([0, -0.0835, 0.086, 0.016, 0.005, 0.012, -0.0028]); // under the lower lip
  mirror(0.05, -0.0455, 0.072, 0.0105, 0.0095, 0.014, 0.0075); // cheeks bunched up by the smile
  // chin
  f.push([0, -0.099, 0.074, 0.021, 0.0165, 0.024, 0.0105]);
  return f;
})();

/** The head before any features: an egg, fuller at the cheeks, narrower at the chin. */
function baseShape(d: Vector3, out: Vector3): Vector3 {
  const r = HEAD_RADII;
  const y = d.y * r.y;
  const narrow = smoothstep(0.0, 0.11, -y);
  const cheeks = Math.exp(-(((y + 0.03) / 0.04) ** 2));
  const xs = 1 - 0.2 * narrow + 0.05 * cheeks;
  let zs = d.z < 0 ? 1.07 : 1;
  zs *= 1 - 0.08 * smoothstep(0.04, 0.11, -y) * (d.z > 0 ? 1 : 0);
  return out.set(d.x * r.x * xs, y, d.z * r.z * zs);
}

const _d = new Vector3();
const _p = new Vector3();

/** Position and outward direction of the sculpted head for a given direction from its centre. */
export function headPoint(dir: Vector3): { p: Vector3; n: Vector3 } {
  const d = _d.copy(dir).normalize();
  const p = baseShape(d, new Vector3());
  const r = HEAD_RADII;
  const n = new Vector3(p.x / (r.x * r.x), p.y / (r.y * r.y), p.z / (r.z * r.z)).normalize();
  let disp = 0;
  for (const [cx, cy, cz, sx, sy, sz, amp] of FEATURES) disp += amp * gaussian3(p, [cx, cy, cz], [sx, sy, sz]);
  return { p: p.addScaledVector(n, disp), n };
}

/** A point on the front of the sculpted head at (x, y). Handy for placing brows and moustache roots. */
export function headFront(x: number, y: number): { p: Vector3; n: Vector3 } {
  const r = HEAD_RADII;
  const nx = x / r.x;
  const ny = y / r.y;
  const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
  _p.set(nx, ny, nz);
  return headPoint(_p);
}

export function buildHeadGeometry(cols = 240, rows = 170): BufferGeometry {
  const n = (cols + 1) * (rows + 1);
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const idx: number[] = [];
  const d = new Vector3();
  let v = 0;
  for (let j = 0; j <= rows; j++) {
    const b = (j / rows) * Math.PI;
    const e = b - Math.PI / 2;
    const theta = Math.PI / 2 + e * (0.55 + 0.45 * (Math.abs(e) / (Math.PI / 2))); // more rows around the eyes
    for (let i = 0; i <= cols; i++) {
      const s = (i / cols) * 2 * Math.PI - Math.PI;
      const az = s * (0.5 + 0.5 * (Math.abs(s) / Math.PI)); // more columns on the face
      d.set(Math.sin(theta) * Math.sin(az), Math.cos(theta), Math.sin(theta) * Math.cos(az));
      const { p } = headPoint(d);
      pos[v * 3] = p.x;
      pos[v * 3 + 1] = p.y;
      pos[v * 3 + 2] = p.z;
      uv[v * 2] = (az + Math.PI) / (Math.PI * 2);
      uv[v * 2 + 1] = 1 - theta / Math.PI;
      v++;
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface HeadParts {
  group: Group;
  skin: MeshPhysicalMaterial;
  skinColor: Color;
  eyes: { L: Group; R: Group };
  upperLids: { L: Mesh; R: Mesh };
  lowerLids: { L: Mesh; R: Mesh };
  headMesh: Mesh;
}

export interface HeadOptions {
  /** Mesh density of the face: [columns, rows]. */
  meshDetail?: [number, number];
  /** Width of the skin texture. 4096 for close-ups, 2048 for the app. */
  textureSize?: number;
  irisColor?: string;
}

export function buildHead(opts: HeadOptions = {}): HeadParts {
  const group = new Group();
  const skinTex = paintSkin(opts.textureSize ?? 2048);
  const skin = new MeshPhysicalMaterial({
    map: skinTex.map,
    normalMap: skinTex.normalMap,
    roughness: 0.5,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new Color("#ffb7a3"),
    sheenRoughness: 0.55,
    clearcoat: 0.06,
    clearcoatRoughness: 0.45,
    emissive: new Color("#5a160d"),
    emissiveIntensity: 0.34,
  });
  skin.normalScale.set(1.0, 1.0);

  const headMesh = new Mesh(buildHeadGeometry(...(opts.meshDetail ?? [240, 170])), skin);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  group.add(headMesh);

  // flat colour for parts that aren't painted (ears, lids, neck), matched to the face
  const plain = new MeshPhysicalMaterial({
    color: new Color("#d99d86"),
    roughness: 0.55,
    sheen: 0.3,
    sheenColor: new Color("#ffb7a3"),
    emissive: new Color("#4a120b"),
    emissiveIntensity: 0.28,
  });

  // neck
  const neck = new Mesh(new SphereGeometry(1, 32, 24), plain);
  neck.scale.set(0.05, 0.075, 0.052);
  neck.position.set(0, -0.135, -0.012);
  neck.castShadow = neck.receiveShadow = true;
  group.add(neck);

  // ears
  for (const s of [-1, 1]) {
    const ear = new Group();
    const outer = new Mesh(new SphereGeometry(1, 40, 28), plain);
    outer.scale.set(0.0058, 0.0315, 0.0205);
    ear.add(outer);
    const rim = new Mesh(new SphereGeometry(1, 32, 20), plain);
    rim.scale.set(0.0072, 0.0285, 0.0165);
    rim.position.set(s * 0.0014, 0.002, -0.0014);
    ear.add(rim);
    const hollow = new Mesh(
      new SphereGeometry(1, 28, 20),
      new MeshStandardMaterial({ color: "#b46f5f", roughness: 0.7 }),
    );
    hollow.scale.set(0.0035, 0.015, 0.0105);
    hollow.position.set(s * 0.0042, 0.0015, 0.001);
    ear.add(hollow);
    const lobe = new Mesh(new SphereGeometry(1, 24, 16), plain);
    lobe.scale.set(0.0052, 0.0085, 0.0075);
    lobe.position.set(0, -0.0265, 0.002);
    ear.add(lobe);
    ear.position.set(s * 0.0845, -0.006, -0.004);
    ear.rotation.set(0, s * 0.42, s * -0.1);
    ear.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
    });
    group.add(ear);
  }

  // eyes
  const eyeTex = paintEye(opts.irisColor);
  const eyeMat = new MeshPhysicalMaterial({
    map: eyeTex,
    roughness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    metalness: 0,
  });
  const eyes = { L: new Group(), R: new Group() };
  const upperLids = {} as { L: Mesh; R: Mesh };
  const lowerLids = {} as { L: Mesh; R: Mesh };
  for (const [side, s] of [["L", 1], ["R", -1]] as const) {
    const g = eyes[side];
    g.position.set(s * 0.0345, 0.0118, 0.0715);
    const ball = new Mesh(new SphereGeometry(0.0138, 48, 32), eyeMat);
    ball.rotation.y = 0; // pupil faces forward
    g.add(ball);
    // glossy cornea layer over the iris, for the catch-light
    const cornea = new Mesh(
      new SphereGeometry(0.0142, 48, 32),
      new MeshPhysicalMaterial({
        transparent: true,
        opacity: 0.12,
        roughness: 0,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0,
        depthWrite: false,
      }),
    );
    g.add(cornea);
    const upper = new Mesh(new SphereGeometry(0.015, 40, 20, 0, Math.PI * 2, 0, (Math.PI / 180) * 68), plain);
    upper.rotation.z = s * 0.1;
    const lower = new Mesh(
      new SphereGeometry(0.015, 40, 20, 0, Math.PI * 2, (Math.PI / 180) * 108, (Math.PI / 180) * 72),
      plain,
    );
    lower.rotation.z = s * 0.1;
    upper.castShadow = lower.castShadow = true;
    g.add(upper, lower);
    upperLids[side] = upper;
    lowerLids[side] = lower;
    group.add(g);
  }

  return { group, skin, skinColor: plain.color, eyes, upperLids, lowerLids, headMesh };
}
