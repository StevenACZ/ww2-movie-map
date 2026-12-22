import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import {
  ball,
  box,
  model,
  type Part,
  part,
  plan,
  profile,
  rod,
  tube,
  wheel,
} from "../../arsenal/parts";
import { lit } from "./env";
import { strut } from "./fleet";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

type P = [number, number, number];

export const DECK = 30.5;
const STEEL = 0x6d6a63;
const DARK = 0x4b4a46;
const OAK = 0x7a6042;
const TIN = 0x8d9291;
const OLIVE = 0x4c4d36;

function half(y: number) {
  return 3.3 - (1.2 * y) / DECK;
}

export function tower(): BufferGeometry {
  const parts: Part[] = [];
  const bays = 9;
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const at = (i: number, y: number): P => [
    corners[i % 4]![0] * half(y),
    y,
    corners[i % 4]![1] * half(y),
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(strut(at(i, 0), at(i, DECK), 0.105, STEEL, 6));
    parts.push(
      box(1.3, 0.7, 1.3, 0x99917f, {
        x: at(i, 0)[0],
        y: 0.2,
        z: at(i, 0)[2],
      })
    );
    for (let b = 0; b < bays; b++) {
      const y0 = (b / bays) * DECK;
      const y1 = ((b + 1) / bays) * DECK;
      if (b || i !== 2) {
        parts.push(strut(at(i, y0), at(i + 1, y1), 0.042, STEEL, 4));
        parts.push(strut(at(i + 1, y0), at(i, y1), 0.042, STEEL, 4));
      }
      parts.push(strut(at(i, y1), at(i + 1, y1), 0.062, STEEL, 4));
    }
  }
  const lx = half(0) + 0.35;
  for (const s of [-0.24, 0.24])
    parts.push(
      strut([lx, 0, s], [half(DECK) + 0.35, DECK + 1, s], 0.03, DARK, 4)
    );
  for (let y = 0.4; y < DECK; y += 0.36) {
    const x = half(y) + 0.35;
    parts.push(box(0.03, 0.03, 0.48, DARK, { x, y }));
  }
  for (const y of [DECK / 3, (DECK * 2) / 3])
    parts.push(
      box(half(y) * 0.7, 0.08, half(y) * 1.7, OAK, { x: half(y) * 0.62, y })
    );
  return model(parts);
}

export function cabin(): BufferGeometry {
  const parts: Part[] = [];
  const w = 2.3;
  for (let i = 0; i < 16; i++) {
    const z = -w - 0.25 + ((i + 0.5) / 16) * (w * 2 + 0.5);
    if (Math.abs(z) < 0.95) {
      parts.push(
        box(1.35, 0.1, 0.29, i % 2 ? OAK : 0x6b5338, {
          x: 1.85,
          y: DECK + 0.06,
          z,
        }),
        box(1.35, 0.1, 0.29, i % 2 ? OAK : 0x6b5338, {
          x: -1.85,
          y: DECK + 0.06,
          z,
        })
      );
    } else
      parts.push(
        box(w * 2 + 0.5, 0.1, 0.29, i % 2 ? OAK : 0x6b5338, {
          y: DECK + 0.06,
          z,
        })
      );
  }
  const rib = (x: number, z: number, along: "x" | "z", h: number) => {
    const n = 34;
    for (let i = 0; i < n; i++) {
      const u = -w + ((i + 0.5) / n) * w * 2;
      parts.push(
        part(
          new CylinderGeometry(0.042, 0.042, h, 5, 1, true),
          i % 3 ? TIN : 0x7d8280,
          {
            x: along === "x" ? u : x,
            y: DECK + 0.1 + h / 2,
            z: along === "x" ? z : u,
            sx: along === "x" ? 1.62 : 1,
            sz: along === "x" ? 1 : 1.62,
          }
        )
      );
    }
  };
  rib(0, -w, "x", 2.7);
  rib(0, w, "x", 2.7);
  rib(w, 0, "z", 2.7);
  for (const [x, z] of [
    [-w, -w],
    [w, -w],
    [w, w],
    [-w, w],
  ] as const)
    parts.push(box(0.12, 2.8, 0.12, OAK, { x, y: DECK + 1.4, z }));
  parts.push(
    box(w * 2 + 0.7, 0.07, w * 2 + 0.6, 0x737876, {
      y: DECK + 2.86,
      rz: 0.05,
    }),
    box(0.14, 0.18, w * 2, OAK, { x: -w, y: DECK + 2.65 }),
    box(0.16, 0.2, w * 2 + 0.4, DARK, { y: DECK + 2.6 })
  );
  return model(parts);
}

function onBall(lat: number, lon: number, r: number): P {
  return [
    Math.cos(lat) * Math.sin(lon) * r,
    Math.sin(lat) * r,
    Math.cos(lat) * Math.cos(lon) * r,
  ];
}

export function lenses() {
  const list: [number, number][] = [[Math.PI / 2, 0]];
  for (const [lat, count, turn] of [
    [0.93, 5, 0],
    [0.48, 5, 0.63],
    [0.12, 5, 0],
    [-0.12, 5, 0.63],
    [-0.48, 5, 0],
    [-0.93, 5, 0.63],
  ] as const)
    for (let i = 0; i < count; i++)
      list.push([lat, turn + (i / count) * Math.PI * 2]);
  list.push([-Math.PI / 2, 0]);
  return list;
}

export function gadget(wired: boolean): BufferGeometry {
  const R = 0.76;
  const soft: Smooth[] = [[new SphereGeometry(R, 56, 40), 0x8f8a7c]];
  const hard: Part[] = [];
  const seam = (tilt: number, turn: number, r = 0.022) =>
    hard.push(
      part(
        new CylinderGeometry(R + 0.022, R + 0.022, r * 3.4, 56, 1, true),
        0x716c60,
        { rx: tilt, ry: turn }
      )
    );
  seam(0, 0, 0.034);
  for (const lat of [0.72, -0.72])
    hard.push(
      part(
        new CylinderGeometry(
          Math.cos(lat + 0.03 * Math.sign(lat)) * (R + 0.024),
          Math.cos(lat - 0.03 * Math.sign(lat)) * (R + 0.024),
          0.05,
          48,
          1,
          true
        ),
        0x716c60,
        { y: Math.sin(lat) * (R + 0.012) }
      )
    );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    for (const y of [-0.045, 0.045])
      hard.push(
        box(0.026, 0.026, 0.03, 0x3e3c38, {
          x: Math.sin(a) * (R + 0.032),
          y,
          z: Math.cos(a) * (R + 0.032),
          ry: a,
        })
      );
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    for (let k = 0; k < 7; k++) {
      const lat = -0.62 + (k / 6) * 1.24;
      const p = onBall(lat, a, R + 0.008);
      hard.push(
        box(0.05, 0.07, 0.02, 0x6d685d, {
          x: p[0],
          y: p[1],
          z: p[2],
          ry: a,
        })
      );
    }
  }
  for (const [k, [lat, lon]] of lenses().entries()) {
    const a = onBall(lat, lon, R - 0.01);
    const b = onBall(lat, lon, R + (wired ? 0.1 : 0.035));
    hard.push(
      strut(a, b, wired ? 0.05 : 0.062, wired ? 0x2e2d2b : 0xb9ae90, 9)
    );
    if (!wired) continue;
    const c = onBall(lat, lon, R + 0.135);
    hard.push(strut(b, c, 0.03, 0xa8873f, 7));
    const side = noise(k * 3.3) > 0.5 ? 1 : -1;
    const box0: P = [side * 0.24, 0.5 - 0.2 * noise(k), 0.86];
    const mid = onBall(
      lat * 0.55 + 0.22,
      lon + (Math.sin(-lon) * 0.42 + side * 0.1),
      R + 0.2 + noise(k * 7) * 0.12
    );
    const curve = new CatmullRomCurve3(
      [c, onBall(lat + 0.06, lon, R + 0.24), mid, box0].map(
        (p) => new Vector3(...p)
      )
    );
    soft.push([
      new TubeGeometry(curve, 18, 0.0105, 5),
      k % 4 ? 0x24231f : 0x6b5a34,
    ]);
  }
  if (wired) {
    for (const side of [-1, 1]) {
      hard.push(
        box(0.34, 0.46, 0.24, 0x777a72, { x: side * 0.24, y: 0.36, z: 0.9 }),
        box(0.36, 0.03, 0.26, 0x55574f, { x: side * 0.24, y: 0.6, z: 0.9 }),
        rod(0.035, 0.06, 0xa8873f, { x: side * 0.17, y: 0.64, z: 0.94 }, 8),
        rod(0.035, 0.06, 0xa8873f, { x: side * 0.31, y: 0.64, z: 0.94 }, 8)
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      hard.push(
        strut(
          [Math.sin(a) * 0.6, -0.5, Math.cos(a) * 0.6],
          [Math.sin(a) * 1.05, -1.02, Math.cos(a) * 1.05],
          0.05,
          DARK,
          6
        )
      );
    }
    hard.push(
      part(new CylinderGeometry(0.72, 0.72, 0.1, 30, 1, true), DARK, {
        y: -0.46,
      })
    );
  } else {
    hard.push(
      strut([0, R, 0], [0, R + 0.34, 0], 0.03, 0x2b2a28, 7),
      ball(0.075, 0x2b2a28, { y: R + 0.4 }, 10)
    );
    for (const a of [0.5, 2.6, 4.7])
      hard.push(
        strut(onBall(0.62, a, R + 0.01), [0, R + 0.36, 0], 0.014, 0x4a4338, 4)
      );
  }
  return fuse(soft, hard);
}

export function jib(): BufferGeometry {
  return model([
    box(0.18, 0.24, 5.2, DARK, { y: DECK + 2.75 }),
    rod(0.2, 0.12, 0x3a3936, { y: DECK + 2.42, rx: Math.PI / 2 }, 14),
    box(1.3, 0.9, 0.9, 0x5e604c, { x: 5.6, y: 0.75, z: 2.2 }),
    rod(0.32, 0.8, 0x3a3936, { x: 5.0, y: 0.8, z: 2.2, rx: Math.PI / 2 }, 14),
    rod(0.05, 1.1, 0x2d2c2a, { x: 5.9, y: 1.7, z: 2.2 }, 7),
  ]);
}

export function rope(): BufferGeometry {
  return model([rod(0.016, 1, 0x35332e, { y: 0.5 }, 5)]);
}

export function mattresses(): BufferGeometry {
  const parts: Part[] = [];
  const ticks = [0xd8d2c2, 0xc9c6bd, 0xbfc4c8, 0xd2c5ab];
  for (let i = 0; i < 34; i++) {
    const layer = Math.floor(i / 6);
    const a = noise(i * 3.1) * 0.5 + (layer % 2 ? Math.PI / 2 : 0);
    const x = ((i % 3) - 1) * 1.05 + (noise(i * 5) - 0.5) * 0.4;
    const z =
      ((Math.floor(i / 3) % 2) - 0.5) * 1.9 + (noise(i * 9) - 0.5) * 0.4;
    const at = {
      x,
      y: 0.14 + layer * 0.23,
      z,
      ry: a,
      rz: (noise(i) - 0.5) * 0.14,
      rx: (noise(i * 2.3) - 0.5) * 0.14,
    };
    parts.push(box(0.95, 0.2, 1.9, ticks[i % 4]!, at));
    for (const s of [-0.3, -0.1, 0.1, 0.3])
      parts.push(
        part(box(0.028, 0.206, 1.905, 0x5c6f86, { x: s })[0], 0x65778c, at)
      );
  }
  return model(parts);
}

export function chair(): BufferGeometry {
  const wood = 0x6f4f31;
  const parts: Part[] = [];
  for (const s of [-0.2, 0.2])
    parts.push(
      strut([s, 0, 0.24], [s, 0.92, -0.26], 0.017, wood, 5),
      strut([s * 0.86, 0, -0.26], [s * 0.86, 0.46, 0.2], 0.017, wood, 5)
    );
  for (let i = 0; i < 5; i++)
    parts.push(box(0.4, 0.018, 0.066, wood, { y: 0.46, z: -0.16 + i * 0.082 }));
  parts.push(
    box(0.4, 0.09, 0.016, wood, { y: 0.86, z: -0.235 }),
    box(0.4, 0.09, 0.016, wood, { y: 0.72, z: -0.165 })
  );
  return model(parts);
}

export function bulb(): BufferGeometry {
  return model([ball(0.034, 0xffffff, { sy: 1.25 }, 12)]);
}

export function flex(): BufferGeometry {
  return model([
    rod(0.006, 0.55, 0x24231f, { y: 0.36 }, 4),
    rod(0.018, 0.06, 0x2a2826, { y: 0.07 }, 8),
  ]);
}

export function bunker(): BufferGeometry {
  const wood = 0x75614a;
  const parts: Part[] = [
    plan(
      [
        [-9, -4.5],
        [9, -4.5],
        [11, 1],
        [6.2, 5.8],
        [-6.2, 5.8],
        [-11, 1],
      ],
      0.35,
      0x8d765b
    ),
    profile(
      [
        [-6.4, 0],
        [-3.1, 2.3],
        [-1.6, 3.05],
        [2.2, 3.05],
        [2.6, 2.6],
        [2.6, 0],
      ],
      11.5,
      0x927a5d
    ),
    box(9.2, 2.5, 0.35, 0x948c7d, { y: 1.25, z: 2.72 }),
    box(1.25, 2.05, 0.3, 0x201c18, { x: -2.2, y: 1.03, z: 2.86 }),
    box(9.7, 0.22, 1.7, wood, { y: 2.62, z: 3.3 }),
    box(1.5, 0.12, 0.2, wood, { x: -2.2, y: 2.14, z: 2.95 }),
  ];
  for (let i = 0; i < 6; i++)
    parts.push(rod(0.11, 2.6, wood, { x: -4.6 + i * 1.84, y: 1.3, z: 4 }, 7));
  for (let i = 0; i < 24; i++)
    parts.push(
      box(0.62, 0.2, 0.34, i % 3 ? 0x8c7f62 : 0x9b8d6e, {
        x: -4.6 + (i % 8) * 0.7 + (Math.floor(i / 8) % 2) * 0.3 + 3.4,
        y: 0.1 + Math.floor(i / 8) * 0.19,
        z: 5.1 + (noise(i) - 0.5) * 0.07,
        ry: (noise(i * 3) - 0.5) * 0.2,
      })
    );
  parts.push(
    rod(0.06, 6.5, wood, { x: 4.4, y: 3.2, z: 3.1 }, 6),
    part(new CylinderGeometry(0.34, 0.09, 0.62, 12, 1, true), 0x8a8d8c, {
      x: 4.4,
      y: 6.1,
      z: 3.45,
      rx: Math.PI / 2,
    }),
    part(new CylinderGeometry(0.34, 0.09, 0.62, 12, 1, true), 0x8a8d8c, {
      x: 4.75,
      y: 6.1,
      z: 3.0,
      rx: Math.PI / 2,
      ry: 1.4,
    })
  );
  return model(parts);
}

export function searchlight(): BufferGeometry {
  return model([
    box(1.5, 0.22, 2.4, OLIVE, { y: 0.72 }),
    ...[-1, 1].flatMap((x) =>
      [-0.8, 0.8].map((z) =>
        wheel(0.42, 0.2, 0x1b1a18, { x: x * 0.86, y: 0.42, z })
      )
    ),
    strut([-0.95, 0.8, 0], [-0.95, 2.1, 0], 0.07, OLIVE, 6),
    strut([0.95, 0.8, 0], [0.95, 2.1, 0], 0.07, OLIVE, 6),
    tube(0.7, 0.8, 0.85, OLIVE, { y: 2.1, z: 0.1, rx: -0.16 }, 24),
    tube(0.74, 0.74, 0.04, 0xf4f1e4, { y: 2.18, z: 0.54, rx: -0.16 }, 24),
  ]);
}

export function jeep(): BufferGeometry {
  const parts: Part[] = [
    box(1.45, 0.42, 3.1, OLIVE, { y: 0.72 }),
    box(1.3, 0.34, 1.05, OLIVE, { y: 0.98, z: 1.02 }),
    box(1.4, 0.05, 0.05, OLIVE, { y: 1.62, z: 0.44 }),
    box(1.36, 0.42, 0.02, 0x93a3a4, { y: 1.38, z: 0.44 }),
    box(0.5, 0.5, 0.12, 0x5b5a43, { x: -0.36, y: 1.08, z: -0.36 }),
    box(0.5, 0.5, 0.12, 0x5b5a43, { x: 0.36, y: 1.08, z: -0.36 }),
    box(1.5, 0.12, 0.14, 0x3a3b2b, { y: 0.55, z: 1.66 }),
    wheel(0.34, 0.2, 0x1b1a18, { x: 0, y: 0.95, z: -1.68, ry: Math.PI / 2 }),
  ];
  for (const x of [-0.66, 0.66])
    for (const z of [-1.05, 1.1]) {
      parts.push(wheel(0.37, 0.2, 0x1b1a18, { x, y: 0.37, z }));
      parts.push(box(0.26, 0.05, 0.9, OLIVE, { x, y: 0.84, z }));
    }
  for (const x of [-0.42, 0.42])
    parts.push(tube(0.1, 0.1, 0.05, 0xe8e2c8, { x, y: 0.98, z: 1.56 }, 10));
  return model(parts);
}

function rubble(seed: number) {
  const geometry = new IcosahedronGeometry(0.5, 1);
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const key =
      Math.round(at.getX(i) * 30) * 3 +
      Math.round(at.getY(i) * 30) * 7 +
      Math.round(at.getZ(i) * 30) * 13;
    const k = 0.74 + 0.46 * noise(seed * 5.3 + key);
    at.setXYZ(i, at.getX(i) * k, at.getY(i) * k, at.getZ(i) * k);
  }
  return geometry;
}

export function obelisk(): BufferGeometry {
  const parts: Part[] = [];
  const tones = [0x3a322d, 0x4a3f38, 0x2f2926, 0x554840, 0x413833];
  let k = 0;
  for (let y = 0; y < 3.55; y += 0.17) {
    const half = 0.98 - (y / 3.7) * 0.52;
    const n = Math.max(3, Math.round((half * 2) / 0.27));
    for (let side = 0; side < 4; side++)
      for (let i = 0; i < n; i++) {
        const u = -half + ((i + 0.5) / n) * half * 2;
        const [x, z] = [
          [u, half],
          [half, u],
          [u, -half],
          [-half, u],
        ][side]!;
        const s = 0.7 + noise(k * 3.7) * 0.75;
        const wide = ((half * 2) / n) * 1.25;
        parts.push(
          part(rubble(k), tones[Math.floor(noise(k * 9.1) * 5)]!, {
            x: x! * 0.94 + (noise(k * 2.3) - 0.5) * 0.09,
            y: y + 0.1 + (noise(k * 4.1) - 0.5) * 0.1,
            z: z! * 0.94 + (noise(k * 6.7) - 0.5) * 0.09,
            sx: wide * s,
            sy: 0.23 * (0.75 + noise(k * 8.3) * 0.7),
            sz: wide * (0.8 + noise(k * 5.9) * 0.5),
            rz: (noise(k * 1.9) - 0.5) * 0.5,
            ry: noise(k) * 6.28,
          })
        );
        k++;
      }
  }
  parts.push(
    ball(0.5, tones[1]!, { y: 3.62, sx: 0.95, sy: 0.5, sz: 0.95 }, 9),
    box(1.3, 3.3, 1.3, 0x2a2522, { y: 1.65 }),
    box(0.92, 0.62, 0.06, 0x8b7443, { y: 1.72, z: 0.88, rx: -0.13 }),
    box(0.8, 0.05, 0.07, 0x4b3d22, { y: 1.88, z: 0.875, rx: -0.13 }),
    box(0.7, 0.03, 0.07, 0x4b3d22, { y: 1.74, z: 0.893, rx: -0.13 }),
    box(0.6, 0.03, 0.07, 0x4b3d22, { y: 1.66, z: 0.903, rx: -0.13 })
  );
  return model(parts);
}

export function fence(radius: number, sides = 46): BufferGeometry {
  const parts: Part[] = [];
  const ring = (i: number): [number, number] => [
    Math.sin((i / sides) * Math.PI * 2) * radius,
    Math.cos((i / sides) * Math.PI * 2) * radius * 1.35,
  ];
  for (let i = 0; i < sides; i++) {
    const [x, z] = ring(i);
    const [u, w] = ring(i + 1);
    parts.push(rod(0.04, 2.4, 0x8e9291, { x, y: 1.2, z }, 5));
    for (const y of [0.1, 1.2, 2.3])
      parts.push(strut([x, y, z], [u, y, w], 0.014, 0x8e9291, 3));
    for (let k = 0; k < 10; k++) {
      const p = k / 10;
      const q = (k + 1.6) / 10;
      const at = (s: number, y: number): P => [
        x + (u - x) * s,
        y,
        z + (w - z) * s,
      ];
      parts.push(
        strut(at(p, 0.1), at(q, 2.3), 0.006, 0x9da1a0, 3),
        strut(at(q, 0.1), at(p, 2.3), 0.006, 0x9da1a0, 3)
      );
    }
  }
  return model(parts);
}

function trimmed(base: BufferGeometry) {
  const from = base.getAttribute("position");
  const keep: number[] = [];
  for (let i = 0; i < from.count; i += 3) {
    const y = (from.getY(i) + from.getY(i + 1) + from.getY(i + 2)) / 3;
    const z = (from.getZ(i) + from.getZ(i + 1) + from.getZ(i + 2)) / 3;
    if (z > -2.42 || y < 1.9) keep.push(i, i + 1, i + 2);
  }
  const hull = new BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const old = base.getAttribute(name);
    const data = new Float32Array(keep.length * 3);
    keep.forEach((k, i) =>
      data.set([old.getX(k), old.getY(k), old.getZ(k)], i * 3)
    );
    hull.setAttribute(name, new BufferAttribute(data, 3));
  }
  base.dispose();
  return hull;
}

export function leadTank(base: BufferGeometry): BufferGeometry {
  const hull = trimmed(base);
  const lead = model([
    box(2.5, 0.75, 3.3, 0x6c6f6c, { y: 2.15, z: -0.5 }),
    box(2.2, 0.5, 2.2, 0x747773, { y: 2.72, z: -0.35 }),
    box(0.55, 0.22, 0.08, 0x1c2220, { y: 2.76, z: 0.78 }),
    box(2.1, 0.34, 0.5, 0x5e615e, { y: 1.72, z: 1.6, rx: 0.5 }),
    rod(0.07, 1.7, 0x4d4f4a, { x: 0.8, y: 3.5, z: -1.2 }, 6),
    ...[-0.8, 0, 0.8].map((x) =>
      tube(0.11, 0.11, 1.5, 0x545751, { x, y: 1.5, z: -3.2, rx: 0.35 }, 9)
    ),
  ]);
  const merged = fuse([
    [hull, 0xffffff],
    [lead, 0xffffff],
  ]);
  hull.dispose();
  return merged;
}

export function prop(
  stage: CineStage,
  geometry: BufferGeometry,
  x: number,
  y: number,
  z: number,
  yaw = 0
) {
  const mesh = new Mesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }))
  );
  mesh.scale.setScalar(0.001);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  mesh.castShadow = mesh.receiveShadow = true;
  stage.scene.add(mesh);
  return mesh;
}
