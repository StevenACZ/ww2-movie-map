import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, part, rod, tube } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { type Inject, lit, litDepth } from "./env";
import { Mason, type P3 } from "./mason";
import { bone } from "./monuments";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const HULL = 0;
const TURRET = 1;
const GUN = 2;
const WHEEL = 3;
const LINK = 4;
const PATH = 72;

const DARK = 0x191a17;
const STEEL = 0x3b3833;
const RUBBER = 0x1b1a19;
const LINKS = 0x4a443b;
const WOOD = 0x6b563c;
const ROPE = 0x4b463c;

type Tag = readonly [kind: number, a?: number, b?: number, c?: number];

export interface Rig {
  pivot: P3;
  trunnion: P3;
  muzzle: number;
  path: [z: number, y: number][];
  length: number;
  camo: number;
}

export interface Vehicle {
  near: BufferGeometry;
  far: BufferGeometry;
  rig: Rig;
}

class Yard {
  readonly smooth: Smooth[] = [];
  readonly hard: Part[] = [];

  soft(tag: Tag, ...parts: Smooth[]) {
    for (const [geometry, hex] of parts)
      this.smooth.push([this.mark(geometry, tag), hex]);
  }

  add(tag: Tag, ...parts: Part[]) {
    for (const [geometry, hex] of parts)
      this.hard.push([this.mark(geometry, tag), hex]);
  }

  private mark(geometry: BufferGeometry, [kind, a = 0, b = 0, c = 0]: Tag) {
    const count = geometry.getAttribute("position").count;
    const data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) data.set([kind, a, b, c], i * 4);
    geometry.setAttribute("aPart", new BufferAttribute(data, 4));
    return geometry;
  }

  build() {
    return fuse(this.smooth, this.hard);
  }
}

export function skin(rings: P3[][], capped = true): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const n = rings[0]!.length;
  for (const ring of rings) for (const p of ring) position.push(...p);
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i;
      const b = j * n + ((i + 1) % n);
      index.push(a, b, b + n, a, b + n, a + n);
    }
  if (capped)
    for (const [k, turn] of [
      [0, 1],
      [rings.length - 1, 0],
    ] as const) {
      const base = position.length / 3;
      const mid: P3 = [0, 0, 0];
      for (const p of rings[k]!) {
        position.push(...p);
        for (let c = 0; c < 3; c++) mid[c]! += p[c]! / n;
      }
      position.push(...mid);
      for (let i = 0; i < n; i++) {
        const a = base + i;
        const b = base + ((i + 1) % n);
        if (turn) index.push(b, a, base + n);
        else index.push(a, b, base + n);
      }
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function rounded(points: [x: number, z: number][], cut: number, steps = 3) {
  const out: [number, number][] = [];
  points.forEach(([x, z], i) => {
    const [ax, az] = points[(i + points.length - 1) % points.length]!;
    const [bx, bz] = points[(i + 1) % points.length]!;
    const la = Math.hypot(ax - x, az - z);
    const lb = Math.hypot(bx - x, bz - z);
    const c = Math.min(cut, la * 0.45, lb * 0.45);
    const p = [x + ((ax - x) / la) * c, z + ((az - z) / la) * c] as const;
    const q = [x + ((bx - x) / lb) * c, z + ((bz - z) / lb) * c] as const;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const v = 1 - u;
      out.push([
        v * v * p[0] + 2 * u * v * x + u * u * q[0],
        v * v * p[1] + 2 * u * v * z + u * u * q[1],
      ]);
    }
  });
  return out;
}

function casting(
  outline: [number, number][],
  levels: [y: number, scale: number, ahead?: number][],
  cut: number,
  steps = 3
) {
  const base = rounded(outline, cut, steps);
  return skin(
    levels.map(([y, s, ahead = 0]) =>
      base.map(([x, z]): P3 => [x * s, y, z * s + ahead])
    )
  );
}

function slab(
  outline: [z: number, y: number][],
  half: number,
  hex: number
): Smooth {
  const mason = new Mason();
  outline.forEach(([z, y], i) => {
    const [w, v] = outline[(i + 1) % outline.length]!;
    mason.quad([-half, y, z], [half, y, z], [half, v, w], [-half, v, w], hex);
  });
  for (let i = 1; i < outline.length - 1; i++)
    for (const side of [1, -1]) {
      const p = [outline[0]!, outline[i]!, outline[i + 1]!].map(
        ([z, y]): P3 => [side * half, y, z]
      ) as [P3, P3, P3];
      if (side > 0) mason.quad(p[2], p[1], p[0], p[0], hex);
      else mason.quad(p[0], p[1], p[2], p[2], hex);
    }
  return [mason.build(), 0xffffff];
}

function disc(
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  hex: number,
  sides: number
): Part {
  return part(new CylinderGeometry(r, r, w, sides), hex, {
    rz: Math.PI / 2,
    x,
    y,
    z,
  });
}

function arc(
  z: number,
  y: number,
  r: number,
  from: number,
  to: number,
  steps = 8
): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [z + Math.cos(a) * r, y + Math.sin(a) * r];
  });
}

function measure(path: [number, number][]) {
  let length = 0;
  const run = [0];
  path.forEach(([z, y], i) => {
    const [w, v] = path[(i + 1) % path.length]!;
    length += Math.hypot(w - z, v - y);
    run.push(length);
  });
  const even: [number, number][] = [];
  for (let k = 0; k < PATH; k++) {
    const at = (k / PATH) * length;
    let i = 0;
    while (run[i + 1]! < at) i++;
    const u = (at - run[i]!) / (run[i + 1]! - run[i]! || 1);
    const a = path[i % path.length]!;
    const b = path[(i + 1) % path.length]!;
    even.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
  }
  return { length, even };
}

function belts(
  yard: Yard,
  x: number,
  wide: number,
  count: number,
  pitch: number,
  teeth: number,
  fine: boolean
) {
  const step = fine ? 1 : 2;
  for (const side of [-1, 1])
    for (let i = 0; i < count; i += step) {
      const tag: Tag = [LINK, i / count, side];
      const long = pitch * step * (fine ? 0.93 : 1);
      yard.add(
        tag,
        box(wide, 0.032, long, i % 2 ? LINKS : 0x443f37, {
          x: side * x,
          y: 0.016,
        })
      );
      if (!fine) continue;
      yard.add(
        tag,
        box(wide * 0.98, 0.026, 0.026, LINKS, {
          x: side * x,
          y: 0.044,
          z: -pitch * 0.24,
        }),
        box(wide * 0.98, 0.02, 0.02, LINKS, {
          x: side * x,
          y: 0.042,
          z: pitch * 0.2,
        })
      );
      if (i % teeth === 0)
        yard.add(tag, box(0.05, 0.1, 0.07, STEEL, { x: side * x, y: -0.045 }));
    }
}

function roadWheel(
  yard: Yard,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  hex: number,
  look: "spider" | "dish" | "small" | "tooth",
  fine: boolean
) {
  const out = Math.sign(x);
  const tag: Tag = [WHEEL, y, z, r];
  const sides = fine ? 24 : 9;
  const rim = look === "tooth" ? hex : RUBBER;
  yard.add(tag, disc(x, y, z, r, w, rim, sides));
  if (!fine) {
    yard.add(tag, disc(x + out * w * 0.32, y, z, r * 0.78, w * 0.5, hex, 8));
    return;
  }
  const face = x + out * w * 0.5;
  yard.add(
    tag,
    disc(face - out * 0.012, y, z, r * 0.86, 0.05, hex, 24),
    disc(face + out * 0.015, y, z, r * 0.5, 0.03, 0x23241f, 20),
    disc(face + out * 0.03, y, z, r * 0.24, 0.1, hex, 14),
    disc(face + out * 0.085, y, z, r * 0.15, 0.03, STEEL, 10)
  );
  const spokes = look === "spider" ? 12 : look === "small" ? 0 : 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    yard.add(
      tag,
      box(0.03, r * 0.42, r * 0.09, hex, {
        rx: a,
        x: face + out * 0.018,
        y: y + Math.cos(a) * r * 0.55,
        z: z + Math.sin(a) * r * 0.55,
      })
    );
  }
  const bolts = look === "tooth" ? 18 : 10;
  for (let i = 0; i < bolts; i++) {
    const a = ((i + 0.5) / bolts) * Math.PI * 2;
    const far = look === "tooth" ? r * 0.98 : r * 0.7;
    yard.add(
      tag,
      box(
        look === "tooth" ? w * 0.7 : 0.03,
        look === "tooth" ? 0.09 : 0.034,
        0.034,
        look === "tooth" ? STEEL : 0x2c2c27,
        {
          rx: a,
          x: look === "tooth" ? x : face + out * 0.018,
          y: y + Math.cos(a) * far,
          z: z + Math.sin(a) * far,
        }
      )
    );
  }
}

function cable(points: [number, number, number][], r = 0.016): Smooth {
  return [
    bone(
      points.map(([x, y, z]) => [x, y, z, r]),
      5,
      3
    ),
    ROPE,
  ];
}

const GREEN = 0x4b5135;
const GREEN_DARK = 0x3a4029;

function t34(fine: boolean) {
  const yard = new Yard();
  const hull: Tag = [HULL];
  const turret: Tag = [TURRET];
  const gun: Tag = [GUN];
  const body = new Mason();
  body.hex(
    [
      [-0.94, 0.42, -2.55],
      [0.94, 0.42, -2.55],
      [0.94, 0.42, 2.4],
      [-0.94, 0.42, 2.4],
      [-0.94, 1.08, -2.95],
      [0.94, 1.08, -2.95],
      [0.94, 1.08, 2.92],
      [-0.94, 1.08, 2.92],
    ],
    GREEN_DARK
  );
  body.hex(
    [
      [-1.46, 1.05, -2.98],
      [1.46, 1.05, -2.98],
      [1.46, 1.05, 2.86],
      [-1.46, 1.05, 2.86],
      [-0.99, 1.68, -2.02],
      [0.99, 1.68, -2.02],
      [0.99, 1.68, 1.7],
      [-0.99, 1.68, 1.7],
    ],
    GREEN
  );
  yard.soft(hull, [body.build(), 0xffffff]);
  yard.add(
    hull,
    part(new CylinderGeometry(0.085, 0.085, 2.9, 10), GREEN, {
      rz: Math.PI / 2,
      y: 1.03,
      z: 2.86,
    })
  );
  const outline: [number, number][] = [
    [0.5, 0.98],
    [0.9, 0.16],
    [0.86, -0.32],
    [0.6, -1.02],
    [-0.6, -1.02],
    [-0.86, -0.32],
    [-0.9, 0.16],
    [-0.5, 0.98],
  ];
  yard.soft(turret, [
    casting(
      outline,
      [
        [0, 0.84],
        [0.06, 0.95],
        [0.12, 1],
        [0.3, 0.97],
        [0.62, 0.84],
        [0.7, 0.79],
        [0.735, 0.7],
      ],
      0.13,
      fine ? 4 : 1
    ),
    GREEN,
  ]);
  yard.soft(gun, [
    skin(
      (
        [
          [-0.12, 0.27, 0.25],
          [0.1, 0.29, 0.26],
          [0.24, 0.22, 0.21],
          [0.28, 0.14, 0.15],
        ] as const
      ).map(([z, w, h]) =>
        rounded(
          [
            [w, h],
            [-w, h],
            [-w, -h],
            [w, -h],
          ],
          0.1,
          fine ? 3 : 1
        ).map(([x, y]): P3 => [x, y, z])
      )
    ),
    GREEN,
  ]);
  yard.add(
    gun,
    tube(0.12, 0.105, 0.6, GREEN, { z: 0.5, y: -0.04 }, fine ? 16 : 7),
    tube(0.066, 0.052, 2.2, 0x3b402d, { z: 1.55 }, fine ? 16 : 6),
    tube(0.056, 0.056, 0.05, 0x2c2e25, { z: 2.64 }, fine ? 16 : 6),
    tube(0.041, 0.041, 0.012, 0x050505, { z: 2.668 }, 10)
  );
  const track: [number, number][] = [
    ...arc(2.56, 0.7, 0.3, 85, -62),
    [1.95, 0.05],
    [0.8, 0.044],
    [-0.4, 0.044],
    [-1.6, 0.048],
    ...arc(-2.72, 0.72, 0.345, -122, -275),
    [-2.05, 0.95],
    [-1.6, 0.9],
    [-1.15, 0.895],
    [-0.65, 0.89],
    [-0.16, 0.895],
    [0.3, 0.89],
    [0.78, 0.895],
    [1.3, 0.895],
    [1.75, 0.91],
    [2.2, 0.97],
  ];
  const { length, even } = measure(track);
  belts(yard, 1.2, 0.5, 72, length / 72, 2, fine);
  for (const side of [-1, 1]) {
    for (const z of [-2.12, -1.14, -0.17, 0.8, 1.74])
      roadWheel(yard, side * 1.2, 0.465, z, 0.41, 0.36, GREEN, "spider", fine);
    roadWheel(yard, side * 1.2, 0.7, 2.56, 0.27, 0.3, GREEN, "dish", fine);
    roadWheel(yard, side * 1.2, 0.72, -2.72, 0.31, 0.3, GREEN, "tooth", fine);
    yard.add(
      hull,
      box(0.54, 0.025, 5.7, GREEN_DARK, { x: side * 1.2, y: 1.06, z: -0.05 }),
      tube(
        0.17,
        0.17,
        0.9,
        GREEN,
        { x: side * 1.38, y: 1.44, z: -1.55 },
        fine ? 18 : 7
      )
    );
    if (!fine) continue;
    for (const z of [-1.86, -1.24])
      yard.add(
        hull,
        tube(0.176, 0.176, 0.045, 0x2f3424, { x: side * 1.38, y: 1.44, z }, 18)
      );
    yard.soft(
      hull,
      cable(
        [
          [side * 1.26, 1.34, 1.5],
          [side * 1.3, 1.46, 1.46],
          [side * 1.3, 1.46, 0.8],
          [side * 1.3, 1.46, 0.1],
          [side * 1.26, 1.34, 0.06],
        ],
        0.014
      )
    );
    yard.soft(
      turret,
      cable(
        [
          [side * 0.86, 0.38, 0.26],
          [side * 0.95, 0.42, 0.22],
          [side * 0.94, 0.42, -0.1],
          [side * 0.86, 0.42, -0.42],
          [side * 0.78, 0.38, -0.44],
        ],
        0.013
      ),
      [
        new SphereGeometry(0.075, 10, 8)
          .scale(0.5, 0.8, 1)
          .translate(side * 0.86, 0.36, 0.42),
        GREEN_DARK,
      ]
    );
    yard.add(
      hull,
      box(0.09, 0.05, 0.2, STEEL, { x: side * 0.62, y: 0.98, z: 2.97 }),
      box(0.05, 0.16, 0.1, STEEL, { x: side * 0.62, y: 1.05, z: 3.02 }),
      tube(0.12, 0.1, 0.22, GREEN_DARK, {
        x: side * 0.42,
        y: 1.36,
        z: -2.55,
        rx: 0.35,
      }),
      tube(0.075, 0.075, 0.05, 0x080706, {
        x: side * 0.42,
        y: 1.32,
        z: -2.68,
        rx: 0.35,
      })
    );
  }
  if (fine) {
    const slope = 1.079;
    yard.add(
      hull,
      box(0.62, 0.085, 0.6, GREEN_DARK, {
        x: -0.4,
        y: 1.41,
        z: 2.27,
        rx: 0.492,
      }),
      box(0.56, 0.05, 0.5, GREEN, { x: -0.4, y: 1.46, z: 2.29, rx: 0.492 }),
      box(0.13, 0.05, 0.1, 0x20231a, { x: -0.52, y: 1.52, z: 2.25, rx: 0.492 }),
      box(0.13, 0.05, 0.1, 0x20231a, { x: -0.28, y: 1.52, z: 2.25, rx: 0.492 }),
      tube(0.028, 0.022, 0.42, DARK, { x: 0.42, y: 1.42, z: 2.56 }, 8),
      tube(0.09, 0.1, 0.1, 0x33382a, { x: -0.92, y: 1.42, z: 2.38 }, 14),
      tube(0.082, 0.082, 0.02, 0xa9a694, { x: -0.92, y: 1.42, z: 2.44 }, 14),
      box(1.55, 0.05, 1.25, GREEN_DARK, { y: 1.7, z: -1.32 }),
      box(1.1, 0.05, 0.62, 0x2b2f22, { y: 1.735, z: -1.0 }),
      box(0.62, 0.14, 0.32, WOOD, { x: -0.55, y: 1.78, z: -1.78 }),
      tube(0.24, 0.24, 0.04, GREEN_DARK, { y: 1.42, z: -2.44, rx: 0.52 }, 18)
    );
    for (let i = 0; i < 7; i++)
      yard.add(
        hull,
        box(1.04, 0.03, 0.05, 0x3f452f, {
          y: 1.765,
          z: -1.26 + i * 0.086,
          rx: 0.5,
        })
      );
    for (let i = 0; i < 3; i++)
      yard.add(
        hull,
        box(0.5, 0.05, 0.15, LINKS, {
          x: 0.42,
          y: 1.14 + i * 0.09,
          z: 2.78 - i * 0.165,
          rx: slope - 0.587,
        })
      );
    yard.soft(hull, [
      new SphereGeometry(0.17, 16, 12).translate(0.42, 1.42, 2.27),
      GREEN,
    ]);
    yard.soft(
      hull,
      cable(
        [
          [1.0, 1.12, 2.7],
          [1.32, 1.17, 1.8],
          [1.36, 1.13, 0.8],
          [1.34, 1.16, -0.4],
          [1.36, 1.12, -1.0],
        ],
        0.02
      )
    );
    yard.add(
      turret,
      box(0.03, 0.05, 0.03, DARK, { x: 0.3, y: 0.86, z: 0.3 }),
      rod(0.05, 0.12, GREEN_DARK, { x: 0.3, y: 0.78, z: 0.34 }, 10),
      box(0.42, 0.26, 0.03, GREEN_DARK, { y: 0.36, z: -1.0, rx: 0.26 }),
      part(
        new SphereGeometry(0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        GREEN,
        { y: 0.71, z: -0.62 }
      )
    );
  }
  for (const side of [-1, 1])
    yard.add(
      turret,
      part(
        new CylinderGeometry(0.27, 0.29, 0.06, fine ? 24 : 8),
        side > 0 ? GREEN : 0x0a0b08,
        { x: side * 0.31, y: 0.755, z: -0.12 }
      )
    );
  if (fine)
    yard.add(
      turret,
      part(new CylinderGeometry(0.285, 0.285, 0.035, 24), GREEN, {
        x: -0.31,
        y: 1.0,
        z: 0.2,
        rx: 1.36,
      }),
      part(new CylinderGeometry(0.2, 0.2, 0.02, 20), GREEN_DARK, {
        x: -0.31,
        y: 1.0,
        z: 0.175,
        rx: 1.36,
      }),
      part(new CylinderGeometry(0.31, 0.33, 0.05, 24, 1, true), GREEN_DARK, {
        x: -0.31,
        y: 0.77,
        z: -0.12,
      })
    );
  const rig: Rig = {
    pivot: [0, 1.69, 0.58],
    trunnion: [0, 0.34, 0.86],
    muzzle: 2.7,
    path: even,
    length,
    camo: 0,
  };
  return { yard, rig };
}

const YELLOW = 0x9a8456;
const YELLOW_DARK = 0x77663f;

function tiger(fine: boolean) {
  const yard = new Yard();
  const hull: Tag = [HULL];
  const turret: Tag = [TURRET];
  const gun: Tag = [GUN];
  yard.soft(
    hull,
    slab(
      [
        [-2.72, 0.47],
        [2.35, 0.47],
        [3.05, 0.92],
        [3.12, 1.22],
        [2.2, 1.36],
        [2.2, 1.4],
        [-2.95, 1.4],
      ],
      1.02,
      YELLOW_DARK
    ),
    slab(
      [
        [-2.94, 1.26],
        [2.18, 1.3],
        [2.1, 1.8],
        [-2.98, 1.8],
      ],
      1.56,
      YELLOW
    )
  );
  const wide: [number, number][] = [
    [0.8, 0.98],
    [0.98, 0.6],
    [1.06, 0.1],
    [1.04, -0.4],
    [0.86, -0.86],
    [0.46, -1.16],
    [-0.46, -1.16],
    [-0.86, -0.86],
    [-1.04, -0.4],
    [-1.06, 0.1],
    [-0.98, 0.6],
    [-0.8, 0.98],
  ];
  yard.soft(
    turret,
    [
      casting(
        wide,
        [
          [0.02, 0.97],
          [0.06, 1],
          [0.76, 1],
          [0.81, 0.98],
          [0.825, 0.94],
        ],
        0.16,
        fine ? 3 : 1
      ),
      YELLOW,
    ],
    [
      casting(
        [
          [0.7, -1.02],
          [0.66, -1.5],
          [0.42, -1.66],
          [-0.42, -1.66],
          [-0.66, -1.5],
          [-0.7, -1.02],
        ],
        [
          [0.14, 0.99],
          [0.17, 1],
          [0.62, 1],
          [0.65, 0.99],
        ],
        0.08,
        2
      ),
      YELLOW,
    ],
    [
      casting(
        Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return [Math.cos(a) * 0.36, -Math.sin(a) * 0.36] as [number, number];
        }),
        [
          [0.8, 1.04],
          [1.03, 1],
          [1.07, 0.94],
          [1.08, 0.6],
        ],
        0.02,
        1
      ).translate(-0.48, 0, -0.28),
      YELLOW,
    ]
  );
  yard.soft(gun, [
    skin(
      (
        [
          [-0.05, 0.86, 0.38],
          [0.12, 0.87, 0.39],
          [0.2, 0.84, 0.36],
          [0.23, 0.6, 0.27],
          [0.34, 0.28, 0.24],
          [0.42, 0.22, 0.22],
        ] as const
      ).map(([z, w, h]) =>
        rounded(
          [
            [w, h],
            [-w, h],
            [-w, -h],
            [w, -h],
          ],
          0.16,
          fine ? 4 : 1
        ).map(([x, y]): P3 => [x, y, z])
      )
    ),
    YELLOW,
  ]);
  const round = fine ? 18 : 7;
  yard.add(
    gun,
    tube(0.17, 0.155, 0.75, YELLOW, { z: 0.72 }, round),
    tube(0.115, 0.082, 2.7, YELLOW, { z: 2.4 }, round),
    tube(0.13, 0.13, 0.12, 0x5b5038, { z: 3.72 }, round),
    tube(0.085, 0.085, 0.36, 0x2a2720, { z: 3.92 }, round),
    tube(0.135, 0.135, 0.07, 0x5b5038, { z: 3.9 }, round),
    tube(0.13, 0.12, 0.1, 0x5b5038, { z: 4.09 }, round),
    tube(0.055, 0.055, 0.012, 0x050505, { z: 4.145 }, 12)
  );
  const track: [number, number][] = [
    ...arc(2.78, 0.82, 0.385, 88, -68),
    [2.12, 0.05],
    [1.0, 0.044],
    [-0.4, 0.044],
    [-1.8, 0.046],
    ...arc(-2.8, 0.6, 0.3, -118, -272),
    [-2.35, 0.9],
    [-1.8, 0.88],
    [-1.2, 0.87],
    [-0.6, 0.87],
    [0, 0.87],
    [0.6, 0.87],
    [1.2, 0.88],
    [1.8, 0.95],
    [2.3, 1.12],
  ];
  const { length, even } = measure(track);
  belts(yard, 1.42, 0.7, 96, length / 96, 1, fine);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = 2.0 - i * 0.57;
      const wheels =
        i % 2 ? [[1.5, 0.16]] : [[1.66, 0.1], ...(fine ? [[1.32, 0.1]] : [])];
      for (const [x, w] of wheels as [number, number][])
        roadWheel(yard, side * x, 0.46, z, 0.4, w, YELLOW, "dish", fine);
    }
    roadWheel(yard, side * 1.46, 0.82, 2.78, 0.37, 0.4, YELLOW, "tooth", fine);
    roadWheel(yard, side * 1.46, 0.6, -2.8, 0.27, 0.34, YELLOW, "dish", fine);
    yard.add(
      hull,
      box(0.36, 0.03, 4.9, YELLOW_DARK, { x: side * 1.62, y: 1.29, z: -0.35 }),
      box(0.74, 0.03, 0.75, YELLOW, {
        x: side * 1.42,
        y: 1.27,
        z: 2.86,
        rx: 0.12,
      }),
      tube(
        0.17,
        0.17,
        0.02,
        0x100f0d,
        { x: side * 0.55, y: 1.55, z: -3.12 },
        12
      )
    );
    yard.add(
      hull,
      rod(0.15, 0.66, 0x6b5a3a, { x: side * 0.55, y: 1.36, z: -3.12 }, 12)
    );
    if (!fine) continue;
    yard.soft(
      hull,
      cable(
        [
          [side * 1.3, 1.83, 1.9],
          [side * 1.42, 1.83, 1.2],
          [side * 1.38, 1.83, 0.2],
          [side * 1.42, 1.83, -0.9],
          [side * 1.34, 1.83, -2.0],
          [side * 1.1, 1.84, -2.5],
        ],
        0.026
      )
    );
    for (let i = 0; i < 4; i++)
      yard.add(
        hull,
        box(0.02, 0.24, 1.12, YELLOW, {
          x: side * 1.8,
          y: 1.2,
          z: 1.5 - i * 1.16,
        })
      );
    for (let i = 0; i < 3; i++)
      yard.add(
        turret,
        tube(
          0.045,
          0.045,
          0.2,
          0x4b4431,
          {
            x: side * (0.98 + 0.03 * i),
            y: 0.62,
            z: 0.58 - i * 0.12,
            rx: -0.8,
            ry: side * 0.7,
          },
          10
        )
      );
    yard.add(
      hull,
      box(0.12, 0.2, 0.22, YELLOW_DARK, { x: side * 0.72, y: 1.08, z: 3.12 }),
      rod(0.24, 0.05, YELLOW_DARK, { x: side * 0.72, y: 1.82, z: 1.62 }, 20)
    );
  }
  if (fine) {
    yard.add(
      hull,
      box(0.5, 0.16, 0.07, YELLOW_DARK, { x: -0.72, y: 1.6, z: 2.17 }),
      box(0.42, 0.03, 0.02, 0x0b0b0a, { x: -0.72, y: 1.6, z: 2.21 }),
      tube(0.03, 0.024, 0.4, DARK, { x: 0.72, y: 1.58, z: 2.42 }, 8),
      tube(0.1, 0.1, 0.12, YELLOW_DARK, { y: 1.95, z: 2.02 }, 16),
      tube(0.088, 0.088, 0.02, 0xb0ab97, { y: 1.95, z: 2.09 }, 16),
      box(1.5, 0.03, 1.5, YELLOW_DARK, { y: 1.815, z: -2.05 }),
      box(0.46, 0.02, 1.1, 0x26241c, { x: 1.12, y: 1.825, z: -2.05 }),
      box(0.46, 0.02, 1.1, 0x26241c, { x: -1.12, y: 1.825, z: -2.05 }),
      rod(0.02, 1.9, WOOD, { x: 0.86, y: 1.86, z: 0.9, rx: Math.PI / 2 }, 6),
      box(0.22, 0.02, 0.3, STEEL, { x: 0.86, y: 1.86, z: 1.95 })
    );
    yard.soft(hull, [
      new SphereGeometry(0.16, 16, 12).translate(0.72, 1.58, 2.16),
      YELLOW_DARK,
    ]);
    for (let i = 0; i < 9; i++)
      yard.add(
        hull,
        box(0.18, 0.09, 0.05, LINKS, {
          x: -0.8 + i * 0.2,
          y: 0.78,
          z: 2.96,
          rx: 0.6,
        })
      );
    yard.add(
      turret,
      rod(0.26, 0.04, YELLOW_DARK, { x: 0.46, y: 0.84, z: -0.2 }, 20),
      rod(0.14, 0.1, YELLOW_DARK, { x: 0.02, y: 0.86, z: 0.36 }, 14),
      box(0.03, 0.22, 0.4, YELLOW_DARK, { x: 1.06, y: 0.42, z: -0.42, ry: 0.1 })
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      yard.add(
        turret,
        box(0.18, 0.04, 0.02, 0x0b0b0a, {
          x: -0.48 + Math.sin(a) * 0.365,
          y: 0.96,
          z: -0.28 + Math.cos(a) * 0.365,
          ry: a,
        })
      );
    }
  }
  const rig: Rig = {
    pivot: [0, 1.8, 0.05],
    trunnion: [0, 0.42, 1.0],
    muzzle: 4.18,
    path: even,
    length,
    camo: 1,
  };
  return { yard, rig };
}

function panzer(fine: boolean) {
  const yard = new Yard();
  const hull: Tag = [HULL];
  const turret: Tag = [TURRET];
  const gun: Tag = [GUN];
  yard.soft(
    hull,
    slab(
      [
        [-2.6, 0.42],
        [2.1, 0.42],
        [2.72, 0.78],
        [2.8, 1.06],
        [1.86, 1.2],
        [-2.86, 1.2],
      ],
      0.92,
      YELLOW_DARK
    ),
    slab(
      [
        [-2.86, 1.12],
        [1.82, 1.12],
        [1.7, 1.72],
        [-0.9, 1.72],
        [-2.86, 1.58],
      ],
      1.4,
      YELLOW
    )
  );
  yard.soft(
    turret,
    [
      casting(
        [
          [0.62, 0.92],
          [0.92, 0.1],
          [0.84, -0.7],
          [0.5, -1.0],
          [-0.5, -1.0],
          [-0.84, -0.7],
          [-0.92, 0.1],
          [-0.62, 0.92],
        ],
        [
          [0, 1],
          [0.5, 0.88],
          [0.56, 0.84],
          [0.58, 0.8],
        ],
        0.06,
        fine ? 2 : 1
      ),
      YELLOW,
    ],
    [
      casting(
        Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return [Math.cos(a) * 0.32, -Math.sin(a) * 0.32] as [number, number];
        }),
        [
          [0.54, 1.02],
          [0.8, 1],
          [0.84, 0.9],
          [0.85, 0.5],
        ],
        0.02,
        1
      ).translate(0, 0, -0.55),
      YELLOW,
    ]
  );
  const plates: [number, number, number, number][] = [
    [1.22, 0.42, 1.2, 0.09],
    [1.2, -0.6, 0.9, -0.14],
    [0.84, -1.42, 0.95, -0.75],
    [0, -1.68, 1.05, Math.PI / 2],
    [-0.84, -1.42, 0.95, 0.75],
    [-1.2, -0.6, 0.9, 0.14],
    [-1.22, 0.42, 1.2, -0.09],
  ];
  for (const [x, z, long, ry] of plates)
    yard.add(turret, box(0.02, 0.56, long, YELLOW, { x, y: 0.26, z, ry }));
  yard.add(
    gun,
    box(0.74, 0.46, 0.3, YELLOW, { z: 0.02 }),
    tube(0.13, 0.12, 0.6, YELLOW, { z: 0.4 }, fine ? 14 : 6),
    tube(0.072, 0.058, 2.2, YELLOW, { z: 1.7 }, fine ? 14 : 6),
    tube(0.1, 0.1, 0.34, 0x4a432f, { z: 2.96 }, fine ? 14 : 6)
  );
  const track: [number, number][] = [
    ...arc(2.36, 0.72, 0.31, 88, -68),
    [1.75, 0.05],
    [0.6, 0.045],
    [-0.6, 0.045],
    [-1.8, 0.05],
    ...arc(-2.36, 0.64, 0.26, -118, -272),
    [-1.6, 0.96],
    [-0.5, 0.95],
    [0.5, 0.95],
    [1.5, 0.98],
  ];
  const { length, even } = measure(track);
  belts(yard, 1.22, 0.4, 96, length / 96, 1, fine);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++)
      roadWheel(
        yard,
        side * 1.24,
        0.3,
        1.62 - i * 0.46,
        0.24,
        0.3,
        YELLOW,
        "small",
        fine
      );
    roadWheel(yard, side * 1.24, 0.72, 2.36, 0.29, 0.32, YELLOW, "tooth", fine);
    roadWheel(yard, side * 1.24, 0.64, -2.36, 0.24, 0.3, YELLOW, "dish", fine);
    yard.add(
      hull,
      box(0.46, 0.03, 5.3, YELLOW_DARK, { x: side * 1.24, y: 1.1, z: -0.1 })
    );
    for (let i = 0; i < 5; i++)
      yard.add(
        hull,
        box(0.012, 1.02, 1.02, YELLOW, {
          x: side * 1.62,
          y: 1.0,
          z: 1.95 - i * 1.04,
          rz: side * 0.04,
          rx: 0.012 * (i % 2 ? 1 : -1),
        })
      );
  }
  if (fine)
    yard.add(
      hull,
      box(0.4, 0.12, 0.06, YELLOW_DARK, { x: -0.6, y: 1.5, z: 1.8 }),
      box(0.32, 0.03, 0.02, 0x0b0b0a, { x: -0.6, y: 1.5, z: 1.84 }),
      tube(0.026, 0.022, 0.34, DARK, { x: 0.62, y: 1.46, z: 1.98 }, 8),
      tube(
        0.13,
        0.13,
        1.3,
        0x5a4c33,
        { y: 0.86, z: -2.98, ry: Math.PI / 2 },
        12
      )
    );
  const rig: Rig = {
    pivot: [0, 1.74, 0.2],
    trunnion: [0, 0.3, 0.86],
    muzzle: 3.15,
    path: even,
    length,
    camo: 1,
  };
  return { yard, rig };
}

export type Model = "t34" | "tiger" | "panzer";

export function vehicle(model: Model): Vehicle {
  const make = { t34, tiger, panzer }[model];
  const near = make(true);
  return {
    near: near.yard.build(),
    far: make(false).yard.build(),
    rig: near.rig,
  };
}

export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch?: number;
  roll?: number;
  run?: number;
  skid?: number;
  turret?: number;
  gun?: number;
  recoil?: number;
  burnt?: number;
  dust?: number;
}

const HEAD = /* glsl */ `
attribute vec4 aPart;
attribute vec4 aMove;
attribute vec4 aState;
uniform vec2 uPath[${PATH}];
uniform float uLength;
uniform vec3 uPivot;
uniform vec3 uTrunnion;
varying vec3 vBody;
varying vec3 vUp;
varying vec4 vState;
varying float vKind;
vec2 pathAt(float s) {
  float k = fract(s) * ${PATH}.0;
  int i = int(k);
  return mix(uPath[i], uPath[(i + 1) % ${PATH}], fract(k));
}
void crank(inout vec2 p, float a) {
  float c = cos(a);
  float s = sin(a);
  p = vec2(p.x * c - p.y * s, p.y * c + p.x * s);
}
void drive(inout vec3 p, inout vec3 n) {
  float run = position.x < 0.0 ? aMove.x : aMove.y;
  if (aPart.x > 3.5) {
    float s = aPart.y + run / uLength;
    vec2 at = pathAt(s);
    vec2 way = normalize(pathAt(s + 0.006) - pathAt(s - 0.006));
    vec2 out2 = vec2(way.y, -way.x);
    p.zy = at + way * p.z + out2 * p.y;
    n.zy = way * n.z + out2 * n.y;
  } else if (aPart.x > 2.5) {
    vec2 hub = aPart.yz;
    float a = run / aPart.w;
    p.yz -= hub;
    crank(p.yz, -a);
    p.yz += hub;
    crank(n.yz, -a);
  } else if (aPart.x > 0.5) {
    if (aPart.x > 1.5) {
      p.z -= aState.x;
      crank(p.yz, aMove.w);
      crank(n.yz, aMove.w);
      p += uTrunnion;
    }
    float c = cos(aMove.z);
    float s = sin(aMove.z);
    p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s);
    n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
    p += uPivot;
  }
}
`;

const PAINT: Inject = {
  key: "kursk-armor",
  vertexHead: HEAD,
  normal: "vec3 driven = position; drive(driven, objectNormal);",
  vertex: `vec3 spare = vec3(0.0, 1.0, 0.0);
drive(transformed, spare);
vBody = aPart.x > 0.5 && aPart.x < 2.5 ? position + vec3(7.3, 3.1, 1.7) : position;
vUp = vec3(transformed.x, transformed.y, normal.y);
vState = aState;
vKind = aPart.x;`,
  fragmentHead: `varying vec3 vBody;
varying vec3 vUp;
varying vec4 vState;
varying float vKind;
uniform float uCamo;`,
  color: /* glsl */ `
{
  float near = smoothstep(0.03, 0.006, length(fwidth(vBody)));
  vec4 a = textureLod(tNoise, vBody * vec3(0.19, 0.27, 0.16) + 0.37, 0.0);
  vec4 b = textureLod(tNoise, vBody * vec3(0.9, 0.7, 1.0), 0.0);
  vec4 c = textureLod(tNoise, vBody * 4.3, 0.0);
  float paint = step(0.07, diffuseColor.g) * step(vKind, 3.5);
  if (uCamo > 0.5) {
    float band = textureLod(tNoise, vBody * vec3(0.1, 0.13, 0.23) + vState.w * 0.37, 0.0).r;
    float green = smoothstep(0.6, 0.63, band);
    vec3 olive = vec3(0.085, 0.095, 0.045);
    diffuseColor.rgb = mix(diffuseColor.rgb, olive, green * paint * 0.82);
    float brown = smoothstep(0.66, 0.69, a.b * 0.6 + band * 0.45) * (1.0 - green);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.062, 0.033), brown * paint * 0.75);
  }
  diffuseColor.rgb *= 0.74 + 0.3 * b.b + 0.22 * c.r * near;
  float chip = smoothstep(0.63, 0.7, c.g * 0.55 + b.r * 0.5) * near * paint;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.055, 0.05), chip * 0.5);
  float shade = vUp.y < 1.06 && abs(vUp.x) < 1.03 ? 0.35 : 1.0;
  if (vKind > 2.5) shade *= mix(0.5, 1.0, smoothstep(0.95, 0.62, vUp.y));
  float low = smoothstep(1.55, 0.25, vUp.y);
  float lying = smoothstep(0.55, 0.95, vUp.z);
  float dust = vState.z * (vKind > 2.5 ? 0.5 : 1.0) * clamp(low * 0.75 + lying * 0.42 + 0.12, 0.0, 1.0) * (0.55 + 0.75 * b.r);
  vec3 earth = vec3(0.3, 0.235, 0.15) * (0.8 + 0.4 * c.b);
  diffuseColor.rgb = mix(diffuseColor.rgb, earth, clamp(dust, 0.0, 0.85)) * shade;
  vec3 char_ = mix(vec3(0.012, 0.011, 0.011), vec3(0.085, 0.046, 0.028), smoothstep(0.45, 0.75, b.g * 0.7 + c.b * 0.3));
  char_ = mix(char_, vec3(0.16, 0.15, 0.14), smoothstep(0.62, 0.8, b.b * 0.7 + a.r * 0.35) * 0.45);
  diffuseColor.rgb = mix(diffuseColor.rgb, char_ * (0.5 + 0.5 * shade), clamp(vState.y * (0.7 + 0.8 * a.r), 0.0, 1.0));
}`,
  light: /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  float fres = 0.03 + 0.25 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 5.0);
  vec3 seen = bounce.y > 0.0 ? cineSky(bounce) : uGround;
  seen += uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 18.0) * 0.5 * cineSun;
  outgoingLight += seen * fres * (1.0 - 0.7 * vState.z) * (1.0 - vState.y) * step(vKind, 2.5);
}`,
};

const position = new Vector3();
const size = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();
const probe = new Vector3();
const swing = new Quaternion();
const lift = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

export function muzzleOf(rig: Rig, pose: Pose, ahead = 0): [P3, P3] {
  const { x, y, z, yaw, pitch = 0, roll = 0, turret = 0, gun = 0 } = pose;
  rotation.copy(aim(yaw, pitch, roll));
  swing.setFromAxisAngle(Y, turret);
  lift.setFromAxisAngle(X, -gun);
  probe
    .set(0, 0, rig.muzzle + ahead)
    .applyQuaternion(lift)
    .add(size.set(...rig.trunnion))
    .applyQuaternion(swing)
    .add(size.set(...rig.pivot))
    .applyQuaternion(rotation)
    .multiplyScalar(0.001);
  const at: P3 = [x + probe.x, y + probe.y, z + probe.z];
  probe
    .set(0, 0, 1)
    .applyQuaternion(lift)
    .applyQuaternion(swing)
    .applyQuaternion(rotation);
  return [at, [probe.x, probe.y, probe.z]];
}

export function spotOn(pose: Pose, [px, py, pz]: P3): P3 {
  const { x, y, z, yaw, pitch = 0, roll = 0 } = pose;
  probe
    .set(px, py, pz)
    .applyQuaternion(rotation.copy(aim(yaw, pitch, roll)))
    .multiplyScalar(0.001);
  return [x + probe.x, y + probe.y, z + probe.z];
}

class Tier {
  readonly mesh: InstancedMesh;
  private readonly move: InstancedBufferAttribute;
  private readonly state: InstancedBufferAttribute;
  used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    rig: Rig,
    readonly count: number
  ) {
    this.move = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.state = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.move.setUsage(35048);
    this.state.setUsage(35048);
    geometry.setAttribute("aMove", this.move);
    geometry.setAttribute("aState", this.state);
    const flat = new Float32Array(PATH * 2);
    rig.path.forEach((p, i) => flat.set(p, i * 2));
    const uniforms = {
      uPath: { value: flat },
      uLength: { value: rig.length },
      uPivot: { value: new Vector3(...rig.pivot) },
      uTrunnion: { value: new Vector3(...rig.trunnion) },
      uCamo: { value: rig.camo },
    };
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        ...PAINT,
        uniforms,
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      ...PAINT,
      uniforms,
      normal: "",
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  put(pose: Pose) {
    const i = this.used++;
    const { run = 0, skid = 0 } = pose;
    this.move.setXYZW(
      i,
      run - skid,
      run + skid,
      pose.turret ?? 0,
      pose.gun ?? 0
    );
    this.state.setXYZW(
      i,
      pose.recoil ?? 0,
      pose.burnt ?? 0,
      pose.dust ?? 0.8,
      (i * 0.618) % 1
    );
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(pose.x, pose.y, pose.z),
        rotation.copy(aim(pose.yaw, pose.pitch ?? 0, pose.roll ?? 0)),
        size.setScalar(0.001)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.move.needsUpdate = this.state.needsUpdate = true;
  }
}

export class Armour {
  readonly rig: Rig;
  private readonly near: Tier;
  private readonly far: Tier;

  constructor(
    private readonly stage: CineStage,
    readonly model: Vehicle,
    counts: readonly [near: number, far: number]
  ) {
    this.rig = model.rig;
    this.near = new Tier(stage, model.near, model.rig, counts[0]);
    this.far = new Tier(stage, model.far, model.rig, counts[1]);
  }

  begin() {
    this.near.used = this.far.used = 0;
  }

  put(pose: Pose, reach = 0.085) {
    const eye = this.stage.camera.position;
    const away = Math.hypot(pose.x - eye.x, pose.y - eye.y, pose.z - eye.z);
    const tier =
      away < reach && this.near.used < this.near.count ? this.near : this.far;
    if (tier.used < tier.count) tier.put(pose);
  }

  end() {
    this.near.end();
    this.far.end();
  }
}
