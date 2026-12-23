import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, type Part, tube } from "../../arsenal/parts";
import { airfolk, type Limbs, standing } from "./aircrew";
import { helmet } from "./gis";
import { bone } from "./monuments";
import { fuse, type Smooth } from "./superfort";

const BODY = 0;
const LEG = 1;
const HEAD = 3;

const TUNIC = 0x535b67;
const TROUSER = 0x4a515d;
const DROP_ALWAYS = [
  0xcf9a22, 0x9c7019, 0xb9ae90, 0x8c8561, 0x67613f, 0x8d8e8a, 0x5d6655,
];

type Swap = readonly [from: number, to: number];

function refit(
  source: BufferGeometry,
  drop: readonly number[],
  swaps: readonly Swap[]
) {
  const key = (r: number, g: number, b: number) =>
    `${Math.round(r * 3000)},${Math.round(g * 3000)},${Math.round(b * 3000)}`;
  const tone = new Color();
  const code = (hex: number) => {
    tone.set(hex);
    return key(tone.r, tone.g, tone.b);
  };
  const gone = new Set(drop.map(code));
  const turn = new Map(
    swaps.map(([from, to]) => [code(from), new Color(to)] as const)
  );
  const colour = source.getAttribute("color") as BufferAttribute;
  const keep: number[] = [];
  for (let i = 0; i < colour.count; i += 3)
    if (!gone.has(key(colour.getX(i), colour.getY(i), colour.getZ(i))))
      keep.push(i, i + 1, i + 2);
  const out = new BufferGeometry();
  for (const name of Object.keys(source.attributes)) {
    const from = source.getAttribute(name) as BufferAttribute;
    const n = from.itemSize;
    const data = new Float32Array(keep.length * n);
    keep.forEach((i, j) => {
      for (let c = 0; c < n; c++) data[j * n + c] = from.array[i * n + c]!;
    });
    if (name === "color")
      for (let j = 0; j < keep.length; j++) {
        const to = turn.get(
          key(data[j * 3]!, data[j * 3 + 1]!, data[j * 3 + 2]!)
        );
        if (to) data.set([to.r, to.g, to.b], j * 3);
      }
    out.setAttribute(name, new BufferAttribute(data, n));
  }
  source.dispose();
  return out;
}

function tagged(kind: number, smooth: Smooth[], hard: Part[] = [], side = 0) {
  const geometry = fuse(smooth, hard);
  const count = geometry.getAttribute("position").count;
  const tags = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) tags.set([kind, side], i * 2);
  geometry.setAttribute("aLimb", new BufferAttribute(tags, 2));
  return geometry;
}

function knees(hex: number) {
  return [-1, 1].map((side) =>
    tagged(
      LEG,
      [
        [
          new SphereGeometry(0.0735, 14, 10).translate(
            side * 0.095,
            0.5,
            0.006
          ),
          hex,
        ],
      ],
      [],
      side
    )
  );
}

function join(...parts: BufferGeometry[]) {
  const merged = mergeGeometries(parts, false)!;
  for (const piece of parts) piece.dispose();
  return merged;
}

export function tanker(): BufferGeometry {
  const suit = 0x34383a;
  const body = refit(
    airfolk({ flying: true }),
    [...DROP_ALWAYS, 0xb8aa8a, 0x9aa6b4, 0x191817],
    [
      [TUNIC, suit],
      [TROUSER, 0x303437],
      [0x40332a, 0x1d1c1b],
      [0x2e221c, 0x141313],
      [0xcdc5b1, 0x4b4a3c],
      [0x4f3c2c, 0x2c211a],
      [0x434a55, 0x4a3524],
    ]
  );
  const ribs: Smooth[] = [];
  for (const x of [-0.066, -0.024, 0.024, 0.066]) {
    const s = Math.sqrt(1 - (x / 0.135) ** 2);
    ribs.push([
      bone(
        Array.from({ length: 7 }, (_, i): [number, number, number, number] => {
          const a = 0.98 + (i / 6) * 2.35;
          return [
            x,
            1.655 + Math.sin(a) * 0.125 * s,
            0.004 + Math.cos(a) * 0.128 * s,
            0.017,
          ];
        }),
        7,
        2
      ),
      0x232120,
    ]);
  }
  for (const side of [-1, 1])
    ribs.push([
      new SphereGeometry(0.045, 12, 9)
        .scale(0.55, 1.15, 1)
        .translate(side * 0.108, 1.625, 0.0),
      0x232120,
    ]);
  return join(
    body,
    tagged(HEAD, ribs),
    tagged(BODY, [
      [
        bone(
          [
            [-0.16, 1.42, 0.06, 0.012],
            [-0.06, 1.28, 0.15, 0.012],
            [0.08, 1.12, 0.155, 0.012],
            [0.16, 1.02, 0.1, 0.012],
          ],
          5,
          3
        ),
        0x4a3524,
      ],
    ]),
    ...knees(0x303437)
  );
}

function ppsh(slope: number, x: number, y: number, z: number): Smooth[] {
  const lay = (g: BufferGeometry, hex: number): Smooth => [
    g.rotateZ(slope).translate(x, y, z),
    hex,
  ];
  const along = (r: number, from: number, to: number, sides = 10) =>
    new CylinderGeometry(r, r, to - from, sides)
      .rotateZ(Math.PI / 2)
      .translate((from + to) / 2, 0, 0);
  return [
    lay(
      new BoxGeometry(0.27, 0.07, 0.036)
        .rotateZ(0.1)
        .translate(-0.27, -0.035, 0),
      0x5d3a20
    ),
    lay(
      new BoxGeometry(0.24, 0.04, 0.036).translate(-0.05, -0.014, 0),
      0x5d3a20
    ),
    lay(along(0.018, -0.16, 0.12), 0x26262a),
    lay(along(0.021, 0.12, 0.4), 0x2c2c2f),
    lay(along(0.009, 0.4, 0.43), 0x1a1a1c),
    lay(
      new CylinderGeometry(0.072, 0.072, 0.055, 18)
        .rotateZ(Math.PI / 2)
        .translate(0.06, -0.078, 0),
      0x232326
    ),
  ];
}

export function pot(): BufferGeometry {
  return fuse([
    [helmet(false, 18).scale(1.02, 1.02, 1).rotateX(0.05), 0x434a31],
  ]);
}

export function guardsman(fine = 1, covered = true): BufferGeometry {
  const body = refit(
    airfolk({ flying: false, fine }),
    [...DROP_ALWAYS, 0x9aa6b4, 0x454d5a],
    [
      [TUNIC, 0x736a47],
      [TROUSER, 0x5f583c],
      [0xcdc5b1, 0x6b6343],
      [0x434a55, 0x4d3826],
    ]
  );
  const cap = tagged(HEAD, [
    [
      helmet(false, fine > 0.8 ? 18 : 10)
        .scale(1.02, 1.02, 1)
        .rotateX(0.05)
        .translate(0, 1.672, 0.002),
      0x434a31,
    ],
  ]);
  const kit = tagged(
    BODY,
    [
      [
        bone(
          [
            [-0.19, 1.44, 0.02, 0.05],
            [-0.1, 1.33, 0.16, 0.052],
            [0.06, 1.14, 0.19, 0.052],
            [0.2, 1.0, 0.08, 0.05],
            [0.17, 1.0, -0.12, 0.05],
            [0.02, 1.2, -0.19, 0.052],
            [-0.12, 1.38, -0.14, 0.052],
            [-0.19, 1.44, 0.02, 0.05],
          ],
          9,
          3
        ),
        0x6d6349,
      ],
      [
        bone(
          [
            [0.13, 1.46, 0.02, 0.011],
            [0.04, 1.3, 0.15, 0.011],
            [-0.12, 1.12, 0.14, 0.011],
          ],
          5,
          2
        ),
        0x4d3826,
      ],
    ],
    [
      box(0.08, 0.1, 0.05, 0x4d3826, { x: 0.1, y: 0.985, z: 0.135 }),
      box(0.08, 0.1, 0.05, 0x4d3826, { x: -0.1, y: 0.985, z: 0.135 }),
    ]
  );
  const gun = tagged(BODY, ppsh(0.3, 0.0, 1.13, 0.262));
  const parts = [body, kit, ...knees(0x5f583c)];
  if (covered) parts.push(cap, gun);
  else {
    cap.dispose();
    gun.dispose();
    parts.push(
      tagged(HEAD, [
        [
          new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, 1.24)
            .scale(0.0775, 0.085, 0.1015)
            .rotateX(-0.12)
            .translate(0, 1.7, -0.001),
          0x35261b,
        ],
      ])
    );
  }
  return join(...parts);
}

export const SEAT = 0.00086;

export function riding(t: number, seed: number, hold = 1): Limbs {
  const jolt =
    Math.sin(t * 9.1 + seed * 3) * 0.02 + Math.sin(t * 5.3 + seed) * 0.03;
  return {
    ...standing(t, seed),
    hip: [1.42 + jolt, 1.3 - jolt],
    knee: [1.25, 1.5 + jolt],
    ankle: [0.1, 0.05],
    shoulder: [0.55 + jolt, 0.75 * hold - jolt],
    elbow: [1.35, 1.05],
    lean: 0.24 + jolt,
    twist: 0.18 * Math.sin(seed * 5),
    lift: 0,
    nod: -0.12 + jolt,
    look: 0.5 * Math.sin(seed * 4.1) + 0.2 * Math.sin(t * 0.9 + seed),
  };
}

export function watching(t: number, up: number, tuck = 0): Limbs {
  const base = standing(t, 1.7);
  const mix = (a: number, b: number) => a + (b - a) * up;
  const shoulder = mix(0.7, 1.24) * (1 - tuck) + 0.08 * tuck;
  const elbow = mix(1.1, 2.0) * (1 - tuck) + 2.3 * tuck;
  return {
    ...base,
    shoulder: [shoulder, shoulder],
    elbow: [elbow, elbow],
    lean: mix(0.05, 0.08),
    nod: mix(0.02, -0.02) + 0.02 * Math.sin(t * 0.7),
    look: mix(0.35, 0.22 * Math.sin(t * 0.55)),
  };
}

export function glasses(): BufferGeometry {
  return fuse(
    [],
    [
      tube(0.026, 0.03, 0.11, 0x1a1a18, { x: -0.035, z: 0.055 }, 12),
      tube(0.026, 0.03, 0.11, 0x1a1a18, { x: 0.035, z: 0.055 }, 12),
      tube(0.018, 0.018, 0.05, 0x2a2926, { x: -0.032, z: -0.02 }, 10),
      tube(0.018, 0.018, 0.05, 0x2a2926, { x: 0.032, z: -0.02 }, 10),
      tube(0.026, 0.026, 0.004, 0x3f5560, { x: -0.035, z: 0.112 }, 12),
      tube(0.026, 0.026, 0.004, 0x3f5560, { x: 0.035, z: 0.112 }, 12),
      box(0.05, 0.02, 0.05, 0x1a1a18, { z: 0.02 }),
    ]
  );
}

export function palm(limbs: Limbs, side: -1 | 1): [number, number, number] {
  const k = side < 0 ? 0 : 1;
  let x = side * 0.191;
  let y = 0.8;
  let z = 0.03;
  const flex = (oy: number, oz: number, a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const py = y - oy;
    const pz = z - oz;
    y = oy + py * c + pz * s;
    z = oz + pz * c - py * s;
  };
  const spin = (ox: number, a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const px = x - ox;
    x = ox + px * c + z * s;
    z = z * c - px * s;
  };
  const tilt = (ox: number, oy: number, a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const px = x - ox;
    const py = y - oy;
    x = ox + px * c - py * s;
    y = oy + py * c + px * s;
  };
  const ease = (a: number, b: number, v: number) => {
    const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const bend = limbs.elbow[k]!;
  const reach = limbs.shoulder[k]!;
  const bent = ease(0.5, 1.3, bend);
  const hinge = side * 0.191;
  flex(1.13, 0, bend);
  spin(hinge, -side * bent * (-0.08 + 0.58 * ease(-0.55, 0.45, reach)));
  tilt(hinge, 1.13, side * -0.17 * (1 - bent));
  tilt(side * 0.186, 1.39, side * (0.2 + 0.05 * bent));
  flex(1.39, 0, reach);
  spin(0, limbs.twist);
  flex(0.97, 0, -limbs.lean);
  return [x, y + limbs.lift, z];
}

export function held(limbs: Limbs): [x: number, y: number, z: number] {
  const a = palm(limbs, -1);
  const b = palm(limbs, 1);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}

export function crown(limbs: Limbs): [x: number, y: number, z: number] {
  let y = 1.672;
  let z = 0.002;
  const flex = (oy: number, oz: number, a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const py = y - oy;
    const pz = z - oz;
    y = oy + py * c + pz * s;
    z = oz + pz * c - py * s;
  };
  flex(1.51, -0.01, limbs.nod);
  const x = z * Math.sin(limbs.twist);
  z *= Math.cos(limbs.twist);
  flex(0.97, 0, -limbs.lean);
  return [x, y + limbs.lift, z];
}
