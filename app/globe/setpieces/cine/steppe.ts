import {
  type BufferGeometry,
  CylinderGeometry,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
} from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { still } from "./convoy";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import { bone } from "./monuments";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import type { Smooth } from "./superfort";

export function tussock(seed: number, blades = 26): BufferGeometry {
  const mason = new Mason();
  for (let i = 0; i < blades; i++) {
    const a = noise(seed * 7 + i) * 6.28;
    const r = 0.16 * noise(seed * 3 + i * 5);
    const lean = 0.1 + 0.34 * noise(seed + i * 9);
    const tall = 0.22 + 0.42 * noise(seed * 5 + i * 3);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const c = Math.cos(a + 1.57) * 0.011;
    const s = Math.sin(a + 1.57) * 0.011;
    const mid: P3 = [
      x + Math.cos(a) * lean * 0.35,
      tall * 0.62,
      z + Math.sin(a) * lean * 0.35,
    ];
    const tip: P3 = [x + Math.cos(a) * lean, tall, z + Math.sin(a) * lean];
    const hue = noise(i + seed) > 0.4 ? 0x6b5d42 : 0x544a38;
    const strips: [P3, P3, P3, P3][] = [
      [
        [x - c, -0.05, z - s],
        [x + c, -0.05, z + s],
        [mid[0] + c, mid[1], mid[2] + s],
        [mid[0] - c, mid[1], mid[2] - s],
      ],
      [
        [mid[0] - c, mid[1], mid[2] - s],
        [mid[0] + c, mid[1], mid[2] + s],
        tip,
        tip,
      ],
    ];
    for (const [p, q, n, m] of strips) {
      mason.quad(p, q, n, m, hue);
      mason.quad(q, p, m, n, hue);
    }
  }
  return still([[mason.build(), 0xffffff]]);
}

export function birch(seed: number): BufferGeometry {
  const soft: Smooth[] = [];
  const top = 9 + 3 * noise(seed);
  const bend = (noise(seed + 2) - 0.5) * 1.2;
  soft.push([
    bone(
      [
        [0, -0.2, 0, 0.15],
        [bend * 0.2, top * 0.35, 0.1, 0.12],
        [bend * 0.7, top * 0.7, 0, 0.075],
        [bend, top, -0.1, 0.015],
      ],
      7,
      3
    ),
    0xaaa79e,
  ]);
  for (let i = 0; i < 22; i++) {
    const u = 0.26 + 0.7 * noise(seed * 3 + i);
    const a = i * 2.4 + seed;
    const long = (1 - u) * 4.2 + 0.7;
    const x = bend * u ** 1.6;
    const y = top * u;
    const dx = Math.cos(a) * long;
    const dz = Math.sin(a) * long;
    soft.push([
      bone(
        [
          [x, y, 0, 0.045 * (1.25 - u)],
          [x + dx * 0.45, y + long * 0.52, dz * 0.45, 0.026 * (1.25 - u)],
          [x + dx * 0.85, y + long * 0.62, dz * 0.85, 0.013],
          [x + dx * 1.02, y + long * 0.3, dz * 1.02, 0.006],
        ],
        4,
        2
      ),
      0x3d3630,
    ]);
    for (let k = 0; k < 3; k++) {
      const f = 0.45 + k * 0.22;
      const b = a + (k - 1) * 0.9;
      const px = x + dx * f;
      const pz = dz * f;
      soft.push([
        bone(
          [
            [px, y + long * 0.55, pz, 0.011],
            [
              px + Math.cos(b) * 0.5,
              y + long * 0.6,
              pz + Math.sin(b) * 0.5,
              0.008,
            ],
            [
              px + Math.cos(b) * 0.8,
              y + long * 0.4 - 0.3,
              pz + Math.sin(b) * 0.8,
              0.004,
            ],
          ],
          3,
          2
        ),
        0x3d3630,
      ]);
    }
  }
  return still(soft);
}

export function stack(): BufferGeometry {
  return still(
    [],
    [
      rod(2.4, 46, 0x6b4a3a, { y: 23 }, 16, 1.5),
      rod(1.75, 1.6, 0x54392d, { y: 45.4 }, 16),
      box(9, 5, 14, 0x55453b, { y: 2.5, x: 5 }),
    ]
  );
}

export function lamp(): BufferGeometry {
  return still(
    [],
    [
      rod(0.05, 4.2, 0x23272a, { y: 2.1 }, 8, 0.035),
      rod(0.11, 0.5, 0x23272a, { y: 0.25 }, 10),
      box(0.34, 0.1, 0.34, 0x23272a, { y: 4.42 }),
      part(new CylinderGeometry(0.13, 0.09, 0.3, 10), 0xe9e2cf, { y: 4.22 }),
    ]
  );
}

export function tram(): BufferGeometry {
  const hard: Part[] = [
    box(2.2, 0.22, 9.2, 0x2a2521, { y: 0.72 }),
    box(2.1, 0.9, 9, 0x59382c, { y: 1.26 }),
    box(1.6, 0.4, 2.4, 0x1c1a18, { y: 0.42, z: 2.6 }),
    box(1.6, 0.4, 2.4, 0x1c1a18, { y: 0.42, z: -2.6 }),
    box(2.1, 0.12, 5.2, 0x33241d, { y: 2.74, z: -1.8, rx: 0.02 }),
    box(2, 0.1, 3.4, 0x33241d, { y: 2.2, z: 2.6, rx: 0.36 }),
  ];
  for (const side of [-1, 1])
    for (let i = 0; i <= 8; i++)
      if (noise(i + side * 9) > 0.18)
        hard.push(
          box(0.07, 1.1, 0.14, 0x33241d, {
            x: side * 1.02,
            y: 2.2,
            z: -4.4 + i * 1.1,
          })
        );
  return still([], hard);
}

export function rubble(seed: number): BufferGeometry {
  const mason = new Mason();
  const wide = 2.2 + 2.6 * noise(seed);
  const high = 0.7 + 1.1 * noise(seed * 3);
  const lift = (x: number, z: number) => {
    const r = Math.hypot(x / wide, z / (wide * 0.75));
    return Math.max(
      -0.1,
      high * (1 - r * r) + 0.4 * (noise(x * 2.1 + z * 3.7 + seed) - 0.5)
    );
  };
  const n = 9;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const at = (a: number, b: number): P3 => {
        const x = ((a / n) * 2 - 1) * wide * 1.1;
        const z = ((b / n) * 2 - 1) * wide * 0.85;
        return [x, lift(x, z), z];
      };
      mason.quad(
        at(i, j + 1),
        at(i + 1, j + 1),
        at(i + 1, j),
        at(i, j),
        0x4a4139
      );
    }
  for (let i = 0; i < 44; i++) {
    const rnd = (k: number) => noise(seed * 11 + i * 3.7 + k * 1.31);
    const x = (rnd(1) - 0.5) * 2.3 * wide;
    const z = (rnd(2) - 0.5) * 1.8 * wide;
    const beam = rnd(3) > 0.86;
    const s = beam ? 0.14 : 0.12 + 0.5 * rnd(4) ** 2.4;
    const long = beam ? 1.4 + 1.8 * rnd(5) : s * (0.6 + 0.9 * rnd(5));
    const a = rnd(6) * 6.28;
    const tilt = (rnd(7) - 0.5) * (beam ? 1.1 : 1.6);
    const y = Math.max(0, lift(x, z)) + s * 0.15;
    const corner = (u: number, v: number, k: number): P3 => {
      const lx = u * long * Math.cos(tilt) - k * s * Math.sin(tilt);
      const ly = u * long * Math.sin(tilt) + k * s * Math.cos(tilt);
      return [
        x + lx * Math.cos(a) - v * s * Math.sin(a),
        y + ly,
        z + lx * Math.sin(a) + v * s * Math.cos(a),
      ];
    };
    const taper = 0.7 + 0.3 * rnd(8);
    mason.hex(
      [
        corner(1, -0.5, -0.4),
        corner(-1, -0.5, -0.4),
        corner(-1, 0.5, -0.4),
        corner(1, 0.5, -0.4),
        corner(taper, -0.5 * taper, 0.4),
        corner(-taper, -0.45, 0.4),
        corner(-1, 0.5 * taper, 0.5),
        corner(taper, 0.4, 0.3),
      ],
      beam ? 0x2a221b : rnd(9) > 0.6 ? 0x54443a : 0x5f5b54
    );
  }
  return still([[mason.build(), 0xffffff]]);
}

export function wallSlab(seed: number): BufferGeometry {
  const mason = new Mason();
  const cols = 5;
  const rows = 5;
  const w = 2.9;
  const h = 2.5;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      if (i % 2 === 1 && j % 2 === 1) continue;
      if (j === rows - 1 && noise(seed + i * 3) > 0.45) continue;
      const x0 = (i - cols / 2) * w;
      const y0 = j * h;
      const cut = j === rows - 1 ? 0.6 + noise(seed + i) : 1;
      mason.hex(
        [
          [x0, y0, -0.3],
          [x0 + w, y0, -0.3],
          [x0 + w, y0, 0.3],
          [x0, y0, 0.3],
          [x0, y0 + h * cut, -0.3],
          [x0 + w, y0 + h, -0.3],
          [x0 + w, y0 + h, 0.3],
          [x0, y0 + h * cut, 0.3],
        ],
        0x8a7a66
      );
    }
  return still([[mason.build(), 0xffffff]]);
}

export function bluff(length: number, high: number): BufferGeometry {
  const mason = new Mason();
  const cols = 110;
  const rows = 8;
  const spot = (i: number, j: number): P3 => {
    const v = Math.min(1, j / (rows - 1));
    const x = (i / cols - 0.5) * length;
    const jag =
      9 * noise(i * 1.7 + j * 3.1) + 14 * Math.sin(i * 0.37) * (1 - v);
    if (j === rows) return [x, high, -900];
    return [
      x,
      j === rows - 1
        ? high
        : -1 + (high + 1) * v ** 1.25 + (j ? 2.4 * noise(i + j * 7) : 0),
      -v * 62 + (j === 0 ? 0 : jag),
    ];
  };
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      mason.quad(
        spot(i, j),
        spot(i + 1, j),
        spot(i + 1, j + 1),
        spot(i, j + 1),
        j % 2 ? 0x3a332c : 0x463e36,
        0x4a433b
      );
  return still([[mason.build(), 0xffffff]]);
}

export function iceSheet(stage: CineStage, wide: number, long: number): Mesh {
  const mesh = new Mesh(
    new PlaneGeometry(wide, long).rotateX(-Math.PI / 2),
    lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
      key: "ice-sheet",
      color: /* glsl */ `
{
  vec2 p = vCine.xz;
  vec4 a = textureLod(tNoise, vec3(p * vec2(1.7, 0.55), 0.4), 0.0);
  vec4 b = textureLod(tNoise, vec3(p * vec2(9.0, 4.0) + a.ba * 0.5, 0.2), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 31.0, 0.7), 0.0);
  float open = smoothstep(0.6, 0.66, a.r * 0.62 + b.r * 0.36 + (c.r - 0.5) * 0.12);
  float crack = smoothstep(0.03, 0.0, abs(b.b - 0.5)) * 0.5;
  vec3 ice = vec3(0.6, 0.65, 0.7) * (0.8 + 0.3 * c.b + 0.15 * b.r);
  diffuseColor.rgb = mix(ice, vec3(0.055, 0.075, 0.09), max(open, crack));
}`,
    })
  );
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
  return mesh;
}
