import {
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, part, profile, rod, tube } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { lit, litDepth } from "./env";
import { Mason, type P3 } from "./mason";
import { loft } from "./planes";
import { FROST_GLSL, LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const GREEN = 0x474d3a;
const DARK = 0x1d1e1b;
const STEEL = 0x34322f;
const RUBBER = 0x1c1b1a;
const PLANK = 0x6a5842;
const ROCKET = 0x3c4234;

function spin<T extends BufferGeometry>(
  geometry: T,
  y = 0,
  z = 0,
  kind = 0
): T {
  const count = geometry.getAttribute("position").count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) data.set([y, z, kind], i * 3);
  geometry.setAttribute("aSpin", new BufferAttribute(data, 3));
  return geometry;
}

export function still(soft: Smooth[], hard: Part[] = []) {
  return fuse(
    soft.map(([geometry, hex]): Smooth => [spin(geometry), hex]),
    hard.map(([geometry, hex]): Part => [spin(geometry), hex])
  );
}

function wheelAt(
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  hex: number,
  rim = RUBBER,
  bolts = 6
): Part[] {
  const out = Math.sign(x);
  const parts: Part[] = [
    part(new CylinderGeometry(r, r, w, 20), rim, { rz: Math.PI / 2, x, y, z }),
    part(new CylinderGeometry(r * 0.82, r * 0.82, w * 0.4, 20), hex, {
      rz: Math.PI / 2,
      x: x + out * w * 0.36,
      y,
      z,
    }),
    part(new CylinderGeometry(r * 0.22, r * 0.26, w * 0.5, 10), hex, {
      rz: Math.PI / 2,
      x: x + out * w * 0.5,
      y,
      z,
    }),
  ];
  for (let i = 0; i < bolts; i++) {
    const a = (i / bolts) * Math.PI * 2;
    parts.push(
      box(0.03, r * 0.42, r * 0.13, DARK, {
        rx: a,
        x: x + out * w * 0.565,
        y: y + Math.cos(a) * r * 0.5,
        z: z + Math.sin(a) * r * 0.5,
      })
    );
  }
  return parts.map(([geometry, colour]): Part => [
    spin(geometry, y, z, r),
    colour,
  ]);
}

function belt(x: number, wide: number, path: [z: number, y: number][]): Smooth {
  const mason = new Mason();
  const run: number[] = [];
  let far = 0;
  const thick = 0.055;
  const points = path.map(([z, y], i) => {
    const [az, ay] = path[(i + path.length - 1) % path.length]!;
    const [bz, by] = path[(i + 1) % path.length]!;
    const l = Math.hypot(bz - az, by - ay);
    return { z, y, nz: (by - ay) / l, ny: -(bz - az) / l };
  });
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    const l = Math.hypot(q.z - p.z, q.y - p.y);
    const at = (s: number, o: typeof p, k: number): P3 => [
      x + (s * wide) / 2,
      o.y + o.ny * k,
      o.z + o.nz * k,
    ];
    mason.hex(
      [
        at(-1, p, 0),
        at(1, p, 0),
        at(1, q, 0),
        at(-1, q, 0),
        at(-1, p, thick),
        at(1, p, thick),
        at(1, q, thick),
        at(-1, q, thick),
      ],
      STEEL
    );
    for (let k = 0; k < 36; k++) run.push(far, l);
    far += l;
  });
  const geometry = mason.build();
  const spot = geometry.getAttribute("position");
  const data = new Float32Array(spot.count * 3);
  for (let i = 0; i < spot.count; i++) {
    const seg = points[Math.floor(i / 36)]!;
    const along = Math.hypot(spot.getZ(i) - seg.z, spot.getY(i) - seg.y);
    data.set([run[i * 2]! + along, 0, -1], i * 3);
  }
  geometry.setAttribute("aSpin", new BufferAttribute(data, 3));
  return [geometry, STEEL];
}

export function t34(): BufferGeometry {
  const hull = new Mason();
  hull.hex(
    [
      [-1.0, 0.44, -2.6],
      [1.0, 0.44, -2.6],
      [1.0, 0.44, 2.45],
      [-1.0, 0.44, 2.45],
      [-1.0, 1.08, -2.95],
      [1.0, 1.08, -2.95],
      [1.0, 1.08, 2.92],
      [-1.0, 1.08, 2.92],
    ],
    GREEN
  );
  hull.hex(
    [
      [-1.46, 1.06, -2.95],
      [1.46, 1.06, -2.95],
      [1.46, 1.06, 2.88],
      [-1.46, 1.06, 2.88],
      [-0.98, 1.68, -2.05],
      [0.98, 1.68, -2.05],
      [0.98, 1.68, 1.72],
      [-0.98, 1.68, 1.72],
    ],
    GREEN
  );
  const soft: Smooth[] = [
    [hull.build(), GREEN],
    [
      loft(
        [
          { z: 1.68, w: 0.78, h: 0.98, y: -0.42, square: 2.8 },
          { z: 1.8, w: 0.86, h: 1.14, y: -0.42, square: 3 },
          { z: 2.12, w: 0.8, h: 1.06, y: -0.4, square: 3 },
          { z: 2.36, w: 0.66, h: 0.86, y: -0.36, square: 2.8 },
          { z: 2.42, w: 0.6, h: 0.8, y: -0.34, square: 2.6 },
        ],
        24
      ).rotateX(-Math.PI / 2),
      GREEN,
    ],
    [
      new SphereGeometry(0.3, 14, 10)
        .scale(1.05, 0.82, 1.1)
        .translate(0, 2.04, 1.5),
      GREEN,
    ],
  ];
  const hard: Part[] = [
    tube(0.075, 0.055, 2.55, 0x33372b, { y: 2.05, z: 2.95 }, 14),
    tube(0.13, 0.11, 0.6, GREEN, { y: 2.05, z: 1.95 }, 14),
    part(new CylinderGeometry(0.31, 0.31, 0.12, 18), GREEN, {
      x: -0.28,
      y: 2.47,
      z: 0.12,
    }),
    box(0.5, 0.05, 0.5, GREEN, { x: -0.28, y: 2.55, z: 0.1, rx: 0.02 }),
    rod(0.07, 0.2, DARK, { x: 0.36, y: 2.5, z: 0.6 }, 8),
    box(0.66, 0.07, 0.6, 0x3d4332, { x: -0.36, y: 1.44, z: 2.18, rx: 0.8 }),
    part(new SphereGeometry(0.17, 12, 8), GREEN, { x: 0.44, y: 1.44, z: 2.2 }),
    tube(0.025, 0.02, 0.36, DARK, { x: 0.44, y: 1.46, z: 2.42 }),
    box(1.5, 0.05, 1.3, 0x3a3f31, { y: 1.72, z: -1.2 }),
    rod(0.11, 0.5, DARK, { x: 0.44, y: 1.28, z: -2.86, rx: -1.1 }, 10),
    rod(0.11, 0.5, DARK, { x: -0.44, y: 1.28, z: -2.86, rx: -1.1 }, 10),
    box(0.5, 0.28, 0.34, PLANK, { x: 0.42, y: 1.88, z: -1.86 }),
    box(1.2, 0.18, 0.4, 0x5a574c, { y: 1.8, z: -1.55 }),
  ];
  for (const side of [-1, 1]) {
    hard.push(
      box(0.56, 0.04, 6.1, GREEN, { x: side * 1.24, y: 1.08, z: -0.05 }),
      part(new CylinderGeometry(0.19, 0.19, 0.95, 14), GREEN, {
        rx: Math.PI / 2,
        x: side * 1.34,
        y: 1.42,
        z: -1.35,
      }),
      part(new CylinderGeometry(0.19, 0.19, 0.95, 14), GREEN, {
        rx: Math.PI / 2,
        x: side * 1.34,
        y: 1.42,
        z: -0.2,
      }),
      box(0.05, 0.05, 1.5, 0x4d4a43, { x: side * 0.98, y: 2.08, z: -0.3 })
    );
  }
  const moving: Part[] = [];
  const belts: Smooth[] = [];
  for (const side of [-1, 1]) {
    for (const [i, z] of [-2.05, -1.12, -0.16, 0.78, 1.72].entries())
      moving.push(
        ...wheelAt(
          side * 1.2,
          0.47,
          z - (i === 0 ? 0.05 : 0),
          0.415,
          0.4,
          0x4b5140
        )
      );
    moving.push(
      ...wheelAt(side * 1.2, 0.68, 2.55, 0.27, 0.34, 0x4b5140, STEEL),
      ...wheelAt(side * 1.2, 0.66, -2.78, 0.32, 0.34, 0x4b5140, STEEL)
    );
    const path: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI / 2 - (i / 8) * Math.PI * 0.86;
      path.push([2.55 + Math.cos(a) * 0.29, 0.68 + Math.sin(a) * 0.29]);
    }
    for (let i = 0; i <= 6; i++) path.push([1.82 - i * 0.66, 0.045]);
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI * 0.42 - (i / 8) * Math.PI * 1.08;
      path.push([-2.78 + Math.cos(a) * 0.34, 0.66 + Math.sin(a) * 0.34]);
    }
    for (let i = 1; i < 7; i++) path.push([-2.78 + i * 0.76, 0.93]);
    belts.push(belt(side * 1.2, 0.5, path));
  }
  return fuse(
    [...soft.map(([geometry, hex]): Smooth => [spin(geometry), hex]), ...belts],
    [...hard.map(([geometry, hex]): Part => [spin(geometry), hex]), ...moving]
  );
}

const TILT = 0.52;
export const RAIL = { tilt: TILT, y: 2.55, z: -1.3, length: 5 };

export function katyusha(): BufferGeometry {
  const hard: Part[] = [
    box(0.8, 0.22, 6.2, DARK, { y: 0.86, z: 0 }),
    profile(
      [
        [1.35, 1.0],
        [1.35, 1.72],
        [2.95, 1.6],
        [3.02, 1.0],
      ],
      1.05,
      GREEN
    ),
    box(0.9, 0.62, 0.05, 0x2b2f26, { y: 1.3, z: 3.03 }),
    profile(
      [
        [0.05, 1.0],
        [0.05, 2.3],
        [0.25, 2.42],
        [1.15, 2.38],
        [1.4, 1.72],
        [1.45, 1.0],
      ],
      1.86,
      GREEN
    ),
    box(1.6, 0.44, 0.04, 0x15191b, { y: 2.02, z: 1.32, rx: -0.36 }),
    box(2.0, 0.16, 3.4, GREEN, { y: 1.12, z: -1.75 }),
    box(1.5, 0.5, 1.4, 0x3d4332, { y: 1.46, z: -1.3 }),
  ];
  for (const side of [-1, 1]) {
    hard.push(
      box(0.03, 0.46, 0.62, 0x15191b, { x: side * 0.94, y: 1.98, z: 0.62 }),
      profile(
        [
          [1.5, 0.86],
          [1.75, 1.16],
          [2.35, 1.22],
          [2.85, 0.98],
          [3.0, 0.72],
          [2.9, 0.72],
          [2.75, 0.92],
          [2.35, 1.14],
          [1.8, 1.08],
          [1.55, 0.8],
        ],
        0.42,
        GREEN,
        { x: side * 0.86 }
      ),
      part(new SphereGeometry(0.13, 10, 8), 0x8d9088, {
        x: side * 0.62,
        y: 1.34,
        z: 3.02,
        sz: 0.7,
      }),
      box(0.08, 1.9, 0.08, STEEL, {
        x: side * 0.62,
        y: 2.3,
        z: -0.1,
        rx: -0.5,
      }),
      box(0.08, 0.9, 0.08, STEEL, { x: side * 0.62, y: 1.7, z: -2.6, rx: 0.3 })
    );
  }
  const c = Math.cos(TILT);
  const s = Math.sin(TILT);
  for (let i = 0; i < 8; i++)
    hard.push(
      box(0.055, 0.15, RAIL.length, STEEL, {
        x: (i - 3.5) * 0.24,
        y: RAIL.y,
        z: RAIL.z,
        rx: -TILT,
      })
    );
  for (const k of [-1.9, -0.6, 0.7, 2])
    hard.push(
      box(1.9, 0.09, 0.09, STEEL, {
        y: RAIL.y + k * s - 0.1 * c,
        z: RAIL.z + k * c + 0.1 * s,
      })
    );
  const moving: Part[] = [];
  for (const side of [-1, 1])
    for (const [z, x, w] of [
      [2.25, 0.86, 0.26],
      [-1.15, 0.86, 0.44],
      [-2.35, 0.86, 0.44],
    ] as const)
      moving.push(...wheelAt(side * x, 0.47, z, 0.47, w, 0x4b5140, RUBBER, 6));
  return fuse(
    [],
    [...hard.map(([geometry, hex]): Part => [spin(geometry), hex]), ...moving]
  );
}

export function rocket(): BufferGeometry {
  const hard: Part[] = [
    tube(0.066, 0.066, 0.95, ROCKET, { z: -0.1 }, 10),
    tube(0.066, 0.012, 0.36, 0x4a4438, { z: 0.55 }, 10),
  ];
  for (let i = 0; i < 4; i++)
    hard.push(
      box(0.3, 0.012, 0.22, ROCKET, {
        z: -0.52,
        rz: (i * Math.PI) / 2 + Math.PI / 4,
      })
    );
  return still([], hard);
}

export function fieldGun(): BufferGeometry {
  const hard: Part[] = [
    tube(0.075, 0.052, 2.7, 0x3a3f31, { y: 1.12, z: 1.35, rx: -0.2 }, 12),
    tube(0.1, 0.09, 0.32, 0x3a3f31, { y: 1.41, z: 2.76, rx: -0.2 }, 10),
    box(0.22, 0.26, 1.1, GREEN, { y: 0.98, z: 0.15, rx: -0.2 }),
    box(1.5, 0.78, 0.04, GREEN, { y: 1.06, z: 0.42, rx: -0.16 }),
    box(1.24, 0.3, 0.04, GREEN, { y: 1.55, z: 0.26, rx: -0.42 }),
    rod(0.05, 1.4, DARK, { y: 0.52, rz: Math.PI / 2, z: 0.1 }, 8),
  ];
  for (const side of [-1, 1])
    hard.push(
      box(0.11, 0.12, 2.7, GREEN, {
        x: side * 0.62,
        y: 0.32,
        z: -1.35,
        rx: 0.08,
        ry: -side * 0.34,
      }),
      box(0.3, 0.32, 0.08, STEEL, { x: side * 1.06, y: 0.14, z: -2.62 }),
      ...wheelAt(side * 0.74, 0.44, 0.1, 0.44, 0.2, 0x4b5140, RUBBER, 6)
    );
  return fuse(
    [],
    hard.map(([geometry, hex]): Part => [
      geometry.getAttribute("aSpin") ? geometry : spin(geometry),
      hex,
    ])
  );
}

export function longboat(): BufferGeometry {
  const hull = loft(
    [
      { z: -3.7, w: 0.55, h: 0.42, y: 0.12, square: 2.6 },
      { z: -2.9, w: 0.95, h: 0.62, y: 0.02, square: 2.8 },
      { z: -0.6, w: 1.16, h: 0.72, y: -0.06, square: 2.8 },
      { z: 1.6, w: 1.02, h: 0.68, y: -0.02, square: 2.6 },
      { z: 3.1, w: 0.56, h: 0.56, y: 0.16, square: 2.3 },
      { z: 3.9, w: 0.08, h: 0.36, y: 0.38 },
    ],
    20
  );
  const spot = hull.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < spot.count; i++) {
    const z = spot.getZ(i);
    const rim = 0.42 + 0.012 * z * z;
    if (spot.getY(i) > 0.1) spot.setY(i, rim);
    else if (spot.getY(i) > -0.02) spot.setY(i, rim * 0.8);
  }
  hull.computeVertexNormals();
  const hard: Part[] = [box(1.5, 0.04, 5, 0x2f271e, { y: 0.44, z: -0.5 })];
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const z = -3.1 + i * 0.98;
      const w = [0.86, 1.02, 1.14, 1.14, 1.08, 0.9, 0.52][i]!;
      const next = [0.96, 1.1, 1.16, 1.12, 1.0, 0.72, 0.2][i]!;
      hard.push(
        box(0.1, 0.16, 1.04, PLANK, {
          x: (side * (w + next)) / 2,
          y: 0.5 + 0.012 * z * z,
          z: z + 0.2,
          ry: side * Math.atan2(next - w, 1),
        })
      );
    }
  for (const z of [-2.4, -1.2, 0, 1.2, 2.2])
    hard.push(box(1.9 - Math.abs(z) * 0.16, 0.06, 0.26, PLANK, { y: 0.52, z }));
  return still([[hull, 0x463a2d]], hard);
}

export function oar(): BufferGeometry {
  return still(
    [],
    [
      rod(0.03, 3.4, PLANK, { rz: Math.PI / 2 }, 6),
      box(0.7, 0.03, 0.17, PLANK, { x: 1.9 }),
    ]
  );
}

export function sled(): BufferGeometry {
  const hard: Part[] = [];
  for (const side of [-1, 1])
    hard.push(
      box(0.045, 0.05, 1.05, PLANK, { x: side * 0.22, y: 0.025 }),
      box(0.045, 0.05, 0.24, PLANK, {
        x: side * 0.22,
        y: 0.09,
        z: 0.61,
        rx: -0.7,
      }),
      box(0.035, 0.16, 0.035, PLANK, { x: side * 0.22, y: 0.12, z: 0.3 }),
      box(0.035, 0.16, 0.035, PLANK, { x: side * 0.22, y: 0.12, z: -0.36 })
    );
  for (let i = 0; i < 4; i++)
    hard.push(box(0.09, 0.025, 1, PLANK, { x: -0.18 + i * 0.12, y: 0.21 }));
  return still(
    [
      [
        new SphereGeometry(0.2, 12, 8)
          .scale(1.05, 0.62, 0.9)
          .translate(0, 0.33, -0.36),
        0x6d665a,
      ],
    ],
    hard
  );
}

export function floe(seed: number): BufferGeometry {
  const mason = new Mason();
  const n = 11;
  const ring = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = 0.7 + 0.42 * Math.abs(Math.sin(i * 2.3 + seed * 1.7));
    return [Math.cos(a) * r * 1.25, Math.sin(a) * r] as const;
  });
  ring.forEach(([x, z], i) => {
    const [u, v] = ring[(i + 1) % n]!;
    mason.quad(
      [u * 0.97, -0.1, v * 0.97],
      [x * 0.97, -0.1, z * 0.97],
      [x, 0.035, z],
      [u, 0.035, v],
      0x55707c,
      0xa9bcc6
    );
    mason.quad(
      [u, 0.035, v],
      [x, 0.035, z],
      [x * 0.88, 0.065, z * 0.88],
      [u * 0.88, 0.065, v * 0.88],
      0xb9c6cd
    );
    mason.quad(
      [u * 0.88, 0.065, v * 0.88],
      [x * 0.88, 0.065, z * 0.88],
      [0, 0.05, 0],
      [0, 0.05, 0],
      0xc4ced4
    );
  });
  return still([[mason.build(), 0xffffff]], []);
}

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export class Convoy {
  readonly mesh: InstancedMesh;
  readonly uniforms;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number,
    { lime = 0, frost = 0.8 } = {}
  ) {
    this.uniforms = {
      uLime: { value: lime },
      uFrost: { value: frost },
      uRun: { value: 0 },
      ...LAMPS,
    };
    const vertexHead = /* glsl */ `
attribute vec3 aSpin;
uniform float uRun;
varying vec3 vBody;
varying vec2 vBelt;
vec2 rolled(vec2 p, bool free) {
  if (aSpin.z <= 0.0) return p;
  vec2 hub = free ? vec2(0.0) : aSpin.xy;
  float a = uRun / aSpin.z;
  vec2 d = p - hub;
  return hub + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a));
}`;
    const vertex = /* glsl */ `
vBody = position;
vBelt = vec2(aSpin.x, aSpin.z);
transformed.yz = rolled(transformed.yz, false);`;
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "convoy",
        uniforms: this.uniforms,
        vertexHead,
        vertex,
        normal: "objectNormal.yz = rolled(objectNormal.yz, true);",
        fragmentHead:
          "varying vec3 vBody;\nvarying vec2 vBelt;\nuniform float uRun;\nuniform float uLime;\nuniform float uFrost;\n" +
          LAMP_HEAD,
        light: LAMP_GLSL,
        color: /* glsl */ `
{
  float wide = length(fwidth(vBody));
  vec4 a = textureLod(tNoise, vBody * vec3(0.23, 0.31, 0.19) + 0.2, 0.0);
  vec4 b = textureLod(tNoise, vBody * vec3(0.9, 0.5, 1.1), 0.0);
  float worn = smoothstep(0.52, 0.66, a.r * 0.6 + b.r * 0.44);
  vec3 lime = vec3(0.5, 0.53, 0.55) * (0.72 + 0.5 * b.b);
  float paint = step(0.035, diffuseColor.g) * step(diffuseColor.r, diffuseColor.g * 1.02);
  diffuseColor.rgb = mix(diffuseColor.rgb, lime, uLime * (1.0 - worn * 0.85) * paint);
  diffuseColor.rgb *= 0.72 + 0.46 * b.b;
  if (vBelt.y < -0.5) {
    float link = abs(fract((vBelt.x + uRun) / 0.172) - 0.5);
    diffuseColor.rgb *= mix(1.0, 0.3 + 1.1 * smoothstep(0.49, 0.36, link), smoothstep(0.12, 0.03, wide));
  }
}`,
        emissive: FROST_GLSL,
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "convoy",
      uniforms: this.uniforms,
      vertexHead,
      vertex,
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch = 0,
    roll = 0,
    size = 1
  ) {
    if (this.used >= this.count) return;
    rotation.copy(aim(yaw, pitch, roll));
    this.mesh.setMatrixAt(
      this.used++,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
