import { Color, Group, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { gridRoot, tubeAlong } from "./geo";
import { headFront, headPoint } from "./head";
import { furNormal } from "./textures";
import { buildStrands, strandMaterial, type Root, type StrandStyle } from "./strands";
import { noise2, smoothstep, type Rng } from "./util";

const DOWN = new Vector3(0, -1, 0);

/** The direction "down" projected onto the surface, so hair flows along the skin before it falls. */
function downAlong(n: Vector3): Vector3 {
  return DOWN.clone().addScaledVector(n, -DOWN.dot(n)).normalize();
}

/** Picks a point on the sculpted head by rejection sampling, within a mask. */
function sampleHead(rng: Rng, accept: (p: Vector3, n: Vector3, jitter: number) => boolean): Root {
  for (let tries = 0; tries < 400; tries++) {
    const { p, n } = headPoint(rng.unitVector());
    if (accept(p, n, rng.next() - 0.5)) return { p, n };
  }
  return headPoint(new Vector3(0, -1, 0.3));
}

const WHITE_ROOT = new Color("#7d786f");
const WHITE_TIP = new Color("#f1ede4");

export interface HairResult {
  group: Group;
  strands: Mesh;
}

/** Beard, moustache, eyebrows and side hair. Everything is in head space (origin = centre of the head). */
export function buildHair(rng: Rng, density = 1): HairResult {
  const group = new Group();

  // ---- the mass of the beard: a soft body that hangs from the chin to the chest ----
  const massPath = [
    new Vector3(0, -0.097, 0.052),
    new Vector3(0, -0.155, 0.108),
    new Vector3(0, -0.235, 0.15),
    new Vector3(0, -0.29, 0.165),
    new Vector3(0, -0.335, 0.17),
    new Vector3(0, -0.365, 0.165),
  ];
  const widthA = (t: number) => [0.082, 0.104, 0.122, 0.116, 0.082, 0.028][Math.min(5, Math.floor(t * 5.001))] ?? 0.03;
  const mass = tubeAlong({
    points: massPath,
    radial: 40,
    along: 36,
    radius: (t) => {
      const a = 0.08 + 0.05 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.82) * (1 - 0.35 * t * t);
      const taper = 1 - smoothstep(0.82, 1.0, t) * 0.92;
      return [a * taper + 0.004, (0.03 + 0.03 * Math.sin(t * Math.PI * 0.8)) * taper + 0.003];
    },
  });
  void widthA;
  const baseMat = new MeshStandardMaterial({
    color: "#cfcac0",
    roughness: 1,
    normalMap: furNormal(),
  });
  baseMat.normalMap!.repeat.set(4, 6);
  const massMesh = new Mesh(mass.geometry, baseMat);
  massMesh.castShadow = massMesh.receiveShadow = true;
  group.add(massMesh);

  // moustache bodies
  const stacheTubes = [-1, 1].map((s) =>
    tubeAlong({
      points: [
        new Vector3(s * 0.003, -0.0455, 0.0995),
        new Vector3(s * 0.026, -0.0475, 0.099),
        new Vector3(s * 0.048, -0.0505, 0.0885),
        new Vector3(s * 0.064, -0.0565, 0.073),
      ],
      radial: 20,
      along: 14,
      radius: (t) => {
        const r = 0.0085 + 0.007 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.9) - 0.006 * t * t;
        return [r, r * 0.95];
      },
    }),
  );
  for (const t of stacheTubes) {
    const m = new Mesh(t.geometry, baseMat);
    m.castShadow = true;
    group.add(m);
  }

  const styles: StrandStyle[] = [];
  const common = {
    rootColor: WHITE_ROOT,
    tipColor: WHITE_TIP,
    jitter: 0.07,
    gravity: new Vector3(0, -1, 0.35),
  };

  // beard strands growing from the lower face
  styles.push({
    ...common,
    count: 8500,
    root: (r) =>
      sampleHead(r, (p, _n, jit) => {
        const ax = Math.abs(p.x);
        const cheekLine = -0.04 + 0.55 * Math.max(0, ax - 0.046) + 0.012 * (noise2(p.x * 90, p.y * 90, 2) - 0.5) + jit * 0.024;
        const mouth = (p.x / 0.058) ** 2 + ((p.y + 0.067) / 0.0135) ** 2 < 1;
        const stacheZone = p.y > -0.057 && ax < 0.046;
        return p.z > -0.035 && p.y < cheekLine && !mouth && !stacheZone;
      }),
    dir: (r) => downAlong(r.n),
    length: (r) => {
      const ax = Math.abs(r.p.x);
      return 0.035 + 0.15 * smoothstep(-0.03, -0.12, r.p.y) * (1 - 0.4 * smoothstep(0.05, 0.085, ax));
    },
    width: 0.0034,
    lift: 0.42,
    gravityStrength: 1.35,
    curl: 0.9,
    curlFreq: 2.2,
    segments: 4,
    phase: (r) => noise2(r.p.x * 45, r.p.y * 45, 3) * 12,
  });

  // strands from the hanging mass: this is the density that falls over the chest
  styles.push({
    ...common,
    count: 11000,
    root: (r) => {
      const g = gridRoot(mass.geometry, mass.rows, mass.cols, [0.07, 0.93], [0.02, 0.5], r);
      return { p: g.p, n: g.n };
    },
    dir: (r) => new Vector3(r.n.x * 0.35, -1, 0.25 + r.n.z * 0.2),
    length: (r) => 0.04 + 0.1 * noise2(r.p.x * 28, r.p.y * 28, 5),
    width: 0.0038,
    lift: 0.38,
    gravityStrength: 1.1,
    curl: 1.2,
    curlFreq: 1.6,
    segments: 4,
    phase: (r) => noise2(r.p.x * 38 + 5, r.p.y * 38, 8) * 12,
  });

  // the pointed tip of the beard
  styles.push({
    ...common,
    count: 1400,
    root: (r) => {
      const g = gridRoot(mass.geometry, mass.rows, mass.cols, [0.86, 0.99], [0.0, 1.0], r);
      return { p: g.p, n: g.n };
    },
    dir: () => new Vector3(0, -1, 0.1),
    length: () => 0.055,
    width: 0.0046,
    lift: 0.25,
    gravityStrength: 0.8,
    curl: 0.8,
    curlFreq: 1.5,
    segments: 4,
  });

  // moustache: thick, sweeping outward and down over the lip
  stacheTubes.forEach((t, k) => {
    const s = k === 0 ? -1 : 1;
    styles.push({
      ...common,
      count: 1100,
      root: (r) => {
        const g = gridRoot(t.geometry, t.rows, t.cols, [0.0, 0.95], [0.0, 1.0], r);
        return { p: g.p, n: g.n };
      },
      dir: (r) => new Vector3(s * 0.8, -0.1, 0.1 + r.n.z * 0.3),
      length: (r) => 0.015 + 0.013 * smoothstep(0, 0.07, Math.abs(r.p.x)),
      width: 0.003,
      lift: 0.4,
      gravity: new Vector3(s * 0.25, -0.7, 0.1),
      gravityStrength: 0.45,
      curl: 0.7,
      curlFreq: 1.8,
      segments: 4,
    });
  });

  // eyebrows: bushy, white, arching outward
  for (const s of [-1, 1]) {
    styles.push({
      ...common,
      count: 1100,
      root: (r) => {
        const u = r.next();
        const x = 0.011 + u * 0.054;
        const y = 0.0455 + 0.0115 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.95) - 0.003 * u + (r.next() - 0.5) * 0.009;
        const f = headFront(s * x, y);
        return { p: f.p, n: f.n };
      },
      dir: (r) => {
        const u = (Math.abs(r.p.x) - 0.011) / 0.054;
        const a = 0.62 - 0.9 * u;
        return new Vector3(s * Math.cos(a), Math.sin(a), 0.05);
      },
      length: () => 0.019,
      width: 0.0015,
      lift: 0.5,
      gravity: new Vector3(s * 0.2, -0.3, 0.1),
      gravityStrength: 0.5,
      curl: 0.5,
      curlFreq: 1.2,
      segments: 3,
    });
  }

  // white hair at the sides and back, tucked under the hat
  styles.push({
    ...common,
    count: 2200,
    root: (r) =>
      sampleHead(r, (p) => {
        const ax = Math.abs(p.x);
        const aboveBand = p.y < 0.055 - 0.02 * Math.max(0, p.z) / 0.1;
        return aboveBand && p.y > -0.085 && ((p.z < 0.02 && p.z > -0.1) || ax > 0.07) && !(p.z > 0.04 && ax < 0.07);
      }),
    dir: (r) => downAlong(r.n),
    length: (r) => 0.04 + 0.05 * smoothstep(0.03, -0.06, r.p.y),
    width: 0.0042,
    lift: 0.3,
    gravityStrength: 1,
    curl: 0.8,
    curlFreq: 1.4,
    segments: 4,
  });

  const geometry = buildStrands(styles, 4242, density);
  const strands = new Mesh(geometry, strandMaterial({ roughness: 0.78 }));
  strands.castShadow = true;
  strands.receiveShadow = true;
  group.add(strands);
  return { group, strands };
}
