import { BufferAttribute, BufferGeometry, CylinderGeometry } from "three";
import { box, dome, type Part, part, rod, tube } from "../../arsenal/parts";
import { escort, hullForm, type Paint, type Station, strut } from "./fleet";
import { BEF, bystander, limb, tinHat } from "./men";
import { noise } from "./shots";
import { fuse } from "./superfort";

const PACK = 0x776d4c;
const TIMBER = 0x4a4035;
const PALE = 0x6b6255;

export const NAVY: Paint = {
  side: 0x5b676f,
  deck: 0x4b4f4e,
  upper: 0x66727a,
  boot: 0x191b1d,
  below: 0x57291f,
  dark: 0x1c2023,
};

type Spot = [x: number, y: number, z: number];

const PROFILE: readonly [z: number, deck: number, water: number][] = [
  [-0.5, 0.72, 0.4],
  [-0.36, 0.92, 0.76],
  [-0.1, 1, 0.96],
  [0.18, 0.95, 0.84],
  [0.36, 0.64, 0.42],
  [0.46, 0.28, 0.12],
  [0.5, 0.04, 0.01],
];

function gunwale(z: number) {
  const i = Math.max(
    1,
    PROFILE.findIndex(([at]) => at >= z)
  );
  const [a, wide] = PROFILE[i - 1]!;
  const [b, next] = PROFILE[i]!;
  return wide + ((next - wide) * (z - a)) / (b - a);
}

const aboard = (length: number, beam: number, spots: Spot[]) =>
  spots.filter(
    ([x, , z]) => Math.abs(x) < (gunwale(z / length) * beam) / 2 - 0.42
  );

function crowd(spots: Spot[], seed: number, fine = false): Part[] {
  return spots.flatMap(([x, y, z], i) =>
    bystander(
      x + (noise(seed + i * 5.1) - 0.5) * 0.24,
      y,
      z + (noise(seed + i * 7.7) - 0.5) * 0.24,
      seed + i * 3.3,
      BEF,
      fine
    )
  );
}

function wale(
  length: number,
  beam: number,
  y: (z: number) => number,
  hex: number,
  r: number
): [BufferGeometry, number][] {
  return [-1, 1].map((side) => [
    limb(
      PROFILE.map(([z, deck]) => [
        side * ((deck * beam) / 2 + 0.02),
        y(z),
        z * length,
        r,
      ]),
      6
    ),
    hex,
  ]);
}

export function destroyer(loaded: boolean): BufferGeometry {
  const ship = escort(95, NAVY, [
    [0.36, 0, 1],
    [0.27, 0, 1],
    [-0.29, Math.PI, 1],
    [-0.4, Math.PI, 1],
  ]);
  if (!loaded) return ship;
  const spots: Spot[] = [];
  for (let z = -45; z < 22; z += 0.85)
    for (const x of [-3.6, -2.9, -2.2, 2.2, 2.9, 3.6]) {
      if (noise(z * 3.1 + x) > 0.82) continue;
      const taper = Math.min(1, (z + 58) / 26);
      spots.push([x * taper * 0.94, 3.05, z]);
    }
  for (let z = 24; z < 41; z += 0.85)
    for (const x of [-2.4, -1.6, 1.6, 2.4]) {
      if (Math.abs(z - 25.6) < 2.4 || Math.abs(z - 34) < 2.4) continue;
      spots.push([x * (1 - (z - 24) / 30), 6, z]);
    }
  for (let i = 0; i < 26; i++)
    spots.push([(i % 5) * 0.62 - 1.24, 5.35, -18 + Math.floor(i / 5) * 1.1]);
  return merge([ship, fuse([], crowd(spots, 4))]);
}

function merge(list: BufferGeometry[]) {
  const names = ["position", "normal", "color"] as const;
  const out = new BufferGeometry();
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const name of names) {
    const total = flat.reduce((n, g) => n + g.getAttribute(name).count, 0);
    const data = new Float32Array(total * 3);
    let at = 0;
    for (const g of flat) {
      const source = g.getAttribute(name).array as Float32Array;
      data.set(source, at);
      at += source.length;
    }
    out.setAttribute(name, new BufferAttribute(data, 3));
  }
  for (const g of new Set([...list, ...flat])) g.dispose();
  return out;
}

function hull(
  length: number,
  beam: number,
  high: number,
  bow: number,
  paint: Paint,
  draft = 1
) {
  const half = beam / 2;
  const sheer = [
    high * 1.06,
    high,
    high * 0.96,
    high * 1.02,
    (high + bow) / 2,
    bow * 0.94,
    bow,
  ];
  const stations: Station[] = PROFILE.map(([z, deck, water], i) => ({
    z: z * length,
    deck: deck * half,
    water: water * half,
    high: sheer[i]!,
    keel: 0.6,
  }));
  return hullForm(stations, paint, { draft, boot: 0.12, wall: 0.24 });
}

const paint = (side: number, deck: number, below = 0x4d251c): Paint => ({
  side,
  deck,
  upper: side,
  boot: 0x1b1d1e,
  below,
  dark: 0x1d2022,
});

const rows = (
  z0: number,
  z1: number,
  step: number,
  xs: number[],
  y: number
): Spot[] => {
  const list: Spot[] = [];
  for (let z = z0; z <= z1; z += step) for (const x of xs) list.push([x, y, z]);
  return list;
};

export function cruiser(): BufferGeometry {
  const parts: Part[] = [
    box(2.5, 1.15, 4.6, 0xb9b2a2, { y: 1.95, z: 0.9 }),
    box(2.7, 0.1, 4.9, 0x6e4a2c, { y: 2.56, z: 0.9 }),
    box(2.3, 0.95, 1.7, 0x7a5232, { y: 3.05, z: -0.4 }),
    box(2.5, 0.09, 2, 0xc9c2b2, { y: 3.56, z: -0.4 }),
    box(2.32, 0.42, 1.2, 0x1c2a31, { y: 3.16, z: -0.4 }),
    rod(0.05, 4.6, 0x7a5a3a, { y: 4.4, z: 1.6 }, 6),
    strut([0, 6.5, 1.6], [0, 1.9, 6.4], 0.012, 0x2a2a28, 3),
    strut([0, 6.5, 1.6], [0, 1.5, -6.2], 0.012, 0x2a2a28, 3),
  ];
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++)
      parts.push(
        box(0.05, 0.34, 0.62, 0x1c2a31, {
          x: side * 1.26,
          y: 2.06,
          z: -0.8 + i * 1.15,
        })
      );
  return fuse(hull(14, 3.5, 1.35, 2.1, paint(0xc7c1b2, 0x8a6a45)), [
    ...parts,
    ...crowd(rows(-6, -2, 0.8, [-0.9, -0.2, 0.6], 0.72), 11, true),
    ...crowd(aboard(14, 3.5, rows(3.6, 5.2, 0.8, [-0.5, 0.4], 0.98)), 13, true),
  ]);
}

export function lifeboat(): BufferGeometry {
  const parts: Part[] = [
    box(1.5, 0.75, 2.2, 0x2b4a6b, { y: 1.55, z: 3 }),
    box(1.1, 0.9, 0.9, 0x2b4a6b, { y: 1.7, z: -1.6 }),
    rod(0.05, 4, 0x7a5a3a, { y: 3.2, z: 1.7 }, 6),
  ];
  return fuse(
    [
      ...hull(13, 3.5, 1.2, 2.2, paint(0x274868, 0xb3ab99, 0x6d2b20)),
      ...wale(
        13,
        3.5,
        (z) => 1.02 + Math.max(0, z - 0.1) * 1.9,
        0x8a3a2a,
        0.11
      ),
    ],
    [
      ...parts,
      ...crowd(
        aboard(13, 3.5, rows(-5.4, 1.6, 0.8, [-1.1, -0.4, 0.4, 1.1], 0.5)),
        21,
        true
      ),
    ]
  );
}

export function whaler(): BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 5; i++) {
    const z = -2.6 + i * 1.25;
    parts.push(
      box(2.1 * gunwale(z / 8.4), 0.06, 0.26, 0x7d6140, { y: 0.55, z })
    );
    for (const side of [-1, 1])
      parts.push(
        rod(
          0.03,
          3.7,
          0x8f7450,
          {
            x: side * 1.9,
            y: 0.62,
            z: z - 0.4,
            rz: side * 1.38,
            ry: side * 0.24,
          },
          5
        )
      );
  }
  const low = crowd(
    aboard(8.4, 2.2, rows(-2.9, 2.6, 0.62, [-0.42, 0.42], -0.2)),
    31,
    true
  );
  return fuse(hull(8.4, 2.2, 0.72, 1.2, paint(0x59646b, 0x6b5337), 0.4), [
    ...parts,
    ...low,
  ]);
}

export function trawler(): BufferGeometry {
  const parts: Part[] = [
    box(4.2, 2.6, 6.2, 0xa39780, { y: 4, z: -7 }),
    box(3.6, 1.9, 3, 0x6b4a2e, { y: 6.1, z: -5.4 }),
    box(3.7, 0.7, 2.6, 0x1b2529, { y: 6.4, z: -5.4 }),
    box(4.2, 0.14, 3.6, 0xb5ab94, { y: 7.1, z: -5.4 }),
    rod(0.75, 5.4, 0x2a2623, { y: 7.6, z: -8.6 }, 14),
    rod(0.78, 0.8, 0x8a4a32, { y: 9.4, z: -8.6 }, 14),
    rod(0.13, 12, 0x6b5337, { y: 8.4, z: 7 }, 8),
    rod(0.11, 9, 0x6b5337, { y: 7.6, z: -12.6 }, 8),
    strut([0, 13.8, 7], [0, 4.6, 15.6], 0.03, 0x232323, 3),
    strut([0, 13.8, 7], [0, 11.8, -12.6], 0.03, 0x232323, 3),
    strut([0, 6, 7.2], [0, 10.4, 0], 0.09, 0x6b5337, 6),
    box(2.4, 0.7, 3, 0x57452f, { y: 2.9, z: 3 }),
  ];
  return fuse(hull(31, 6.8, 2.5, 4.4, paint(0x2b2d2e, 0x6b5a43), 2.2), [
    ...parts,
    ...crowd(
      aboard(31, 6.8, rows(-2.6, 11, 0.85, [-2.2, -1.4, 1.4, 2.2], 2.2)),
      41,
      true
    ),
    ...crowd(rows(5, 11, 0.85, [-0.5, 0.5], 2.2), 43, true),
  ]);
}

function sail(points: [z: number, y: number][], belly: number): BufferGeometry {
  const n = 8;
  const [a, b, c, d] = points as [
    [number, number],
    [number, number],
    [number, number],
    [number, number],
  ];
  const at = (u: number, v: number) => {
    const z =
      (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v;
    const y =
      (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v;
    const x =
      belly * Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.86 + 0.2);
    return [x, y, z] as const;
  };
  const position: number[] = [];
  for (const flip of [false, true])
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const q = [
          at(i / n, j / n),
          at((i + 1) / n, j / n),
          at((i + 1) / n, (j + 1) / n),
          at(i / n, (j + 1) / n),
        ];
        const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        for (const k of order) {
          const [x, y, z] = q[k]!;
          position.push(x + (flip ? -0.03 : 0.03), y, z);
        }
      }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.computeVertexNormals();
  return geometry;
}

export function barge(): BufferGeometry {
  const RUST = 0x6b3626;
  const DUSK = 0x5e2f22;
  const parts: Part[] = [
    rod(0.17, 14, 0x7a5f3e, { y: 9, z: 4.4 }, 8),
    rod(0.11, 11, 0x7a5f3e, { y: 20, z: 4.4 }, 7),
    rod(0.1, 9, 0x7a5f3e, { y: 5.6, z: -10.4 }, 7),
    strut([0.2, 3.2, 4], [0.2, 18.6, -5.6], 0.12, 0x7a5f3e, 6),
    strut([0, 15.6, 4.4], [0, 3, 13.4], 0.03, 0x232323, 3),
    strut([0, 25, 4.4], [0, 3.1, 12.9], 0.025, 0x232323, 3),
    box(3.6, 0.8, 5.2, 0x5b4630, { y: 2.2, z: 0 }),
    box(3, 0.8, 2.6, 0x5b4630, { y: 2.2, z: 7.6 }),
    rod(0.5, 0.14, 0x3a2f22, { y: 2.6, z: -11.2, rx: Math.PI / 2 }, 12),
  ];
  return fuse(
    [
      ...hull(26, 6.2, 1.7, 2.9, paint(0x25282a, 0x7a6549), 1.2),
      [
        sail(
          [
            [4.1, 4],
            [-7, 4.2],
            [-5.7, 18.4],
            [4.1, 14.6],
          ],
          1.7
        ),
        RUST,
      ],
      [
        sail(
          [
            [4.1, 15],
            [-5.4, 18.8],
            [3.6, 25.2],
            [4.2, 25.4],
          ],
          1
        ),
        DUSK,
      ],
      [
        sail(
          [
            [12.8, 3.5],
            [4.9, 4.4],
            [4.7, 14],
            [4.9, 14.8],
          ],
          1.1
        ),
        DUSK,
      ],
      [
        sail(
          [
            [-10.5, 3.6],
            [-14.4, 4],
            [-13.8, 9.4],
            [-10.5, 8.2],
          ],
          0.5
        ),
        RUST,
      ],
    ],
    [
      ...parts,
      ...crowd(
        aboard(
          26,
          6.2,
          rows(-9, -3.4, 0.85, [-2, -1.2, -0.3, 0.6, 1.4, 2.1], 1.4)
        ),
        51,
        true
      ),
      ...crowd(
        aboard(26, 6.2, rows(9, 11, 0.85, [-0.8, 0, 0.8], 1.6)),
        53,
        true
      ),
    ]
  );
}

export function moleBay(): BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 24; i++)
    parts.push(
      box(3.1, 0.12, 0.42, i % 3 ? PALE : 0x5d5448, {
        y: 5.94 + noise(i) * 0.03,
        z: -5.75 + i * 0.5,
      })
    );
  for (const side of [-1, 1]) {
    parts.push(
      box(0.3, 0.34, 12, TIMBER, { x: side * 1.2, y: 5.7 }),
      box(0.12, 0.1, 12, PALE, { x: side * 1.5, y: 7.05 }),
      box(0.07, 0.07, 12, PALE, { x: side * 1.5, y: 6.55 }),
      box(0.28, 0.28, 12, TIMBER, { x: side * 2.1, y: 2.2 })
    );
    for (const z of [-5, -2, 1, 4])
      parts.push(box(0.12, 1.2, 0.12, TIMBER, { x: side * 1.5, y: 6.5, z }));
    for (const z of [-3, 3])
      parts.push(
        strut([side * 1.2, 5.8, z], [side * 2.7, -5, z], 0.2, TIMBER, 7),
        strut([side * 1.9, 0.6, z], [-side * 1.3, 5.2, z], 0.12, TIMBER, 5),
        strut(
          [side * 2.1, 2.2, z],
          [side * 1.3, 5.6, z + 5.8],
          0.12,
          TIMBER,
          5
        ),
        strut([side * 1.3, 5.6, z], [side * 2.1, 2.2, z + 5.8], 0.12, TIMBER, 5)
      );
  }
  for (const z of [-3, 3])
    parts.push(
      box(4.6, 0.28, 0.28, TIMBER, { y: 2.2, z }),
      box(3.4, 0.3, 0.3, TIMBER, { y: 5.5, z })
    );
  return fuse([], parts);
}

export function lamp(): BufferGeometry {
  return fuse(
    [],
    [
      rod(0.09, 4.4, 0x2f3335, { y: 8.2, x: 1.5 }, 7),
      box(0.36, 0.46, 0.36, 0xb7b4a4, { x: 1.5, y: 10.6 }),
      box(0.5, 0.1, 0.5, 0x2f3335, { x: 1.5, y: 10.88 }),
    ]
  );
}

export function gangway(): BufferGeometry {
  return fuse(
    [],
    [
      box(1, 0.1, 6.4, PALE, { y: 0 }),
      box(0.06, 0.06, 6.4, TIMBER, { x: 0.5, y: 0.9 }),
      box(0.06, 0.06, 6.4, TIMBER, { x: -0.5, y: 0.9 }),
      ...[-2.8, 0, 2.8].flatMap((z) =>
        [-0.5, 0.5].map((x) => box(0.05, 0.9, 0.05, TIMBER, { x, y: 0.45, z }))
      ),
    ]
  );
}

export function lantern(): BufferGeometry {
  return fuse(
    [],
    [
      part(new CylinderGeometry(3.4, 4.6, 52, 18), 0xc9c4b6, { y: 26 }),
      part(new CylinderGeometry(4.4, 3.6, 1.6, 18), 0x8d8a80, { y: 52.6 }),
      part(new CylinderGeometry(2.1, 2.1, 4.2, 14), 0x2a3338, { y: 55.4 }),
      dome(2.4, 0x3a4143, { y: 57.4 }, 14),
    ]
  );
}

export function oilTank(): BufferGeometry {
  return fuse(
    [],
    [
      part(new CylinderGeometry(17, 17, 13, 28), 0x4a4640, { y: 6.5 }),
      part(new CylinderGeometry(4, 17.2, 2.2, 28), 0x3a3733, { y: 14 }),
    ]
  );
}

export function litter(): BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const x = (noise(i * 3.1) - 0.5) * 6;
    const z = (noise(i * 5.7) - 0.5) * 6;
    if (i % 3 === 0)
      parts.push(
        rod(
          0.028,
          1.12,
          0x33291f,
          { x, y: 0.05, z, rx: Math.PI / 2, ry: i },
          5
        ),
        box(0.05, 0.12, 0.3, 0x4a3524, {
          x: x + Math.sin(i) * -0.42,
          y: 0.07,
          z: z + Math.cos(i) * -0.42,
          ry: i,
        })
      );
    else if (i % 3 === 1)
      parts.push(part(tinHat(14), BEF.helmet, { x, y: 0.03, z, rz: 0.2 }));
    else
      parts.push(
        box(0.36, 0.24, 0.42, PACK, { x, y: 0.12, z, ry: i * 1.7 }),
        box(0.3, 0.07, 0.36, 0x5e5539, { x, y: 0.26, z, ry: i * 1.7 })
      );
  }
  return fuse([], parts);
}

export function rifle(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.012, 0.34, 0.035, 0x565a5c, { y: 0.02, z: 0.03 }),
      tube(0.013, 0.013, 0.5, 0x232425, { y: 0.24 }),
      tube(0.03, 0.03, 0.07, 0x232425, { y: 0.24 }),
      box(0.05, 0.62, 0.062, 0x5a3f28, { y: 0.56 }),
      box(0.056, 0.05, 0.07, 0x232425, { y: 0.42 }),
      box(0.034, 0.2, 0.045, 0x232425, { y: 0.8, z: 0.038 }),
      tube(0.012, 0.012, 0.1, 0x3a3d3f, { x: 0.05, y: 0.87, z: 0.03, rz: 1.2 }),
      box(0.012, 0.12, 0.012, 0x232425, { y: 0.86, z: -0.085 }),
      box(0.045, 0.13, 0.06, 0x5a3f28, { y: 0.91, z: -0.012, rx: 0.2 }),
      box(0.05, 0.3, 0.115, 0x5a3f28, { y: 1.06, z: -0.035, rx: 0.1 }),
      rod(0.011, 0.62, 0x8a7f5c, { y: 0.75, z: -0.115, rx: 0.1 }, 5),
      part(tinHat(14), BEF.helmet, { y: 1.16 }),
    ]
  );
}

function crack(v: number) {
  const i = Math.floor(v);
  const f = v - i;
  const u = f * f * (3 - 2 * f);
  return (
    1 - Math.abs(2 * (noise(i * 1.7) * (1 - u) + noise((i + 1) * 1.7) * u) - 1)
  );
}

export function whiteCliffs(cells = 760): BufferGeometry {
  const TALUS = 5;
  const FACE = 24;
  const BACK = 8;
  const up = TALUS + FACE + BACK;
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const long = 4.8;
  for (let i = 0; i <= cells; i++) {
    const x = (i / cells - 0.5) * long;
    const broad = Math.sin(x * 2.6) * 0.1 + Math.sin(x * 6.3 + 1) * 0.045;
    const notch = Math.max(0, Math.sin(x * 2.3 + 0.9)) ** 8;
    const top =
      0.098 +
      Math.sin(x * 1.9 + 2) * 0.016 +
      Math.sin(x * 11 + 1) * 0.004 +
      crack(x * 19 + 7) * 0.005 -
      notch * 0.05;
    const cleft =
      0.65 * crack(x * 11 + 3) ** 5 +
      0.45 * crack(x * 27 + 40) ** 4 * noise(Math.floor(x * 6) * 2.3);
    const rib = crack(x * 63 + 90);
    for (let j = 0; j <= up; j++) {
      const foot = Math.min(1, j / TALUS);
      const face = Math.max(0, Math.min(1, (j - TALUS) / FACE));
      const back = Math.max(0, (j - TALUS - FACE) / BACK);
      const heap = 0.15 + 0.1 * noise(Math.floor(x * 21) * 3.7);
      const crumble = (noise(i * 3.1 + j * 7.7) - 0.5) * 0.0028;
      const y =
        top * (heap * foot + (1 - heap) * face) +
        back * 0.034 +
        Math.sin(x * 5 + back * 3) * 0.005 * back;
      const z =
        broad +
        (cleft * 0.034 + rib * 0.008) * (1 - back) * foot -
        (1 - foot) * 0.034 +
        face * 0.017 +
        back * 1.5 +
        crumble * (face > 0 && face < 1 ? 1 : 0);
      position.push(x, y - 0.002, z);
      const stain = noise(i * 0.7 + Math.floor(j / 4) * 5.3);
      const flint = noise(j * 9.3) > 0.62 ? 0.09 : 0;
      const shade =
        cleft * 0.14 + flint + stain * 0.12 + noise(i * 7 + j * 3) * 0.05;
      const turf = 0.75 + 0.5 * noise(i * 1.7 + j * 11);
      if (back > 0.01 || face > 0.985)
        colour.push(0.13 * turf, 0.19 * turf, 0.065 * turf);
      else if (face <= 0) {
        const green = Math.max(
          0,
          Math.min(1, (crack(x * 34 + j * 0.35) - 0.35) * 3)
        );
        colour.push(
          0.72 - shade + (0.24 * turf - 0.72 + shade) * green,
          0.71 - shade + (0.27 * turf - 0.71 + shade) * green,
          0.65 - shade + (0.13 * turf - 0.65 + shade) * green
        );
      } else colour.push(0.98 - shade, 0.97 - shade, 0.92 - shade);
      if (i < cells && j < up) {
        const a = i * (up + 1) + j;
        const b = a + up + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colour), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
