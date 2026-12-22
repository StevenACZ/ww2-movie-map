import {
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { still } from "./convoy";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import type { Site } from "./ruins";
import { noise } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";

const WINDOW = 1;
const ARCH = 2;
const HONEYCOMB = 3;
const SHOP = 4;

const GLASS = 0x14171b;
const STONE = 0x8f8674;
const SLATE = 0x2e3238;
const CONCRETE = 0x77746c;

type Map3 = (u: number, y: number, out?: number) => P3;

export function facing(x: number, z: number, away: number, turn: number): Map3 {
  const nx = Math.sin(turn);
  const nz = Math.cos(turn);
  return (u, y, out = 0) => [
    x + nx * (away + out) + nz * u,
    y,
    z + nz * (away + out) - nx * u,
  ];
}

class Works {
  private readonly mason = new Mason();
  private readonly pane: number[] = [];

  quad(a: P3, b: P3, c: P3, d: P3, low: number, high = low) {
    this.mason.quad(a, b, c, d, low, high);
    for (let i = 0; i < 6; i++) this.pane.push(0, 0, 0, 0);
  }

  hex(p: [P3, P3, P3, P3, P3, P3, P3, P3], low: number, high = low) {
    this.mason.hex(p, low, high);
    for (let i = 0; i < 36; i++) this.pane.push(0, 0, 0, 0);
  }

  slab(
    map: Map3,
    [u0, u1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    [near, far]: readonly [number, number],
    low: number,
    high = low
  ) {
    this.hex(
      [
        map(u0, y0, far),
        map(u1, y0, far),
        map(u1, y0, near),
        map(u0, y0, near),
        map(u0, y1, far),
        map(u1, y1, far),
        map(u1, y1, near),
        map(u0, y1, near),
      ],
      low,
      high
    );
  }

  glass(
    map: Map3,
    u: number,
    y: number,
    w: number,
    h: number,
    seed: number,
    kind = WINDOW,
    out = 0.04,
    round = false
  ) {
    const spot = (s: number, k: number) => map(u + s, y + k, out);
    const put = (p: [number, number][]) => {
      for (const [s, k] of p) this.pane.push(s + w / 2, k / h, seed, kind);
    };
    const a = -w / 2;
    const b = w / 2;
    this.mason.quad(spot(a, 0), spot(b, 0), spot(b, h), spot(a, h), GLASS);
    put([
      [a, 0],
      [b, 0],
      [b, h],
      [a, 0],
      [b, h],
      [a, h],
    ]);
    if (!round) return;
    const at = (i: number): [number, number] => [
      Math.cos((i / 8) * Math.PI) * b,
      h + Math.sin((i / 8) * Math.PI) * b,
    ];
    for (let i = 0; i < 8; i++) {
      const p = at(i);
      const q = at(i + 1);
      this.mason.quad(spot(0, h), spot(...p), spot(...q), spot(...q), GLASS);
      put([[0, h], p, q, [0, h], q, q]);
    }
  }

  disc(map: Map3, u: number, y: number, r: number, hex: number, out = 0.1) {
    for (let i = 0; i < 14; i++) {
      const at = (k: number) =>
        map(
          u + Math.cos((k / 14) * Math.PI * 2) * r,
          y + Math.sin((k / 14) * Math.PI * 2) * r,
          out
        );
      this.quad(map(u, y, out), at(i), at(i + 1), at(i + 1), hex);
    }
  }

  drum(
    [x, z]: readonly [number, number],
    sides: number,
    rings: readonly (readonly [y: number, r: number, hex?: number])[],
    turn = 0,
    cap = true
  ) {
    const at = (i: number, y: number, r: number): P3 => {
      const a = turn + ((i - 0.5) / sides) * Math.PI * 2;
      return [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    };
    for (let k = 0; k < rings.length - 1; k++) {
      const [y0, r0, hex = STONE] = rings[k]!;
      const [y1, r1] = rings[k + 1]!;
      for (let i = 0; i < sides; i++)
        this.quad(
          at(i, y0, r0),
          at(i + 1, y0, r0),
          at(i + 1, y1, r1),
          at(i, y1, r1),
          hex
        );
    }
    const [y, r, hex = STONE] = rings.at(-1)!;
    if (cap && r > 0.05)
      for (let i = 0; i < sides; i++)
        this.quad(
          [x, y, z],
          at(i, y, r),
          at(i + 1, y, r),
          at(i + 1, y, r),
          hex
        );
  }

  gable(
    [x0, x1]: readonly [number, number],
    [z0, z1]: readonly [number, number],
    y: number,
    ridge: number,
    along: "x" | "z",
    wall: number,
    roof = SLATE
  ) {
    if (along === "z") {
      const m = (x0 + x1) / 2;
      this.quad([x1, y, z1], [x1, y, z0], [m, ridge, z0], [m, ridge, z1], roof);
      this.quad([x0, y, z0], [x0, y, z1], [m, ridge, z1], [m, ridge, z0], roof);
      this.quad([x0, y, z1], [x1, y, z1], [m, ridge, z1], [m, ridge, z1], wall);
      this.quad([x1, y, z0], [x0, y, z0], [m, ridge, z0], [m, ridge, z0], wall);
    } else {
      const m = (z0 + z1) / 2;
      this.quad([x0, y, z1], [x1, y, z1], [x1, ridge, m], [x0, ridge, m], roof);
      this.quad([x1, y, z0], [x0, y, z0], [x0, ridge, m], [x1, ridge, m], roof);
      this.quad([x1, y, z1], [x1, y, z0], [x1, ridge, m], [x1, ridge, m], wall);
      this.quad([x0, y, z0], [x0, y, z1], [x0, ridge, m], [x0, ridge, m], wall);
    }
  }

  build() {
    const geometry = this.mason.build();
    geometry.setAttribute(
      "aPane",
      new BufferAttribute(new Float32Array(this.pane), 4)
    );
    return geometry;
  }
}

const WALLS = [0x9c917d, 0x8a7c68, 0xa39c8e, 0x7f7a70, 0x94836a, 0x8d8a82];

export const LOT = 19.6;

export function tenement(seed: number, far = false): BufferGeometry {
  const works = new Works();
  const rnd = (k: number) => noise(seed * 23.7 + k * 1.37);
  const wall = WALLS[Math.floor(rnd(1) * WALLS.length)]!;
  const trim = 0xb1a792;
  const half = LOT / 2;
  const deep = 13.5;
  const low = 4.7;
  const storey = 3.85;
  const floors = 4;
  const eaves = low + floors * storey + 0.6;
  const front = facing(0, 0, 0, 0);
  const back = facing(0, -deep, 0, Math.PI);
  works.slab(front, [-half, half], [0, eaves], [-deep, 0], wall);
  const axes = 7;
  const pace = LOT / axes;
  const bays = rnd(2) > 0.42 ? [1, 5] : rnd(3) > 0.5 ? [3] : [];
  const oriel = 1.15;
  for (const bay of bays) {
    const u = (bay - 3) * pace;
    works.slab(
      front,
      [u - 1.75, u + 1.75],
      [low + 0.4, low + 3 * storey + 0.3],
      [0, oriel],
      wall
    );
    works.slab(
      front,
      [u - 1.9, u + 1.9],
      [low + 3 * storey + 0.3, low + 3 * storey + 1.2],
      [0, oriel + 0.1],
      trim
    );
    works.slab(
      front,
      [u - 1.5, u + 1.5],
      [low - 0.2, low + 0.4],
      [0, oriel * 0.6],
      trim
    );
  }
  for (let i = 0; i < axes; i++) {
    const u = (i - 3) * pace;
    const jut = bays.includes(i);
    for (let k = 0; k < floors; k++) {
      const y = low + k * storey + 0.95;
      const out = jut && k < 3 ? oriel : 0;
      const w = jut && k < 3 ? 2.1 : 1.22;
      const h = k === 0 ? 2.45 : 2.2;
      const n = seed * 3 + i * 7 + k * 13 + 1;
      works.glass(front, u, y, w, h, n, WINDOW, out + 0.05);
      if (far) continue;
      works.slab(
        front,
        [u - w / 2 - 0.2, u + w / 2 + 0.2],
        [y - 0.22, y],
        [out, out + 0.24],
        trim
      );
      works.slab(
        front,
        [u - w / 2 - 0.26, u + w / 2 + 0.26],
        [y + h, y + h + (k === 0 ? 0.5 : 0.3)],
        [out, out + 0.26],
        trim
      );
      for (const side of [-1, 1])
        works.slab(
          front,
          [u + side * (w / 2 + 0.1) - 0.1, u + side * (w / 2 + 0.1) + 0.1],
          [y, y + h],
          [out, out + 0.12],
          trim
        );
      if (!jut && k > 0 && k < 3 && (i + seed) % 3 === 0) {
        works.slab(
          front,
          [u - 1.2, u + 1.2],
          [y - 0.95, y - 0.75],
          [0, 1.05],
          trim
        );
        works.slab(
          front,
          [u - 1.2, u + 1.2],
          [y - 0.75, y + 0.1],
          [0.98, 1.05],
          0x5c564b
        );
      }
    }
    const door = i === 3;
    works.glass(
      front,
      u,
      door ? 0 : 0.75,
      door ? 1.9 : 2.1,
      door ? 3 : 2.6,
      seed + i * 5 + 0.5,
      SHOP,
      0.05,
      door
    );
    if (!far)
      works.slab(
        front,
        [u - pace / 2 - 0.22, u - pace / 2 + 0.22],
        [0, low - 0.35],
        [0, 0.22],
        trim
      );
  }
  for (const y of [low - 0.35, eaves - 0.55])
    works.slab(
      front,
      [-half, half],
      [y, y + 0.55],
      [0, y > 6 ? 0.6 : 0.3],
      trim
    );
  for (let i = 0; i < axes; i++)
    for (let k = 0; k < floors; k++)
      works.glass(
        back,
        (i - 3) * pace,
        low + k * storey + 0.95,
        1.1,
        2,
        seed * 5 + i * 11 + k * 3 + 2
      );
  const slope = 4.4;
  const top = eaves + slope;
  works.hex(
    [
      [half, eaves, 0.2],
      [-half, eaves, 0.2],
      [-half, eaves, -deep - 0.2],
      [half, eaves, -deep - 0.2],
      [half, top, -2.6],
      [-half, top, -2.6],
      [-half, top, -deep + 2.6],
      [half, top, -deep + 2.6],
    ],
    rnd(5) > 0.5 ? SLATE : 0x4c332a
  );
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 4.6;
    works.slab(
      front,
      [u - 0.85, u + 0.85],
      [eaves + 0.5, eaves + 2.9],
      [-2.4, -0.15],
      wall
    );
    works.glass(
      front,
      u,
      eaves + 0.95,
      1,
      1.5,
      seed + i * 17 + 9,
      WINDOW,
      -0.1
    );
  }
  for (const u of [-half + 0.5, half - 3.2])
    works.slab(
      front,
      [u, u + 2.4],
      [eaves, top + 2 + rnd(u)],
      [-deep * 0.62, -deep * 0.5],
      0x5a3a2e
    );
  return works.build();
}

export function officeBlock(seed: number, floors: number): BufferGeometry {
  const works = new Works();
  const w = 34;
  const d = 17;
  const rise = 3.6;
  const wall = [0x8f918f, 0xa39e93, 0x71777c][seed % 3]!;
  works.slab(
    facing(0, 0, 0, 0),
    [-w / 2, w / 2],
    [0, floors * rise + 1],
    [-d, 0],
    wall
  );
  for (const [turn, wide, away] of [
    [0, w, d / 2],
    [Math.PI, w, d / 2],
    [Math.PI / 2, d, w / 2],
    [-Math.PI / 2, d, w / 2],
  ] as const) {
    const map = facing(0, -d / 2, away, turn);
    const many = Math.round(wide / 2.8);
    for (let k = 0; k < floors; k++)
      for (let i = 0; i < many; i++)
        works.glass(
          map,
          ((i + 0.5) / many - 0.5) * wide,
          k * rise + (k ? 0.9 : 0.3),
          (wide / many) * 0.86,
          k ? 2.1 : 3,
          seed * 9 + i * 3 + k * 7 + turn + 5,
          k ? WINDOW : SHOP
        );
  }
  return works.build();
}

const SHAFT = 8.7;
const BREAK = 71;
const HELM = 56;
const TIP = 113;

const helmAt = (y: number) => 8.6 * (1 - (y - HELM) / (TIP - HELM));

function belfry(works: Works, ruined: boolean) {
  const stone = ruined ? 0x857a68 : STONE;
  const trim = ruined ? 0x978c78 : 0xa59b86;
  for (let i = 0; i < 4; i++) {
    const map = facing(0, 0, SHAFT, (i * Math.PI) / 2);
    works.slab(map, [-SHAFT, SHAFT], [0, 50], [-1.4, 0], stone);
    for (const side of [-1, 1])
      works.slab(
        map,
        [side * 7.1 - 1.7, side * 7.1 + 1.7],
        [0, 47],
        [0, 0.75],
        trim,
        stone
      );
    for (const y of [16, 29.6, 46.6])
      works.slab(map, [-8.9, 8.9], [y, y + 0.8], [0, 1], trim);
    works.slab(map, [-3.9, 3.9], [0, 12.4], [0, 1.7], trim);
    works.glass(map, 0, 0, 4.4, 6.2, 3 + i, ARCH, 1.76, true);
    works.disc(map, 0, 22.8, 3.5, trim, 0.2);
    works.disc(map, 0, 22.8, 2.9, GLASS, 0.3);
    for (const u of [-3.4, 0, 3.4]) {
      works.glass(map, u, 32.4, 2, 9.4, 11 + i * 3 + u, ARCH, 0.06, true);
      for (const side of [-1, 1])
        works.slab(
          map,
          [u + side * 1.36 - 0.22, u + side * 1.36 + 0.22],
          [32, 42],
          [0, 0.4],
          trim
        );
    }
    const peak = 62;
    works.quad(
      map(-5.4, 48.6, 0.2),
      map(5.4, 48.6, 0.2),
      map(0, peak, 0.2),
      map(0, peak, 0.2),
      stone
    );
    works.quad(
      map(5.4, 48.6, 0.2),
      map(5, 48.6, -7),
      map(0, peak, -5),
      map(0, peak, 0.2),
      SLATE
    );
    works.quad(
      map(-5, 48.6, -7),
      map(-5.4, 48.6, 0.2),
      map(0, peak, 0.2),
      map(0, peak, -5),
      SLATE
    );
    works.disc(map, 0, 52.4, 2.3, trim, 0.3);
    works.disc(map, 0, 52.4, 2, 0x6f6a5e, 0.36);
    works.slab(map, [-0.1, 0.1], [52.4, 54], [0.36, 0.46], 0x1a1a18);
    works.slab(map, [0, 1.1], [52.3, 52.5], [0.36, 0.46], 0x1a1a18);
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const [x, z] = [Math.sin(a) * 11, Math.cos(a) * 11];
    const cut = ruined ? [58, 55.5, 60, 0][i]! : 0;
    if (cut || !ruined)
      works.drum(
        [x, z],
        8,
        cut
          ? [
              [44, 1.7],
              [cut, 1.7],
            ]
          : [
              [44, 1.7],
              [57.5, 1.7],
              [57.5, 2.05, SLATE],
              [67, 0.05],
            ]
      );
  }
}

function helm(works: Works, from: number, to: number, hex: number, ragged = 0) {
  const sides = 8;
  const rows = 7;
  const corner = (i: number, y: number, thin = 0): P3 => {
    const a = ((i - 0.5) / sides) * Math.PI * 2;
    const r = Math.max(0.02, helmAt(y) - thin);
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  const step = 4;
  for (let i = 0; i < sides * step; i++) {
    const u0 = i / step;
    const u1 = (i + 1) / step;
    const spot = (u: number, y: number, thin: number): P3 => {
      const k = Math.floor(u);
      const f = u - k;
      const a = corner(k, y, thin);
      const b = corner(k + 1, y, thin);
      return [a[0] + (b[0] - a[0]) * f, y, a[2] + (b[2] - a[2]) * f];
    };
    const crest = (u: number) => {
      const v = (u + sides) % sides;
      return (
        to -
        ragged *
          (0.5 * (0.5 + 0.5 * Math.sin(v * 0.785 + 0.9)) +
            0.35 * noise(Math.floor(v * step) * 3.3 + 5) +
            0.15 * noise(Math.floor(v * step) * 7.1))
      );
    };
    const [a, b] = [crest(u0), crest(u1)];
    for (let k = 0; k < rows; k++) {
      const y0 = from + ((to - from) * k) / rows;
      const y1 = from + ((to - from) * (k + 1)) / rows;
      const p = Math.min(y1, a);
      const q = Math.min(y1, b);
      if (Math.max(p, q) <= y0) break;
      const l = Math.max(y0, p);
      const r = Math.max(y0, q);
      const tone = i % step === 0 ? 0x6d675b : hex;
      works.quad(
        spot(u0, y0, 0),
        spot(u1, y0, 0),
        spot(u1, r, 0),
        spot(u0, l, 0),
        tone
      );
      if (ragged) {
        works.quad(
          spot(u1, y0, 0.8),
          spot(u0, y0, 0.8),
          spot(u0, l, 0.8),
          spot(u1, r, 0.8),
          0x2b2622
        );
        if (p < y1 || q < y1 || k === rows - 1)
          works.quad(
            spot(u0, l, 0),
            spot(u1, r, 0),
            spot(u1, r, 0.8),
            spot(u0, l, 0.8),
            0x7b6f5d
          );
      }
    }
  }
}

export function memorial(): BufferGeometry {
  const works = new Works();
  belfry(works, false);
  helm(works, HELM - 2, BREAK, 0x565a58, 5);
  const back = -SHAFT;
  const [wide, wall, ridge, end] = [12, 21, 36, back - 52];
  for (const side of [-1, 1]) {
    const map = facing(0, (back + end) / 2, wide, (side * Math.PI) / 2);
    works.slab(map, [-26, 26], [0, wall], [-1, 0], STONE);
    for (let i = 0; i < 7; i++) {
      const u = (i - 3) * 7;
      works.glass(map, u, 8, 2.6, 7.6, 30 + i + side, ARCH, 0.05, true);
      works.slab(map, [u - 3.9, u - 3.1], [0, 19.6], [0, 1.1], 0xa59b86);
    }
    works.slab(map, [-26, 26], [wall - 0.8, wall], [0, 0.6], 0xa59b86);
    works.drum([side * 13.2, back - 1], 8, [
      [0, 3.6],
      [33, 3.6],
      [33, 4, SLATE],
      [46, 0.05],
    ]);
    works.drum([side * 13, end + 4], 8, [
      [0, 3.8],
      [43, 3.8],
      [43, 4.3, SLATE],
      [62, 0.05],
    ]);
  }
  works.gable([-12.6, 12.6], [end, back + 1], wall, ridge, "z", STONE);
  works.slab(facing(0, end + 17, 0, 0), [-20, 20], [0, wall], [-8, 8], STONE);
  works.gable([-20, 20], [end + 9, end + 25], wall, ridge - 1, "x", STONE);
  works.drum([0, end], 12, [
    [0, 9.6],
    [17, 9.6],
    [17, 10.2, SLATE],
    [27, 0.05],
  ]);
  return works.build();
}

export function spire(): BufferGeometry {
  const works = new Works();
  helm(works, BREAK - 5, TIP, 0x565a58);
  works.drum([0, 0], 6, [
    [TIP - 0.6, 0.35, 0x8d7a45],
    [TIP + 1.6, 0.5, 0x8d7a45],
    [TIP + 4.4, 0.05],
  ]);
  return works.build().translate(0, -BREAK, 0);
}

export const SPIRE = BREAK;

export function hollowTooth(): BufferGeometry {
  const works = new Works();
  belfry(works, true);
  helm(works, HELM - 2, BREAK, 0x6b675d, 11);
  const back = facing(0, 0, SHAFT, Math.PI);
  for (const side of [-1, 1])
    works.slab(
      back,
      [side * 9.4 - 1, side * 9.4 + 1],
      [0, 24 + side * 5],
      [0, 5],
      0x7f7463
    );
  return works.build();
}

export function newChurch(): BufferGeometry {
  const works = new Works();
  const across = 17.5;
  const side = across * 2 * Math.tan(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const map = facing(0, 0, across, (i * Math.PI) / 4);
    works.slab(map, [-side / 2, side / 2], [0, 20.5], [-0.5, 0], 0x54585c);
    works.glass(map, 0, 1.7, side - 0.9, 18, 50 + i, HONEYCOMB, 0.06);
  }
  works.drum([0, 0], 8, [
    [20.5, 19.3, 0x5d6063],
    [21.3, 19.3, 0x5d6063],
  ]);
  return works.build();
}

export function newBelfry(): BufferGeometry {
  const works = new Works();
  const across = 5.6;
  const side = across * 2 * Math.tan(Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const map = facing(0, 0, across, (i * Math.PI) / 3);
    works.slab(map, [-side / 2, side / 2], [0, 53], [-0.5, 0], 0x54585c);
    works.glass(map, 0, 2.4, side - 0.7, 49, 70 + i, HONEYCOMB, 0.06);
  }
  works.drum([0, 0], 6, [
    [53, 6.7, 0x5d6063],
    [53.6, 6.7, 0x5d6063],
  ]);
  works.drum([0, 0], 5, [
    [53.6, 0.18, 0x9a7d3a],
    [60, 0.1, 0x9a7d3a],
  ]);
  return works.build();
}

export const ROOF = 39;

export function flakTower(): BufferGeometry {
  const works = new Works();
  const half = 35;
  for (let i = 0; i < 4; i++) {
    const map = facing(0, 0, half, (i * Math.PI) / 2);
    works.slab(map, [-half, half], [0, ROOF - 5], [-3, 0], CONCRETE);
    works.slab(map, [-half, half], [ROOF - 8.4, ROOF - 5], [0, 4], CONCRETE);
    works.slab(
      map,
      [-half - 4, half + 4],
      [ROOF - 5, ROOF - 3.7],
      [3.4, 4],
      CONCRETE
    );
    for (let k = 0; k < 5; k++)
      for (const u of [-24, -12, 0, 12, 24])
        works.glass(map, u, 5 + k * 5.4, 2, 1.5, 90 + k + u, SHOP);
    works.slab(map, [-half, half], [ROOF - 5, ROOF], [-3, 0], CONCRETE);
    works.slab(map, [-half, half], [ROOF, ROOF + 1.15], [-0.7, 0], CONCRETE);
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const at = [Math.sin(a) * 35, Math.cos(a) * 35] as const;
    works.drum(at, 8, [
      [ROOF - 5, 9.5, CONCRETE],
      [ROOF, 9.5, CONCRETE],
      [ROOF + 1.2, 9.5, CONCRETE],
      [ROOF + 1.2, 8.8, CONCRETE],
      [ROOF + 0.05, 8.8, CONCRETE],
    ]);
  }
  works.quad(
    [-half, ROOF, half],
    [half, ROOF, half],
    [half, ROOF, -half],
    [-half, ROOF, -half],
    CONCRETE
  );
  works.slab(
    facing(0, 0, 0, 0),
    [-9, 9],
    [ROOF, ROOF + 3.2],
    [-6, 6],
    CONCRETE
  );
  return works.build();
}

export function watchOffice(): BufferGeometry {
  const works = new Works();
  const front = facing(0, 0, 5.4, 0);
  works.slab(front, [-5.6, 5.6], [0, 7.4], [-10.8, 0], 0x7d8076);
  works.slab(front, [-6.4, 6.4], [3.9, 4.1], [0, 1.4], 0x7d8076);
  works.slab(front, [-6.4, 6.4], [4.95, 5.02], [1.34, 1.4], 0x2b2d2b);
  for (const k of [0, 1])
    for (const u of [-3.6, -1.2, 1.2, 3.6])
      works.glass(front, u, 0.9 + k * 3.9, 1.7, 1.8, 7 + k * 4 + u);
  return works.build();
}

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();
const turn = new Quaternion();
const axis = new Vector3();

export interface Plot extends Site {
  fire?: number;
  lamps?: number;
  soot?: number;
}

export class Estate {
  readonly mesh: InstancedMesh;
  readonly uniforms = {
    uFire: { value: 0 },
    uLit: { value: 0 },
    uSoot: { value: 0 },
    uBlue: { value: 0 },
    ...LAMPS,
  };

  constructor(stage: CineStage, geometry: BufferGeometry, plots: Plot[]) {
    const life = new Float32Array(plots.length * 4);
    plots.forEach(({ fire = 1, lamps = 1, soot = 1 }, i) =>
      life.set([fire, lamps, soot, i * 7.3 + 1], i * 4)
    );
    geometry.setAttribute("aLife", new InstancedBufferAttribute(life, 4));
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "west",
        uniforms: this.uniforms,
        vertexHead:
          "attribute vec4 aPane;\nattribute vec4 aLife;\nvarying vec4 vPane;\nvarying vec4 vLife;\nvarying vec3 vBody;",
        vertex: "vPane = aPane;\nvLife = aLife;\nvBody = position;",
        fragmentHead: `varying vec4 vPane;
varying vec4 vLife;
varying vec3 vBody;
uniform float uFire;
uniform float uLit;
uniform float uSoot;
uniform float uBlue;
float chance(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
${LAMP_HEAD}`,
        color: /* glsl */ `
{
  float wide = length(fwidth(vBody));
  vec2 q = vec2(vBody.x + vBody.z, vBody.y);
  vec4 a = textureLod(tNoise, vec3(q * 0.035, 0.2 + vLife.w * 0.13), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * vec2(0.21, 0.07), 0.7), 0.0);
  if (vPane.w < 0.5) {
    diffuseColor.rgb *= (0.7 + 0.42 * a.b + 0.2 * (b.r - 0.5));
    float row = abs(fract(vBody.y / 0.52) - 0.5);
    diffuseColor.rgb *= 1.0 - 0.18 * smoothstep(0.42, 0.49, row) * smoothstep(0.16, 0.04, wide);
    float soot = clamp(uSoot * vLife.z, 0.0, 1.0);
    diffuseColor.rgb *= 1.0 - soot * (0.42 + 0.5 * smoothstep(0.5, 0.72, a.r * 0.55 + b.r * 0.5));
  } else if (vPane.w > 2.5 && vPane.w < 3.5) {
    diffuseColor.rgb = vec3(0.16, 0.165, 0.17);
  }
}`,
        emissive: /* glsl */ `
if (vPane.w > 0.5) {
  float wide = length(fwidth(vBody));
  float seed = floor((vPane.z + vLife.w) * 16.0 + 0.5) / 16.0;
  vec3 look = normalize(vCine - cameraPosition);
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  vec3 mirror = cineSky(reflect(look, up));
  float graze = pow(1.0 - abs(dot(look, up)), 3.0);
  if (vPane.w > 2.5 && vPane.w < 3.5) {
    vec2 cell = vBody.xz * 0.0 + vec2(vPane.x, vBody.y) / 0.62;
    vec2 at = abs(fract(cell) - 0.5);
    float near = smoothstep(0.5, 0.12, wide);
    float frame = max(smoothstep(0.34, 0.4, at.x), smoothstep(0.34, 0.4, at.y)) * near;
    float lot = chance(dot(floor(cell), vec2(1.37, 7.91)) + seed);
    vec3 tint = mix(vec3(0.02, 0.09, 0.62), vec3(0.05, 0.26, 0.95), lot);
    tint = mix(tint, vec3(0.6, 0.05, 0.06), step(0.985, lot));
    tint = mix(tint, vec3(0.75, 0.5, 0.08), step(0.975, lot) * step(lot, 0.985));
    vec2 bay = abs(fract(vec2(vPane.x, vBody.y) / vec2(4.65, 3.1)) - 0.5);
    float rib = max(smoothstep(0.455, 0.475, bay.x), smoothstep(0.44, 0.465, bay.y));
    totalEmissiveRadiance += tint * (0.35 + 0.9 * lot) * mix(0.62, 1.0 - frame, near) * (1.0 - rib) * uBlue;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23), max(rib, frame * 0.8));
  } else {
    float burning = (step(chance(seed), uFire * vLife.x) * step(vPane.w, 3.5) + step(chance(seed), uFire * vLife.x * 0.7) * step(3.5, vPane.w)) * step(0.0005, uFire);
    float lamp = step(chance(seed + 3.7), uLit * vLife.y) * step(0.0005, uLit);
    float sash = smoothstep(0.045, 0.02, abs(vPane.x - 0.61)) + smoothstep(0.02, 0.008, abs(vPane.y - 0.66));
    if (vPane.w > 1.5) sash = 0.0;
    vec4 lick = textureLod(tNoise, vec3(vBody.xy * vec2(0.16, 0.09) + vec2(seed * 0.37, -uTime * 0.42), seed * 0.11 + uTime * 0.13), 0.0);
    float body = mix(smoothstep(0.32 + 0.3 * vPane.y, 0.78, lick.r * 0.7 + lick.b * 0.42), 0.4 - 0.2 * vPane.y, smoothstep(0.08, 0.5, wide));
    vec3 fire = mix(vec3(1.0, 0.17, 0.02), vec3(1.0, 0.52, 0.16), body) * (0.4 + 2.2 * body) * (1.0 - 0.45 * vPane.y);
    totalEmissiveRadiance += fire * burning * 1.25;
    totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * lamp * (0.26 + 0.5 * chance(seed + 9.0)) * (1.0 - 0.7 * min(sash, 1.0));
    totalEmissiveRadiance += mirror * (0.05 + 0.55 * graze) * (1.0 - burning) * (1.0 - uSoot * vLife.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.28, 0.25), min(sash, 1.0) * (1.0 - burning) * (1.0 - uSoot * vLife.z) * smoothstep(0.2, 0.06, wide));
  }
}`,
        light: LAMP_GLSL,
      }),
      plots.length
    );
    plots.forEach((plot, i) => this.set(i, plot));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  set(
    i: number,
    { x, y = 0, z, yaw, size = 1, tall = 1 }: Site,
    tilt = 0,
    toward = 0
  ) {
    rotation
      .setFromAxisAngle(axis.set(Math.cos(toward), 0, -Math.sin(toward)), tilt)
      .multiply(turn.copy(aim(yaw, 0, 0)));
    this.mesh.setMatrixAt(
      i,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.set(0.001 * size, 0.001 * size * tall, 0.001 * size)
      )
    );
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const STEEL = 0x3b3d3c;
const DARK = 0x1c1d1d;

export const TRUNNION = 2.5;

export function gunMount(): BufferGeometry {
  return still(
    [
      [new CylinderGeometry(2.3, 2.6, 0.5, 20).translate(0, 0.25, 0), DARK],
      [new CylinderGeometry(1.1, 1.5, 1.1, 18).translate(0, 1, 0), STEEL],
    ],
    [
      box(0.35, 1.7, 1.5, STEEL, { x: -1.45, y: 2.1 }),
      box(0.35, 1.7, 1.5, STEEL, { x: 1.45, y: 2.1 }),
      box(3.2, 0.3, 1.9, STEEL, { y: 1.5 }),
      box(0.8, 0.9, 1.1, STEEL, { x: -2.1, y: 1.9, z: -0.3 }),
      box(0.8, 0.9, 1.1, STEEL, { x: 2.1, y: 1.9, z: -0.3 }),
      box(0.5, 0.08, 0.5, DARK, { x: -2.3, y: 1.25, z: -1.1 }),
      box(0.5, 0.08, 0.5, DARK, { x: 2.3, y: 1.25, z: -1.1 }),
    ]
  );
}

export function gunBarrels(): BufferGeometry {
  const hard: Part[] = [];
  for (const x of [-0.62, 0.62])
    hard.push(
      rod(0.2, 3.2, STEEL, { x, z: 1.9, rx: Math.PI / 2 }, 14, 0.25),
      rod(0.13, 4.8, STEEL, { x, z: 5.6, rx: Math.PI / 2 }, 14, 0.17),
      box(0.56, 0.62, 1.5, DARK, { x, z: -0.8 }),
      rod(0.12, 2.4, DARK, { x, y: 0.36, z: 1, rx: Math.PI / 2 }, 10),
      box(0.4, 0.08, 1.5, STEEL, { x, y: -0.36, z: -1.9 })
    );
  hard.push(box(2.3, 0.5, 0.7, STEEL, {}));
  return still([], hard);
}

export const CELLAR = { wide: 5.2, long: 15, high: 2.5 };

export function cellar(): BufferGeometry {
  const { wide, long, high } = CELLAR;
  const plaster = 0x9a9281;
  const wood = 0x6d543a;
  const hard: Part[] = [
    box(wide + 1, 0.3, long + 1, 0x5d574d, { y: -0.15 }),
    box(wide + 1, 0.3, long + 1, 0x8a8373, { y: high + 0.15 }),
    box(0.4, high + 0.4, long + 1, plaster, {
      x: -wide / 2 - 0.2,
      y: high / 2,
    }),
    box(0.4, high + 0.4, long + 1, plaster, { x: wide / 2 + 0.2, y: high / 2 }),
    box(wide + 1, high + 0.4, 0.4, plaster, {
      z: -long / 2 - 0.2,
      y: high / 2,
    }),
    box(1.3, 2.05, 0.12, 0x4b5150, { z: -long / 2 + 0.05, y: 1.02, x: 0.7 }),
    box(1.5, 2.2, 0.06, 0x2f3331, { z: -long / 2 + 0.03, y: 1.08, x: 0.7 }),
    box(0.1, 0.1, 0.24, 0x22201c, { z: -long / 2 + 0.16, y: 1.1, x: 0.25 }),
  ];
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - 0.35);
    hard.push(
      box(0.5, 0.06, long - 2.4, wood, { x, y: 0.46, z: 0.6 }),
      box(0.05, 0.4, long - 2.4, wood, {
        x: side * (wide / 2 - 0.06),
        y: 0.86,
        z: 0.6,
      })
    );
    for (let i = 0; i < 8; i++)
      hard.push(box(0.44, 0.44, 0.07, wood, { x, y: 0.22, z: -5.4 + i * 1.7 }));
  }
  for (let i = 0; i < 4; i++) {
    const z = -5.6 + i * 3.6;
    hard.push(
      box(wide, 0.24, 0.22, 0x5a4630, { y: high - 0.12, z }),
      box(0.2, high, 0.2, 0x5a4630, { x: -1.15, y: high / 2, z }),
      box(0.2, high, 0.2, 0x5a4630, { x: 1.15, y: high / 2, z })
    );
  }
  return still([], hard);
}

export function bulb(): BufferGeometry {
  return still(
    [
      [new SphereGeometry(0.055, 12, 10).translate(0, -0.72, 0), 0xfff0d0],
      [
        new CylinderGeometry(0.05, 0.2, 0.13, 16, 1, true).translate(
          0,
          -0.62,
          0
        ),
        0x3f4744,
      ],
    ],
    [rod(0.008, 0.6, DARK, { y: -0.3 }, 5)]
  );
}

export function suitcase(hex = 0x5b3f2a): BufferGeometry {
  return still(
    [],
    [
      box(0.2, 0.4, 0.62, hex, { y: 0.2 }),
      box(0.21, 0.41, 0.03, 0x2c2019, { y: 0.2, z: 0.18 }),
      box(0.21, 0.41, 0.03, 0x2c2019, { y: 0.2, z: -0.18 }),
      box(0.03, 0.05, 0.16, 0x2c2019, { y: 0.44 }),
    ]
  );
}

export function handcart(): BufferGeometry {
  const wood = 0x5f4a35;
  const hard: Part[] = [
    box(0.86, 0.06, 1.6, wood, { y: 0.62 }),
    box(0.05, 0.3, 1.6, wood, { x: -0.43, y: 0.78 }),
    box(0.05, 0.3, 1.6, wood, { x: 0.43, y: 0.78 }),
    box(0.86, 0.3, 0.05, wood, { y: 0.78, z: -0.8 }),
    box(0.05, 0.05, 1.3, wood, { x: -0.3, y: 0.84, z: 1.3, rx: -0.14 }),
    box(0.05, 0.05, 1.3, wood, { x: 0.3, y: 0.84, z: 1.3, rx: -0.14 }),
    box(0.7, 0.05, 0.05, wood, { y: 0.94, z: 1.92 }),
    box(0.66, 0.34, 0.7, 0x6a5b48, { y: 0.84, z: -0.36, ry: 0.2 }),
    box(0.5, 0.26, 0.5, 0x4b3a2c, { y: 0.8, z: 0.4, ry: -0.3 }),
    box(0.56, 0.2, 0.8, 0x7d7a72, { y: 1.1, z: -0.2, ry: 0.1, rz: 0.06 }),
    box(0.34, 0.5, 0.06, 0x8a7350, { y: 1.14, z: 0.42, rx: -0.3 }),
  ];
  for (const x of [-0.52, 0.52]) {
    hard.push(
      part(new CylinderGeometry(0.42, 0.42, 0.05, 20, 1, true), DARK, {
        x,
        y: 0.42,
        rz: Math.PI / 2,
      }),
      rod(0.06, 0.12, wood, { x, y: 0.42, rz: Math.PI / 2 }, 8)
    );
    for (let i = 0; i < 5; i++)
      hard.push(
        box(0.03, 0.8, 0.045, wood, { x, y: 0.42, rx: (i / 5) * Math.PI })
      );
  }
  return still([], hard);
}

export function bicycle(): BufferGeometry {
  const hex = 0x26303a;
  const hard: Part[] = [];
  const tube = (z0: number, y0: number, z1: number, y1: number, r = 0.018) =>
    hard.push(
      rod(
        r,
        Math.hypot(z1 - z0, y1 - y0),
        hex,
        {
          y: (y0 + y1) / 2,
          z: (z0 + z1) / 2,
          rx: Math.atan2(z1 - z0, y1 - y0),
        },
        6
      )
    );
  for (const z of [-0.54, 0.54])
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) / 16) * Math.PI * 2;
      hard.push(
        box(0.035, 0.15, 0.03, DARK, {
          y: 0.35 + Math.cos(a) * 0.34,
          z: z + Math.sin(a) * 0.34,
          rx: a + Math.PI / 2,
        })
      );
    }
  tube(-0.54, 0.35, -0.12, 0.3);
  tube(-0.12, 0.3, -0.26, 0.92);
  tube(-0.24, 0.8, 0.36, 0.86);
  tube(-0.12, 0.3, 0.36, 0.8);
  tube(-0.54, 0.35, -0.24, 0.8);
  tube(0.54, 0.35, 0.36, 1.04);
  hard.push(
    box(0.14, 0.06, 0.26, DARK, { y: 0.95, z: -0.27 }),
    box(0.56, 0.03, 0.03, DARK, { y: 1.05, z: 0.34 })
  );
  return still([], hard);
}
