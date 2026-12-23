import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Vector3,
} from "three";
import { box, rod } from "../../arsenal/parts";
import { limb } from "./men";
import { noise } from "./shots";
import { fuse } from "./superfort";

type P3 = [number, number, number];
type Knot = [x: number, y: number, z: number, r: number];
type Field = (x: number, y: number, z: number) => number;
type Shade = (p: Vector3, n: Vector3, out: Color) => void;

const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

const rope =
  (path: Knot[], k: number): Field =>
  (x, y, z) => {
    let d = 1;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]!;
      const b = path[i + 1]!;
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const px = x - a[0];
      const py = y - a[1];
      const pz = z - a[2];
      const u = Math.min(
        1,
        Math.max(
          0,
          (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)
        )
      );
      const s =
        Math.hypot(px - ux * u, py - uy * u, pz - uz * u) -
        a[3] -
        (b[3] - a[3]) * u;
      d = i ? melt(d, s, k) : s;
    }
    return d;
  };

function skinned(
  field: Field,
  low: P3,
  high: P3,
  cell: number,
  shade: Shade
): BufferGeometry {
  const nx = Math.ceil((high[0] - low[0]) / cell) + 1;
  const ny = Math.ceil((high[1] - low[1]) / cell) + 1;
  const nz = Math.ceil((high[2] - low[2]) / cell) + 1;
  const grid = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        grid[at(i, j, k)] = field(
          low[0] + i * cell,
          low[1] + j * cell,
          low[2] + k * cell
        );
  const seat = new Int32Array(nx * ny * nz).fill(-1);
  const position: number[] = [];
  const index: number[] = [];
  const steps = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ] as const;
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let hits = 0;
        for (let c = 0; c < 8; c++) {
          const ci = c & 1;
          const cj = (c >> 1) & 1;
          const ck = c >> 2;
          const a = grid[at(i + ci, j + cj, k + ck)]!;
          for (const [di, dj, dk] of steps) {
            if (ci + di > 1 || cj + dj > 1 || ck + dk > 1) continue;
            const b = grid[at(i + ci + di, j + cj + dj, k + ck + dk)]!;
            if (a < 0 === b < 0) continue;
            const u = a / (a - b);
            sx += ci + di * u;
            sy += cj + dj * u;
            sz += ck + dk * u;
            hits++;
          }
        }
        if (!hits) continue;
        seat[at(i, j, k)] = position.length / 3;
        position.push(
          low[0] + (i + sx / hits) * cell,
          low[1] + (j + sy / hits) * cell,
          low[2] + (k + sz / hits) * cell
        );
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = grid[at(i, j, k)]!;
        for (let axis = 0; axis < 3; axis++) {
          const [di, dj, dk] = steps[axis]!;
          const b = grid[at(i + di, j + dj, k + dk)]!;
          if (a < 0 === b < 0) continue;
          const [pi, pj, pk] = steps[(axis + 1) % 3]!;
          const [qi, qj, qk] = steps[(axis + 2) % 3]!;
          const v0 = seat[at(i, j, k)]!;
          const v1 = seat[at(i - pi, j - pj, k - pk)]!;
          const v2 = seat[at(i - pi - qi, j - pj - qj, k - pk - qk)]!;
          const v3 = seat[at(i - qi, j - qj, k - qk)]!;
          if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) continue;
          if (a < 0) index.push(v0, v1, v2, v0, v2, v3);
          else index.push(v0, v2, v1, v0, v3, v2);
        }
      }
  const count = position.length / 3;
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const p = new Vector3();
  const n = new Vector3();
  const tint = new Color();
  const e = cell * 0.5;
  for (let i = 0; i < count; i++) {
    p.fromArray(position, i * 3);
    n.set(
      field(p.x + e, p.y, p.z) - field(p.x - e, p.y, p.z),
      field(p.x, p.y + e, p.z) - field(p.x, p.y - e, p.z),
      field(p.x, p.y, p.z + e) - field(p.x, p.y, p.z - e)
    ).normalize();
    n.toArray(normals, i * 3);
    shade(p, n, tint);
    tint.toArray(colors, i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

interface Grip {
  wrist: Knot[];
  fingers: Knot[][];
  thumb: Knot[];
  heel: Knot[];
  backs: P3;
}

const FLESH = new Color(0xc08a68);
const BLOOD = new Color(0xa85c46);
const GRIME = new Color(0x5c4030);
const NAIL = new Color(0xd8ae94);

function hand(grip: Grip, cell = 0.0024): BufferGeometry {
  const { wrist, fingers, thumb, heel } = grip;
  const digits = [...fingers, thumb].map((path) => rope(path, 0.004));
  const palm = [
    rope(wrist, 0.014),
    rope(heel, 0.012),
    ...fingers.map((path) =>
      rope(
        [
          [...(wrist.at(-1)!.slice(0, 3) as P3), 0.0165],
          [path[0]![0], path[0]![1], path[0]![2], 0.0128],
        ],
        0.01
      )
    ),
  ];
  const field: Field = (x, y, z) => {
    let d = 1;
    for (const one of palm) d = melt(d, one(x, y, z), 0.013);
    let f = 1;
    for (const one of digits) f = melt(f, one(x, y, z), 0.0016);
    return melt(d, f, 0.009);
  };
  const low: P3 = [9, 9, 9];
  const high: P3 = [-9, -9, -9];
  for (const [x, y, z, r] of [wrist, thumb, heel, ...fingers].flat())
    for (const [axis, v] of [x, y, z].entries()) {
      low[axis] = Math.min(low[axis]!, v - r - 0.008);
      high[axis] = Math.max(high[axis]!, v + r + 0.008);
    }
  const back = new Vector3(...grip.backs).normalize();
  const joints = [...fingers, thumb].flatMap((path) =>
    path.slice(0, 3).map(([x, y, z], i) => ({
      at: new Vector3(x, y, z),
      r: i ? 0.0125 : 0.015,
    }))
  );
  const nails = [...fingers, thumb].map((path) => {
    const tip = new Vector3(...(path.at(-1)!.slice(0, 3) as P3));
    const root = new Vector3(...(path.at(-2)!.slice(0, 3) as P3));
    const base = new Vector3(...(path.at(-3)!.slice(0, 3) as P3));
    const run = tip.clone().sub(root).normalize();
    const bend = root.clone().sub(base).normalize();
    const face = bend.sub(run).negate();
    face.addScaledVector(run, -face.dot(run)).normalize().negate();
    return {
      at: tip
        .clone()
        .addScaledVector(run, 0.001)
        .addScaledVector(face, path.at(-1)![3]),
      face,
      run,
      side: new Vector3().crossVectors(run, face),
    };
  });
  const off = new Vector3();
  return skinned(field, low, high, cell, (p, n, out) => {
    out.copy(FLESH);
    let red = 0;
    for (const { at, r } of joints)
      red = Math.max(red, 1 - at.distanceTo(p) / (r * 1.45));
    out.lerp(BLOOD, Math.max(0, red) * 0.55 * (0.4 + 0.6 * n.dot(back)));
    const dust =
      0.5 +
      0.25 * Math.sin(p.x * 410 + 3 * Math.sin(p.z * 230)) +
      0.25 * Math.sin(p.y * 370 + p.z * 290);
    out.lerp(GRIME, 0.1 + 0.2 * dust * dust);
    for (const nail of nails) {
      off.copy(p).sub(nail.at);
      const u = off.dot(nail.run) / 0.0072;
      const v = off.dot(nail.side) / 0.0055;
      const m = u * u + v * v;
      if (n.dot(nail.face) > 0.45 && m < 1.7)
        out.lerp(m < 1 ? NAIL : GRIME, m < 1 ? 0.75 : 0.45);
    }
    out.multiplyScalar(0.86 + 0.14 * n.dot(back));
  });
}

export const TOP = 0.3;
const BAR = 0.362;

export function turning(): BufferGeometry {
  const finger = (x: number, long: number, lean: number): Knot[] => [
    [x, BAR + 0.034, -0.012, 0.0118],
    [x * 1.06 + lean, BAR + 0.024, 0.026 * long, 0.0102],
    [x * 1.04 + lean, BAR - 0.004, 0.031 * long, 0.0089],
    [x * 0.98 + lean, BAR - 0.02, 0.012 * long, 0.0076],
  ];
  return hand({
    wrist: [
      [-0.004, BAR + 0.098, -0.15, 0.0265],
      [0, BAR + 0.066, -0.098, 0.0255],
    ],
    heel: [
      [-0.018, BAR + 0.052, -0.085, 0.0175],
      [-0.024, BAR + 0.022, -0.036, 0.0135],
    ],
    fingers: [
      finger(0.0325, 0.97, 0.001),
      finger(0.0115, 1.06, 0),
      finger(-0.0095, 1.0, 0),
      finger(-0.029, 0.84, -0.001),
    ],
    thumb: [
      [0.021, BAR + 0.044, -0.078, 0.0165],
      [0.042, BAR + 0.018, -0.045, 0.0128],
      [0.036, BAR - 0.003, -0.021, 0.0112],
      [0.013, BAR - 0.012, -0.0165, 0.0088],
    ],
    backs: [0, 0.9, 0.35],
  });
}

const FLANK = 0.13;
export function bracing(): BufferGeometry {
  const finger = (y: number, long: number, r = 1): Knot[] => [
    [FLANK + 0.018, y, -0.028, 0.0118 * r],
    [FLANK + 0.019, y - 0.004, -0.028 + 0.042 * long, 0.0102 * r],
    [FLANK + 0.0125, y - 0.008, -0.028 + 0.067 * long, 0.009 * r],
    [FLANK + 0.008, y - 0.011, -0.028 + 0.088 * long, 0.0077 * r],
  ];
  return hand({
    wrist: [
      [FLANK + 0.062, 0.375, -0.172, 0.0265],
      [FLANK + 0.036, 0.322, -0.112, 0.025],
    ],
    heel: [
      [FLANK + 0.024, 0.29, -0.092, 0.0175],
      [FLANK + 0.017, 0.246, -0.046, 0.013],
    ],
    fingers: [
      finger(0.291, 0.96),
      finger(0.27, 1.05),
      finger(0.249, 0.99),
      finger(0.229, 0.82, 0.92),
    ],
    thumb: [
      [FLANK + 0.022, 0.328, -0.088, 0.016],
      [FLANK + 0.004, 0.326, -0.052, 0.0128],
      [FLANK - 0.019, 0.316, -0.026, 0.0113],
      [FLANK - 0.037, 0.309, -0.004, 0.0092],
    ],
    backs: [0.8, 0.6, 0],
  });
}

export const SLEEVE = 0.46;
export function sleeve(seed: number, hex: number): BufferGeometry {
  const cloth = new Color(hex);
  const worn = new Color(hex).multiplyScalar(0.55);
  const field: Field = (x, y, z) => {
    const a = Math.atan2(y, x);
    const fold =
      0.0042 *
        Math.sin(z * 74 + 1.5 * Math.sin(a + seed) + seed) *
        (0.5 + 0.5 * Math.cos(a * 1 - z * 9 + seed)) +
      0.002 * Math.sin(z * 131 + 2.2 * Math.cos(a * 2 + seed));
    const cuff = z < 0.062 ? 0.0036 : 0;
    const r = 0.041 + 0.06 * z + (z < 0.066 ? 0.15 : 1) * fold + cuff;
    const wall = Math.hypot(x, y * 1.06) - r;
    const hole = 0.036 - Math.hypot(x, y * 1.06);
    return Math.max(wall, -z, z - SLEEVE, z < 0.03 ? hole : -1);
  };
  return skinned(
    field,
    [-0.09, -0.09, -0.008],
    [0.09, 0.09, SLEEVE + 0.008],
    0.0046,
    (p, n, out) => {
      const a = Math.atan2(p.y, p.x);
      const weave = noise(Math.floor(p.z * 420) + Math.floor(a * 40) * 57);
      out.copy(cloth).multiplyScalar(0.9 + 0.2 * weave);
      if (Math.abs(p.z - 0.064) < 0.0035 || p.z < 0.003) out.lerp(worn, 0.8);
      if (n.z < -0.6) out.lerp(worn, 0.9);
    }
  );
}

export function winder(): BufferGeometry {
  return fuse(
    [
      [
        limb(
          [
            [-0.05, BAR, 0, 0.0072],
            [-0.047, BAR, 0, 0.0092],
            [-0.012, BAR, 0, 0.0084],
            [0.012, BAR, 0, 0.0084],
            [0.047, BAR, 0, 0.0092],
            [0.05, BAR, 0, 0.0072],
          ],
          14
        ),
        0x9c9a92,
      ],
    ],
    [
      rod(0.0075, BAR - TOP, 0x8a877e, { y: (BAR + TOP) / 2 }, 14),
      rod(0.0145, 0.012, 0xa58446, { y: TOP + 0.012 }, 18),
      box(0.03, 0.0035, 0.006, 0xb0903f, { x: 0.022, y: TOP + 0.0105 }),
    ]
  );
}

const eased = (path: Knot[], steps = 6): Knot[] => {
  const line = new CatmullRomCurve3(
    path.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    "centripetal"
  );
  return line
    .getPoints((path.length - 1) * steps)
    .map(({ x, y, z }): Knot => [x, y, z, path[0]![3]]);
};

export function blaster(): BufferGeometry {
  const wire = (s: number): Knot[] => [
    [s * 0.088, TOP + 0.022, 0.056, 0.0036],
    [s * 0.088, TOP + 0.03, 0.078, 0.0036],
    [s * 0.082, TOP + 0.018, 0.108, 0.0036],
    [s * 0.07, 0.22, 0.135, 0.0036],
    [s * 0.05 + 0.03, 0.09, 0.165, 0.0036],
    [s * 0.03 + 0.1, 0.012, 0.24, 0.0036],
    [s * 0.02 + 0.32, 0.006, 0.36, 0.0036],
    [s * 0.03 + 0.7, 0.006, 0.52, 0.0036],
    [s * 0.02 + 1.5, 0.006, 1.3, 0.0036],
  ];
  const post = (s: number) => [
    rod(
      0.0125,
      0.008,
      0x23211d,
      { x: s * 0.088, y: TOP + 0.007, z: 0.056 },
      16
    ),
    rod(0.0045, 0.03, 0xb8944a, { x: s * 0.088, y: TOP + 0.02, z: 0.056 }, 10),
    rod(0.0095, 0.009, 0xc39d50, { x: s * 0.088, y: TOP + 0.03, z: 0.056 }, 6),
  ];
  const screws = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) =>
      rod(
        0.0052,
        0.004,
        0x8d8a80,
        { x: x * 0.117, y: TOP + 0.004, z: z * 0.082 },
        10
      )
    )
  );
  return fuse(
    [
      [limb(eased(wire(1)), 8), 0x7a2219],
      [limb(eased(wire(-1)), 8), 0x1d1c1a],
    ],
    [
      box(0.26, 0.27, 0.19, 0x54584c, { y: 0.135 }),
      box(0.268, 0.024, 0.198, 0x3a3d35, { y: 0.012 }),
      box(0.264, 0.03, 0.194, 0x474b40, { y: TOP - 0.02 }),
      box(0.252, 0.006, 0.182, 0x2d2f2c, { y: TOP - 0.002 }),
      ...[-1, 1].flatMap((x) =>
        [-1, 1].map((z) =>
          box(0.024, 0.27, 0.024, 0x34352f, {
            x: x * 0.121,
            y: 0.142,
            z: z * 0.087,
          })
        )
      ),
      rod(0.031, 0.004, 0x4b4d48, { y: TOP + 0.003 }, 28),
      box(0.062, 0.002, 0.02, 0xa8894c, { y: TOP + 0.002, z: 0.062 }),
      box(0.05, 0.0024, 0.0025, 0x3a2e18, { y: TOP + 0.0022, z: 0.066 }),
      box(0.038, 0.0024, 0.0025, 0x3a2e18, { y: TOP + 0.0022, z: 0.059 }),
      ...post(1),
      ...post(-1),
      ...screws,
    ]
  );
}
