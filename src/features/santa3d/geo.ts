import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import { smoothstep } from "./util";

export interface TubeOptions {
  points: Vector3[];
  /** Semi-axes of the oval cross-section at t in [0,1]: a across, b front-to-back. */
  radius: (t: number) => [number, number];
  radial?: number;
  along?: number;
  /** Extra outward displacement, for folds. theta in radians, s is the path length in metres. */
  fold?: (theta: number, s: number, t: number) => number;
  /** Cap the open ends with a closed rounded end (for fingers, hat tip). */
  capEnd?: boolean;
  /** Direction the first cross-section's front-to-back axis should point. Default +z. */
  ref?: Vector3;
  /** Join the end of the path back to its start (rings). */
  closed?: boolean;
}

export interface TubeResult {
  geometry: BufferGeometry;
  length: number;
  curve: CatmullRomCurve3;
  rows: number;
  cols: number;
}

/** A smooth oval tube along a path. Returns geometry plus a per-vertex "sCoord" (distance along the path). */
export function tubeAlong(o: TubeOptions): TubeResult {
  const radial = o.radial ?? 48;
  const along = o.along ?? 60;
  const curve = new CatmullRomCurve3(o.points, o.closed ?? false, "centripetal");
  const length = curve.getLength();
  const rows = along + 1;
  const pos = new Float32Array(rows * (radial + 1) * 3);
  const uv = new Float32Array(rows * (radial + 1) * 2);
  const sco = new Float32Array(rows * (radial + 1));

  let N = (o.ref ?? new Vector3(0, 0, 1)).clone();
  let first = true;
  const T = new Vector3();
  const B = new Vector3();
  let v = 0;
  for (let i = 0; i < rows; i++) {
    const t = i / along;
    const p = curve.getPointAt(t);
    curve.getTangentAt(t, T).normalize();
    if (first) {
      N = N.addScaledVector(T, -N.dot(T));
      if (N.lengthSq() < 1e-6) N.set(1, 0, 0).addScaledVector(T, -T.x);
      first = false;
    } else {
      N.addScaledVector(T, -N.dot(T));
    }
    N.normalize();
    B.copy(T).cross(N).normalize();
    const [a, b] = o.radius(t);
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      const f = o.fold ? o.fold(th, t * length, t) : 0;
      const ca = Math.cos(th);
      const sb = Math.sin(th);
      // displace along the outward direction of the oval
      const ox = ca * (a + f);
      const oy = sb * (b + f);
      pos[v * 3] = p.x + B.x * ox + N.x * oy;
      pos[v * 3 + 1] = p.y + B.y * ox + N.y * oy;
      pos[v * 3 + 2] = p.z + B.z * ox + N.z * oy;
      uv[v * 2] = j / radial;
      uv[v * 2 + 1] = t;
      sco[v] = t * length;
      v++;
    }
  }
  const index: number[] = [];
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("sCoord", new BufferAttribute(sco, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return { geometry: g, length, curve, rows, cols: radial + 1 };
}

/**
 * Skin a mesh to a chain of bones. `scalar` is any value that increases along the chain (height for a
 * torso, path length for a limb). `joints[i]` is where bone i hands over to bone i+1; `blend` is the
 * half-width of the smooth hand-over, which is what makes elbows and knees bend without a crease.
 */
export function addSkin(
  g: BufferGeometry,
  scalar: (i: number) => number,
  boneIdx: number[],
  joints: number[],
  blend: number,
) {
  const count = g.getAttribute("position").count;
  const si = new Uint16Array(count * 4);
  const sw = new Float32Array(count * 4);
  const n = boneIdx.length;
  for (let i = 0; i < count; i++) {
    const s = scalar(i);
    const c = new Array<number>(n + 1).fill(0);
    c[0] = 1;
    for (let j = 1; j < n; j++) c[j] = smoothstep(joints[j - 1] - blend, joints[j - 1] + blend, s);
    let slot = 0;
    let total = 0;
    for (let k = 0; k < n && slot < 4; k++) {
      const w = c[k] - c[k + 1];
      if (w > 1e-4) {
        si[i * 4 + slot] = boneIdx[k];
        sw[i * 4 + slot] = w;
        total += w;
        slot++;
      }
    }
    for (let k = 0; k < 4; k++) sw[i * 4 + k] /= total || 1;
  }
  g.setAttribute("skinIndex", new BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new BufferAttribute(sw, 4));
}

/** Catmull-Rom interpolation of a table of (x, value) rows, clamped at the ends. */
export function table(rows: [number, ...number[]][]): (x: number, col?: number) => number {
  return (x, col = 0) => {
    if (x <= rows[0][0]) return rows[0][col + 1];
    const last = rows[rows.length - 1];
    if (x >= last[0]) return last[col + 1];
    let i = 0;
    while (rows[i + 1][0] < x) i++;
    const p0 = rows[Math.max(0, i - 1)][col + 1];
    const p1 = rows[i][col + 1];
    const p2 = rows[i + 1][col + 1];
    const p3 = rows[Math.min(rows.length - 1, i + 2)][col + 1];
    const t = (x - rows[i][0]) / (rows[i + 1][0] - rows[i][0]);
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
}

/** Random point and outward direction on a grid-shaped mesh (a tube), restricted to a range of rows and columns. */
export function gridRoot(
  g: BufferGeometry,
  rows: number,
  cols: number,
  rowRange: [number, number],
  colRange: [number, number],
  rng: { next: () => number },
): { p: Vector3; n: Vector3; t: number; theta: number } {
  const t = rowRange[0] + (rowRange[1] - rowRange[0]) * rng.next();
  const th = colRange[0] + (colRange[1] - colRange[0]) * rng.next();
  const fi = t * (rows - 1);
  const fj = (th % 1) * (cols - 1);
  const i0 = Math.min(rows - 2, Math.floor(fi));
  const j0 = Math.min(cols - 2, Math.floor(fj));
  const a = fi - i0;
  const b = fj - j0;
  const pos = g.getAttribute("position");
  const nor = g.getAttribute("normal");
  const at = (i: number, j: number) => i * cols + j;
  const p = new Vector3();
  const n = new Vector3();
  const tmp = new Vector3();
  const corners: [number, number, number][] = [
    [i0, j0, (1 - a) * (1 - b)],
    [i0 + 1, j0, a * (1 - b)],
    [i0, j0 + 1, (1 - a) * b],
    [i0 + 1, j0 + 1, a * b],
  ];
  for (const [i, j, w] of corners) {
    p.addScaledVector(tmp.fromBufferAttribute(pos, at(i, j)), w);
    n.addScaledVector(tmp.fromBufferAttribute(nor, at(i, j)), w);
  }
  return { p, n: n.normalize(), t, theta: th };
}

/** A grid-shaped mesh from a function of (u, v) in [0,1]. Rows run along v, columns along u. */
export function gridMesh(
  fn: (u: number, v: number) => Vector3,
  nu: number,
  nv: number,
): { geometry: BufferGeometry; rows: number; cols: number } {
  const rows = nv + 1;
  const cols = nu + 1;
  const pos = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const p = fn(j / nu, i / nv);
      const k = i * cols + j;
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = p.z;
      uv[k * 2] = j / nu;
      uv[k * 2 + 1] = i / nv;
    }
  }
  const index: number[] = [];
  for (let i = 0; i < nv; i++) {
    for (let j = 0; j < nu; j++) {
      const a = i * cols + j;
      const b = a + cols;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return { geometry: g, rows, cols };
}
