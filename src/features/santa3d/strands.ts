import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector3 } from "three";
import { ShaderChunk } from "three";
import { makeRng, type Rng } from "./util";

export interface Root {
  p: Vector3;
  n: Vector3;
}

/** How to grow one family of strands (a beard, a fur trim, eyebrows...). */
export interface StrandStyle {
  count: number;
  root: (rng: Rng) => Root;
  /** Initial growth direction, before lift, gravity and curl. Need not be normalised. */
  dir: (r: Root, rng: Rng) => Vector3;
  length: (r: Root, rng: Rng) => number;
  width: number;
  /** 0 = lie along the surface, 1 = stand straight up from it. */
  lift: number;
  gravity: Vector3;
  /** How strongly gravity bends the strand over its length (0..1+). */
  gravityStrength: number;
  curl: number;
  curlFreq: number;
  rootColor: Color;
  tipColor: Color;
  /** Brightness variation between strands. */
  jitter: number;
  segments?: number;
  /** Strands rooted close together can share a phase, so they curl together in locks. */
  phase?: (r: Root) => number;
  /** Fraction of the strand's width it keeps at its tip. */
  tipWidth?: number;
}

const _side = new Vector3();
const _tmp = new Vector3();

/** Builds one merged mesh of thin tapered ribbons. No transparency is used, so it is cheap and shadows work. */
export function buildStrands(styles: StrandStyle[], seed: number, density = 1): BufferGeometry {
  const rng = makeRng(seed);
  let strandCount = 0;
  for (const s of styles) strandCount += Math.max(1, Math.round(s.count * density));
  const maxSeg = Math.max(...styles.map((s) => s.segments ?? 4));
  const maxVerts = strandCount * (maxSeg + 1) * 2;
  const pos = new Float32Array(maxVerts * 3);
  const nor = new Float32Array(maxVerts * 3);
  const col = new Float32Array(maxVerts * 3);
  const root = new Float32Array(maxVerts * 3);
  const tAttr = new Float32Array(maxVerts);
  const idx = new Uint32Array(strandCount * maxSeg * 6);
  let v = 0;
  let ii = 0;

  for (const style of styles) {
    const S = style.segments ?? 4;
    const n = Math.max(1, Math.round(style.count * density));
    for (let k = 0; k < n; k++) {
      const r = style.root(rng);
      const L = style.length(r, rng) * (0.85 + 0.3 * rng.next());
      const dir = style.dir(r, rng).normalize();
      // lift the strand away from the skin, then let gravity and curl shape it
      dir.lerp(r.n, style.lift).normalize();
      _side.copy(dir).cross(r.n);
      if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0).cross(dir);
      _side.normalize();
      // twist the ribbon so strands face different ways
      const twist = rng.range(-0.7, 0.7);
      const base = _tmp.copy(dir).cross(_side).multiplyScalar(Math.sin(twist)).add(_side.clone().multiplyScalar(Math.cos(twist))).normalize();
      const phase = style.phase ? style.phase(r) : rng.next() * Math.PI * 2;
      const bright = 1 + style.jitter * rng.gauss();
      const cRoot = style.rootColor.clone().multiplyScalar(bright);
      const cTip = style.tipColor.clone().multiplyScalar(bright);
      const w0 = style.width * (0.7 + 0.6 * rng.next());
      const tipW = style.tipWidth ?? 0.12;

      const p = r.p.clone().addScaledVector(r.n, -0.0015);
      const d = dir.clone();
      const side = base.clone();
      const step = L / S;
      const first = v;
      for (let i = 0; i <= S; i++) {
        const t = i / S;
        const w = w0 * (1 - t * (1 - tipW)) * 0.5;
        for (const sgn of [-1, 1]) {
          const o = v * 3;
          pos[o] = p.x + side.x * w * sgn;
          pos[o + 1] = p.y + side.y * w * sgn;
          pos[o + 2] = p.z + side.z * w * sgn;
          // shade as part of the surface it grows from, with a little lean towards the strand's own direction
          _tmp.copy(r.n).lerp(d, 0.25).normalize();
          nor[o] = _tmp.x;
          nor[o + 1] = _tmp.y;
          nor[o + 2] = _tmp.z;
          const ct = Math.pow(t, 0.75);
          col[o] = cRoot.r + (cTip.r - cRoot.r) * ct;
          col[o + 1] = cRoot.g + (cTip.g - cRoot.g) * ct;
          col[o + 2] = cRoot.b + (cTip.b - cRoot.b) * ct;
          root[o] = r.p.x;
          root[o + 1] = r.p.y;
          root[o + 2] = r.p.z;
          tAttr[v] = t;
          v++;
        }
        if (i < S) {
          // advance: gravity bends the strand more towards its end
          d.addScaledVector(style.gravity, style.gravityStrength * (0.35 + t) / S);
          d.addScaledVector(side, style.curl * Math.cos(phase + t * style.curlFreq * Math.PI * 2) / S * 2.2);
          d.normalize();
          p.addScaledVector(d, step);
          // keep the ribbon face roughly perpendicular to the direction of travel
          side.addScaledVector(d, -side.dot(d)).normalize();
        }
      }
      for (let i = 0; i < S; i++) {
        const a = first + i * 2;
        idx[ii++] = a;
        idx[ii++] = a + 1;
        idx[ii++] = a + 2;
        idx[ii++] = a + 1;
        idx[ii++] = a + 3;
        idx[ii++] = a + 2;
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos.slice(0, v * 3), 3));
  g.setAttribute("normal", new BufferAttribute(nor.slice(0, v * 3), 3));
  g.setAttribute("color", new BufferAttribute(col.slice(0, v * 3), 3));
  g.setAttribute("root", new BufferAttribute(root.slice(0, v * 3), 3));
  g.setAttribute("along", new BufferAttribute(tAttr.slice(0, v), 1));
  g.setIndex(new BufferAttribute(idx.slice(0, ii), 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * Material for strands. Normals come from the surface the hair grows from, so a ribbon is lit the
 * same from both sides. Without this a double-sided ribbon would flip its lighting as it turns.
 */
export function strandMaterial(opts: { roughness?: number; sheen?: number } = {}): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    vertexColors: true,
    roughness: opts.roughness ?? 0.82,
    metalness: 0,
    side: 2, // DoubleSide
  });
  m.onBeforeCompile = (shader) => {
    const chunk = ShaderChunk.normal_fragment_begin.replace(
      "float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;",
      "float faceDirection = 1.0;",
    );
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", chunk);
  };
  m.customProgramCacheKey = () => "strand-material";
  return m;
}
