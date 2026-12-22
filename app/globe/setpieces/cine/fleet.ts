import { BufferAttribute, BufferGeometry, Color } from "three";
import { box, HALF_PI, type Part, part, rod, tube } from "../../arsenal/parts";
import { CylinderGeometry, TorusGeometry } from "three";
import { fuse, type Smooth, spindle } from "./superfort";

export interface Station {
  z: number;
  deck: number;
  water: number;
  high: number;
  keel?: number;
}

export interface Paint {
  side: number;
  deck: number;
  upper: number;
  boot: number;
  below: number;
  dark: number;
}

export const MEASURE_ONE: Paint = {
  side: 0x3f474d,
  deck: 0x5d5646,
  upper: 0x8d979c,
  boot: 0x17191a,
  below: 0x43322d,
  dark: 0x1a1d1f,
};

export const HAZE_GREY: Paint = {
  side: 0x6b767e,
  deck: 0x4a5258,
  upper: 0x78838a,
  boot: 0x1b1d1f,
  below: 0x5a2a22,
  dark: 0x1e2224,
};

export const KURE: Paint = {
  side: 0x5b6163,
  deck: 0x8d7551,
  upper: 0x656c6e,
  boot: 0x1c1b1b,
  below: 0x5b2a22,
  dark: 0x1c1f20,
};

export function hullForm(
  stations: Station[],
  paint: Paint,
  { draft = 8, boot = 1.1, wall = 0.9, deck = true } = {}
): Smooth[] {
  const rows: { y(s: Station): number; w(s: Station): number; hex: number }[] =
    [];
  const flare = (s: Station, u: number) =>
    s.water + (s.deck - s.water) * u ** 1.7;
  const below = [1, 0.8, 0.55, 0.28, 0];
  rows.push({ y: () => -draft, w: () => 0, hex: paint.below });
  for (const k of below)
    rows.push({
      y: () => -draft * k,
      w: (s) =>
        s.water * (s.keel ?? 0.9) * Math.sqrt(Math.max(0, 1 - k ** 3 * 0.92)) +
        s.water * (1 - (s.keel ?? 0.9)) * (1 - k),
      hex: paint.below,
    });
  rows.push(
    { y: () => 0, w: (s) => s.water, hex: paint.boot },
    { y: () => boot, w: (s) => flare(s, boot / s.high), hex: paint.boot },
    { y: () => boot, w: (s) => flare(s, boot / s.high), hex: paint.side }
  );
  for (const k of [0.35, 0.6, 0.82, 1])
    rows.push({
      y: (s) => boot + (s.high + wall - boot) * k,
      w: (s) => flare(s, Math.min(1, k)),
      hex: paint.side,
    });
  const position: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const tone = new Color();
  const n = stations.length;
  const side = (sign: number) => {
    const base = position.length / 3;
    for (const row of rows)
      for (const s of stations) {
        position.push(sign * row.w(s), row.y(s), s.z);
        tone.set(row.hex).toArray(colours, colours.length);
      }
    for (let r = 0; r < rows.length - 1; r++) {
      if (rows[r]!.hex !== rows[r + 1]!.hex) continue;
      for (let i = 0; i < n - 1; i++) {
        const a = base + r * n + i;
        const b = a + 1;
        if (sign > 0) index.push(a, a + n, b, b, a + n, b + n);
        else index.push(a, b, a + n, b, b + n, a + n);
      }
    }
  };
  side(1);
  side(-1);
  const skin = new BufferGeometry();
  skin.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  skin.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  skin.setIndex(index);
  skin.computeVertexNormals();
  const out: Smooth[] = [[skin, 0xffffff]];
  if (deck) out.push([planking(stations), paint.deck]);
  for (const end of [stations[0]!, stations[n - 1]!]) {
    if (end.deck < 0.6) continue;
    const plate = new BufferGeometry();
    const flip = end === stations[0];
    plate.setAttribute(
      "position",
      new BufferAttribute(
        new Float32Array([
          -end.water * 0.8,
          -draft * 0.3,
          end.z,
          end.water * 0.8,
          -draft * 0.3,
          end.z,
          end.deck,
          end.high + wall,
          end.z,
          -end.deck,
          end.high + wall,
          end.z,
        ]),
        3
      )
    );
    plate.setIndex(flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    plate.computeVertexNormals();
    out.push([plate, paint.side]);
  }
  return out;
}

function planking(stations: Station[]) {
  const position: number[] = [];
  const index: number[] = [];
  stations.forEach((s, i) => {
    position.push(-s.deck * 0.985, s.high, s.z, s.deck * 0.985, s.high, s.z);
    if (i === 0) return;
    const a = (i - 1) * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function prism(
  outline: [number, number][],
  y0: number,
  y1: number,
  hex: number,
  taper = 1
): Part {
  const position: number[] = [];
  const n = outline.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = outline[i]!;
    const [bx, bz] = outline[(i + 1) % n]!;
    position.push(
      ax,
      y0,
      az,
      bx * taper,
      y1,
      bz * taper,
      bx,
      y0,
      bz,
      ax,
      y0,
      az,
      ax * taper,
      y1,
      az * taper,
      bx * taper,
      y1,
      bz * taper
    );
    if (i > 0 && i < n - 1) {
      const [cx, cz] = outline[0]!;
      position.push(
        cx * taper,
        y1,
        cz * taper,
        bx * taper,
        y1,
        bz * taper,
        ax * taper,
        y1,
        az * taper
      );
    }
  }
  for (let i = 0; i < position.length; i += 9)
    for (let k = 3; k < 6; k++) {
      const swap = position[i + k]!;
      position[i + k] = position[i + k + 3]!;
      position[i + k + 3] = swap;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.computeVertexNormals();
  return [geometry, new Color(hex)];
}

export function turret(
  z: number,
  y: number,
  guns: number,
  facing: number,
  paint: Paint,
  { size = 1, reach = 13, lift = 0.03, tub = 0 } = {}
): Part[] {
  const w = (guns === 3 ? 4.9 : 4.3) * size;
  const shape: [number, number][] = [
    [-w * 0.72, 5.4 * size],
    [w * 0.72, 5.4 * size],
    [w, 2 * size],
    [w, -3.4 * size],
    [w * 0.66, -5.4 * size],
    [-w * 0.66, -5.4 * size],
    [-w, -3.4 * size],
    [-w, 2 * size],
  ];
  const parts: Part[] = [
    rod(4.4 * size, 2.6 + tub, paint.side, { y: -1.3 - tub / 2 }, 26),
    prism(shape, 0, 2.7 * size, paint.side, 0.95),
    box(0.9 * size, 0.7 * size, 1.4 * size, paint.side, {
      x: w * 1.02,
      y: 1.9 * size,
      z: -1.6 * size,
    }),
    box(0.9 * size, 0.7 * size, 1.4 * size, paint.side, {
      x: -w * 1.02,
      y: 1.9 * size,
      z: -1.6 * size,
    }),
  ];
  for (let i = 0; i < guns; i++) {
    const x = (i - (guns - 1) / 2) * (guns === 3 ? 2.5 : 2.7) * size;
    parts.push(
      tube(0.55 * size, 0.42 * size, reach * 0.45, paint.side, {
        x,
        y: 1.5 * size + lift * reach * 0.25,
        z: 5.2 * size + reach * 0.22,
        rx: -lift,
      }),
      tube(0.38 * size, 0.27 * size, reach * 0.62, paint.side, {
        x,
        y: 1.5 * size + lift * reach * 0.7,
        z: 5.2 * size + reach * 0.7,
        rx: -lift,
      }),
      tube(
        0.2 * size,
        0.2 * size,
        0.06,
        paint.dark,
        {
          x,
          y: 1.5 * size + lift * reach * 1.01,
          z: 5.2 * size + reach * 1.013,
        },
        8
      )
    );
  }
  for (const [geometry] of parts) geometry.rotateY(facing).translate(0, y, z);
  return parts;
}

export function strut(
  a: [number, number, number],
  b: [number, number, number],
  r: number,
  hex: number,
  sides = 6
): Part {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  const geometry = new CylinderGeometry(r, r, length, sides);
  geometry.rotateX(Math.acos(dy / length));
  geometry.rotateY(Math.atan2(dx, dz));
  geometry.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return [geometry, new Color(hex)];
}

function tripodMast(z: number, base: number, top: number, paint: Paint) {
  const parts: Part[] = [
    strut([0, base, z], [0, top + 7, z], 0.95, paint.upper, 10),
    strut([-4.8, base, z - 7.5], [-0.8, top, z - 0.9], 0.62, paint.upper, 8),
    strut([4.8, base, z - 7.5], [0.8, top, z - 0.9], 0.62, paint.upper, 8),
    strut([0, top + 7, z], [0, top + 21, z - 0.4], 0.22, paint.upper),
    strut([-7, top + 12, z], [7, top + 12, z], 0.12, paint.upper, 4),
    strut([-4.6, top + 15.5, z], [4.6, top + 15.5, z], 0.1, paint.upper, 4),
  ];
  for (const [y, w, l, h] of [
    [top, 8.4, 7.6, 2.5],
    [top + 2.9, 7.6, 7, 2.3],
    [top + 5.6, 6.4, 6, 2],
  ] as const)
    parts.push(
      box(w, h, l, paint.upper, { y: y + h / 2, z }),
      box(w * 1.03, h * 0.34, l * 1.03, paint.dark, { y: y + h * 0.62, z }),
      box(w * 1.1, 0.2, l * 1.1, paint.upper, { y: y + h + 0.1, z })
    );
  parts.push(
    box(5.6, 0.5, 5.6, paint.upper, { y: base + (top - base) * 0.5, z }),
    rod(1.4, 0.4, 0xd8d4c4, { y: top + 6.4, z: z + 3.6, rx: HALF_PI }, 18)
  );
  return parts;
}

function cageMast(z: number, base: number, top: number, paint: Paint) {
  const parts: Part[] = [];
  const count = 20;
  const wide = 4.2;
  const slim = 2.1;
  for (let i = 0; i < count; i++)
    for (const twist of [1.7, -1.7]) {
      const a = (i / count) * Math.PI * 2;
      const b = a + twist;
      let last: [number, number, number] | null = null;
      for (let k = 0; k <= 5; k++) {
        const u = k / 5;
        const x0 = Math.cos(a) * wide * (1 - u) + Math.cos(b) * slim * u;
        const z0 = Math.sin(a) * wide * (1 - u) + Math.sin(b) * slim * u;
        const next: [number, number, number] = [
          x0,
          base + (top - base) * u,
          z + z0,
        ];
        if (last && k % 5 === 0)
          parts.push(strut(last, next, 0.1, paint.upper, 3));
        if (!last) last = next;
      }
    }
  for (const u of [0.25, 0.5, 0.75])
    parts.push(
      part(new TorusGeometry(2.6 - u * 0.7, 0.09, 4, 18), paint.upper, {
        rx: HALF_PI,
        y: base + (top - base) * u,
        z,
      })
    );
  parts.push(
    rod(3.6, 2.6, paint.upper, { y: top + 1.3, z }, 16),
    rod(3.7, 0.9, paint.dark, { y: top + 1.7, z }, 16),
    rod(3.9, 0.25, paint.upper, { y: top + 2.7, z }, 16),
    rod(2.6, 2, paint.upper, { y: top + 3.8, z }, 14),
    strut([0, top + 4, z], [0, top + 17, z], 0.2, paint.upper),
    strut([-5, top + 11, z], [5, top + 11, z], 0.1, paint.upper, 4)
  );
  return parts;
}

function funnel(
  z: number,
  base: number,
  top: number,
  r: number,
  paint: Paint,
  long = 1.35
): Part[] {
  const h = top - base;
  return [
    rod(r, h, paint.upper, { sz: long, y: base + h / 2, z }, 24),
    rod(r * 1.07, 0.5, paint.upper, { sz: long, y: top - 0.6, z }, 24),
    rod(r * 0.98, 1.3, paint.dark, { sz: long, y: top - 0.2, z }, 24),
    rod(0.22, h * 0.95, paint.upper, {
      y: base + h * 0.5,
      z: z + r * long + 0.3,
    }),
    rod(0.22, h * 0.9, paint.upper, {
      y: base + h * 0.46,
      z: z - r * long - 0.3,
    }),
  ];
}

function boat(x: number, y: number, z: number, l = 9): Part[] {
  return [
    part(new CylinderGeometry(1, 1, 1, 10), 0x7f8686, {
      rx: HALF_PI,
      sx: l * 0.13,
      sy: 0.9,
      sz: 1,
      x,
      y,
      z,
    }),
    box(l * 0.2, 0.3, l * 0.8, 0x6f675a, { x, y: y + 0.45, z }),
  ].map(([geometry, colour], i) => {
    if (i === 0) {
      geometry.translate(-x, -y, -z);
      geometry.scale(1, 1, l);
      geometry.translate(x, y, z);
    }
    return [geometry, colour] as Part;
  });
}

function rail(stations: Station[], from: number, to: number, hex: number) {
  const parts: Part[] = [];
  const list = stations.filter((s) => s.z >= from && s.z <= to);
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1]!;
    const b = list[i]!;
    for (const side of [-1, 1]) {
      for (const h of [1.5, 2.1])
        parts.push(
          strut(
            [side * a.deck * 0.99, a.high + h, a.z],
            [side * b.deck * 0.99, b.high + h, b.z],
            0.045,
            hex,
            3
          )
        );
      const steps = Math.ceil((b.z - a.z) / 3.2);
      for (let k = 0; k < steps; k++) {
        const u = k / steps;
        const x = side * (a.deck + (b.deck - a.deck) * u) * 0.99;
        const y = a.high + (b.high - a.high) * u;
        parts.push(
          strut(
            [x, y + 0.8, a.z + (b.z - a.z) * u],
            [x, y + 2.1, a.z + (b.z - a.z) * u],
            0.045,
            hex,
            3
          )
        );
      }
    }
  }
  return parts;
}

export interface BattleshipLook {
  guns: [number, number, number, number];
  masts: "tripod" | "cage";
  funnels: 1 | 2;
  clipper?: boolean;
  paint?: Paint;
  detail?: number;
  train?: number;
  lift?: number;
}

const BATTLE_LINE: Station[] = [
  { z: -92, deck: 2.6, water: 0.6, high: 5.4, keel: 0.4 },
  { z: -89, deck: 5.6, water: 3.6, high: 5.4, keel: 0.5 },
  { z: -83, deck: 8.6, water: 7.2, high: 5.4, keel: 0.6 },
  { z: -72, deck: 11.7, water: 11, high: 5.5, keel: 0.75 },
  { z: -56, deck: 14, water: 13.9, high: 5.6, keel: 0.86 },
  { z: -38, deck: 15.4, water: 15.7, high: 5.7, keel: 0.92 },
  { z: -37.9, deck: 15.2, water: 15.7, high: 8.2, keel: 0.92 },
  { z: -10, deck: 15.6, water: 16.1, high: 8.2, keel: 0.95 },
  { z: 18, deck: 15.4, water: 15.9, high: 8.3, keel: 0.94 },
  { z: 38, deck: 13.9, water: 13.7, high: 8.6, keel: 0.88 },
  { z: 56, deck: 11.2, water: 10, high: 9, keel: 0.75 },
  { z: 70, deck: 8.2, water: 6.1, high: 9.5, keel: 0.6 },
  { z: 81, deck: 5.1, water: 2.8, high: 10, keel: 0.4 },
  { z: 89, deck: 2.4, water: 0.7, high: 10.4, keel: 0.2 },
  { z: 92.6, deck: 0.35, water: 0.1, high: 10.7, keel: 0.1 },
];

export function battleship(look: BattleshipLook) {
  const paint = look.paint ?? MEASURE_ONE;
  const stations = look.clipper
    ? BATTLE_LINE.map((s) =>
        s.z > 60 ? { ...s, z: s.z + (s.z - 60) * 0.12, high: s.high + 0.5 } : s
      )
    : BATTLE_LINE;
  const reach = look.masts === "cage" && look.guns[0] === 2 ? 15 : 13;
  const aft: Part[] = [
    ...turret(-45, 13.2, look.guns[2], look.train ?? Math.PI, paint, {
      reach,
      tub: 5,
      lift: look.lift,
    }),
    ...turret(-60, 7.6, look.guns[3], look.train ?? Math.PI, paint, {
      reach,
      lift: look.lift,
    }),
    box(15, 3.4, 44, paint.side, { y: 9.8, z: -12 }),
    box(12, 2.8, 30, paint.upper, { y: 12.9, z: -9 }),
    box(7, 3, 9, paint.upper, { y: 12.8, z: -29 }),
    ...(look.masts === "tripod"
      ? tripodMast(-27, 12, 30, paint)
      : cageMast(-27, 11.5, 35, paint)),
    ...(look.funnels === 1
      ? funnel(-6, 13, 29, 3.7, paint)
      : [
          ...funnel(-1, 13, 28, 2.5, paint, 1.15),
          ...funnel(-13, 13, 28, 2.5, paint, 1.15),
        ]),
    box(1.3, 1, 19, paint.dark, { y: 6.5, z: -78, x: 3.2, ry: 0.12 }),
    box(1.3, 0.9, 17, paint.dark, { y: 16.8, z: -46, ry: 0.05 }),
    strut([0, 6, -89], [0, 14, -89], 0.4, paint.side, 8),
    strut([0, 13.6, -89], [5, 18.5, -84], 0.24, paint.side),
    strut([0, 6, -91], [0, 15, -92.4], 0.12, paint.upper, 4),
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 20 - i * 9.4;
      aft.push(
        rod(1.7, 2.4, paint.side, { x: side * 14.2, y: 7, z }, 12),
        tube(
          0.18,
          0.13,
          6.4,
          paint.side,
          {
            x: side * 18.6,
            y: 7.2,
            z: z + 0.8,
            ry: side * 1.35,
          },
          7
        )
      );
    }
    for (let i = 0; i < 4; i++) {
      const z = 13 - i * 11;
      aft.push(
        rod(2.2, 1.1, paint.side, { x: side * 10.4, y: 12, z }, 14),
        tube(
          0.14,
          0.1,
          3.8,
          paint.dark,
          { x: side * 11.6, y: 14, z, rx: -0.9, ry: side * 0.7 },
          6
        ),
        box(1.2, 1.3, 1.4, paint.side, { x: side * 10.4, y: 13, z })
      );
    }
    for (let i = 0; i < 4; i++)
      aft.push(...boat(side * 9.6, 15.2, -22 + i * 9 - 4, 9.5));
    aft.push(
      strut([side * 7.4, 12, -17], [side * 7.4, 25, -17], 0.35, paint.upper, 8),
      strut([side * 7.4, 15, -17], [side * 13.4, 25, -14], 0.22, paint.upper, 6)
    );
  }
  for (let i = 0; i < 26; i++)
    aft.push(
      box(
        0.6 + ((i * 7) % 5) * 0.3,
        0.7,
        0.8 + ((i * 3) % 4) * 0.4,
        i % 3 ? paint.side : paint.deck,
        {
          x: (((i * 37) % 17) - 8) * 1.05,
          y: i % 2 ? 8.5 : 5.9,
          z: i % 2 ? 24 + ((i * 11) % 30) * 0.35 : -72 - ((i * 13) % 14),
        }
      )
    );
  aft.push(...rail(stations, -90, -40, paint.upper));
  const fore: Part[] = [
    ...turret(46, 10.6, look.guns[0], look.train ?? 0, paint, {
      reach,
      lift: look.lift,
    }),
    ...turret(31, 15.4, look.guns[1], look.train ?? 0, paint, {
      reach,
      tub: 5,
      lift: look.lift,
    }),
    box(13, 5, 14, paint.side, { y: 11, z: 16 }),
    rod(3.4, 9, paint.side, { y: 16, z: 21, sz: 1.15 }, 18),
    rod(3.5, 0.8, paint.dark, { y: 19.4, z: 21, sz: 1.15 }, 18),
    box(12, 2.7, 8, paint.upper, { y: 17.2, z: 14.5 }),
    box(12.3, 0.9, 8.2, paint.dark, { y: 17.7, z: 14.5 }),
    box(15, 0.35, 9.4, paint.upper, { y: 18.8, z: 14.6 }),
    box(9, 2.4, 6, paint.upper, { y: 20.2, z: 14 }),
    ...(look.masts === "tripod"
      ? tripodMast(13, 13, 32, paint)
      : cageMast(12, 13, 36, paint)),
    strut([0, 10, 90], [0, 17, 92], 0.13, paint.upper, 4),
    ...[-1, 1].flatMap((side) => [
      box(0.35, 0.35, 26, paint.dark, {
        x: side * 1.7,
        y: 9.6,
        z: 70,
        rx: -0.055,
      }),
      rod(0.9, 1.1, paint.side, { x: side * 2, y: 9.7, z: 62 }, 12),
      box(0.8, 1.9, 2.6, paint.dark, {
        x: side * 4.6,
        y: 7.2,
        z: 82,
        rz: side * -0.35,
      }),
    ]),
    ...rail(stations, 55, 93, paint.upper),
  ];
  return {
    stations,
    hull: fuse(hullForm(stations, paint, { draft: 9 }), []),
    aft: fuse([], aft),
    fore: fuse([], fore),
  };
}

export interface CarrierLook {
  length: number;
  beam: number;
  deck: number;
  island: "port" | "starboard";
  size: number;
  funnel: "down" | "stack" | "island";
  paint?: Paint;
  open?: boolean;
  sun?: boolean;
  burnt?: "fore" | "holes" | "struck";
}

export function carrier(look: CarrierLook) {
  const paint = look.paint ?? KURE;
  const L = look.length;
  const half = L / 2;
  const w = look.beam;
  const top = look.deck;
  const hangar = top - 5.4;
  const stations: Station[] = [
    [-0.5, 0.2, 0.05, 0.4],
    [-0.47, 0.34, 0.2, 0.5],
    [-0.4, 0.45, 0.38, 0.7],
    [-0.25, 0.5, 0.48, 0.88],
    [0, 0.5, 0.5, 0.95],
    [0.2, 0.48, 0.45, 0.88],
    [0.34, 0.38, 0.3, 0.7],
    [0.43, 0.26, 0.15, 0.45],
    [0.485, 0.13, 0.04, 0.2],
    [0.505, 0.03, 0.01, 0.1],
  ].map(([z, deck, water, keel]) => ({
    z: z! * L * 0.97,
    deck: deck! * w,
    water: water! * w,
    high: hangar - 1.4 + Math.max(0, z! - 0.3) * 6,
    keel: keel!,
  }));
  const parts: Part[] = [];
  const wide = w * 0.52;
  const plan: [number, number][] = [
    [-wide * 0.7, half],
    [wide * 0.7, half],
    [wide * 0.98, half - L * 0.13],
    [wide, half - L * 0.2],
    [wide, -half + L * 0.1],
    [wide * 0.86, -half],
    [-wide * 0.86, -half],
    [-wide, -half + L * 0.1],
    [-wide, half - L * 0.2],
    [-wide * 0.98, half - L * 0.13],
  ];
  parts.push(prism(plan, top - 0.9, top, look.sun ? 0x82735c : paint.deck));
  if (look.sun) {
    parts.push(
      rod(9.4, 0.06, 0xd8d3c4, { y: top + 0.05, z: half - 30 }, 40),
      rod(8.2, 0.06, 0x8f1f1a, { y: top + 0.1, z: half - 30 }, 40)
    );
    for (const x of [-0.3, 0, 0.3])
      for (let i = 0; i < 16; i++)
        parts.push(
          box(0.32, 0.05, L * 0.034, 0xcfcabb, {
            x: x * w,
            y: top + 0.03,
            z: -half + 22 + i * L * 0.046,
          })
        );
  }
  for (const [z, l] of [
    [0.3, 0.05],
    [0.02, 0.05],
    [-0.27, 0.05],
  ] as const)
    for (const s of [-1, 1])
      parts.push(
        box(0.14, 0.04, L * l, paint.dark, {
          x: s * w * 0.2,
          y: top + 0.03,
          z: z * L,
        }),
        box(w * 0.4, 0.04, 0.14, paint.dark, {
          y: top + 0.03,
          z: z * L + (s * L * l) / 2,
        })
      );
  if (look.burnt) {
    const fore = look.burnt === "fore";
    const spots: [number, number, number][] = fore
      ? [
          [0, L * 0.3, 15],
          [2, L * 0.2, 12],
          [-3, L * 0.38, 10],
        ]
      : look.burnt === "struck"
        ? [
            [4, -L * 0.2, 2.6],
            [-4, L * 0.05, 3.4],
            [3, L * 0.27, 2.2],
          ]
        : [
            [2, -L * 0.28, 10],
            [-3, L * 0.02, 11],
            [1, L * 0.2, 9],
          ];
    for (const [k, [x, z, r]] of spots.entries()) {
      parts.push(
        rod(r * 0.8, 0.08, 0x0d0c0b, { x, y: top + 0.12, z, sz: 1.3 }, 11),
        rod(r * 1.5, 0.05, 0x201e1d, { x, y: top + 0.07, z, sz: 1.4 }, 13)
      );
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + k;
        const s = Math.min(1, r / 7) * (2.4 + ((i * 7) % 5) * 0.7);
        parts.push(
          box(s, 0.2, s * 1.3, i % 3 ? 0x2b2622 : 0x54473a, {
            x: x + Math.cos(a) * r * 0.86,
            y: top + s * 0.4,
            z: z + Math.sin(a) * r * 1.1,
            rx: Math.sin(a) * 0.95,
            rz: -Math.cos(a) * 0.95,
          })
        );
      }
    }
    if (fore)
      parts.push(
        box(w * 0.55, 0.5, 13, 0x3a332c, {
          y: top + 5.6,
          z: L * 0.09,
          rx: -1.05,
        })
      );
  }
  parts.push(
    box(w * 0.84, 5.2, L * 0.68, paint.side, {
      y: hangar + 2.2,
      z: -L * 0.02,
    }),
    box(w * 0.7, 4.6, L * 0.1, paint.side, { y: hangar + 2, z: L * 0.35 }),
    box(w * 0.66, 4.6, L * 0.09, paint.side, { y: hangar + 2, z: -L * 0.4 })
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = -L * 0.32 + i * L * 0.075;
      parts.push(
        box(w * 0.02, 3, L * 0.052, look.open ? 0x15181a : paint.dark, {
          x: side * w * 0.424,
          y: hangar + 2.4,
          z,
        }),
        box(1.6, 0.5, L * 0.06, paint.side, {
          x: side * w * 0.5,
          y: top - 2.2,
          z,
        })
      );
    }
    for (const z of [half - 5, half - 14, -half + 5, -half + 14])
      for (const x of [0.18, 0.38])
        parts.push(
          strut(
            [side * w * x * 0.8, hangar - 1.5, z * 0.96],
            [side * w * x, top - 1, z],
            0.42,
            paint.side,
            7
          )
        );
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * L * 0.135;
      parts.push(
        rod(2.4, 0.5, paint.side, { x: side * w * 0.57, y: top - 2.6, z }, 14),
        box(1.6, 1.3, 1.8, paint.side, {
          x: side * w * 0.57,
          y: top - 1.7,
          z,
        }),
        ...[-0.4, 0.4].map((o) =>
          tube(
            0.14,
            0.11,
            4.6,
            paint.dark,
            {
              x: side * (w * 0.57 + 1.5),
              y: top + 0.1,
              z: z + o,
              rx: -0.7,
              ry: side * 1.2,
            },
            6
          )
        )
      );
    }
    parts.push(
      box(0.5, 0.12, L * 0.9, paint.dark, {
        x: side * wide * 0.97,
        y: top + 0.02,
        z: -L * 0.03,
      })
    );
  }
  const s = look.size;
  const ix = (look.island === "port" ? 1 : -1) * (wide + 1.4 * s - 1);
  const iz = look.island === "port" ? L * 0.02 : L * 0.11;
  if (look.funnel === "island") {
    parts.push(
      box(5 * s, 9 * s, 26 * s, paint.upper, {
        x: ix,
        y: top + 4.5 * s,
        z: iz,
      }),
      box(4.6 * s, 8 * s, 15 * s, paint.upper, {
        x: ix,
        y: top + 12 * s,
        z: iz - 5 * s,
      }),
      box(4.2 * s, 0.9, 14 * s, paint.dark, {
        x: ix,
        y: top + 16.3 * s,
        z: iz - 5 * s,
      }),
      box(5.6 * s, 2.4 * s, 7 * s, paint.upper, {
        x: ix,
        y: top + 10.4 * s,
        z: iz + 9 * s,
      }),
      box(5.7 * s, 0.8 * s, 7.1 * s, paint.dark, {
        x: ix,
        y: top + 10.7 * s,
        z: iz + 9 * s,
      }),
      strut(
        [ix, top + 11 * s, iz + 6 * s],
        [ix, top + 31 * s, iz + 5 * s],
        0.45,
        paint.upper,
        8
      ),
      box(4 * s, 1.6 * s, 4 * s, paint.upper, {
        x: ix,
        y: top + 20 * s,
        z: iz + 5.6 * s,
      }),
      box(4.6 * s, 3 * s, 0.3, paint.dark, {
        x: ix,
        y: top + 28 * s,
        z: iz + 5 * s,
      })
    );
  } else {
    parts.push(
      box(3.6 * s, 3 * s, 11 * s, paint.upper, {
        x: ix,
        y: top + 1.5 * s,
        z: iz,
      }),
      box(3.9 * s, 2.5 * s, 8 * s, paint.upper, {
        x: ix,
        y: top + 4.2 * s,
        z: iz + 0.8 * s,
      }),
      box(4 * s, 0.9 * s, 8.1 * s, paint.dark, {
        x: ix,
        y: top + 4.6 * s,
        z: iz + 0.8 * s,
      }),
      box(3.4 * s, 2 * s, 5.4 * s, paint.upper, {
        x: ix,
        y: top + 6.5 * s,
        z: iz + 1.4 * s,
      }),
      box(4.4 * s, 0.2, 6.6 * s, paint.upper, {
        x: ix,
        y: top + 7.6 * s,
        z: iz + 1.4 * s,
      }),
      strut(
        [ix, top + 5 * s, iz - 2 * s],
        [ix, top + 19 * s, iz - 2.6 * s],
        0.26,
        paint.upper
      ),
      strut(
        [ix, top + 5 * s, iz - 5 * s],
        [ix, top + 13 * s, iz - 2.4 * s],
        0.18,
        paint.upper
      ),
      strut(
        [ix - 2.6, top + 15 * s, iz - 2.4 * s],
        [ix + 2.6, top + 15 * s, iz - 2.4 * s],
        0.1,
        paint.upper,
        4
      )
    );
    const fz = L * 0.05;
    for (let k = 0; k < 6; k++) {
      const u = k / 5;
      parts.push(
        rod(
          3.4,
          3.2,
          paint.side,
          {
            sz: 1.9,
            x: -(w * 0.5 + 1.5 + u * 5),
            y: top - 3.6 - u * u * 3.4,
            z: fz,
            rz: -1.1 + u * 0.9,
          },
          16
        )
      );
    }
    parts.push(
      rod(
        3.1,
        0.4,
        paint.dark,
        {
          sz: 1.9,
          x: -(w * 0.5 + 7.1),
          y: top - 8.6,
          z: fz,
          rz: -0.2,
        },
        16
      )
    );
  }
  return fuse(hullForm(stations, paint, { draft: 9, wall: 0.3 }), parts);
}

export function escort(
  length = 118,
  paint: Paint = KURE,
  mounts: [number, number, number][] = [
    [0.33, 0, 2],
    [-0.24, Math.PI, 2],
    [-0.35, Math.PI, 2],
  ]
) {
  const b = length * 0.046;
  const stations: Station[] = [
    [-0.5, 0.55, 0.3, 2.9],
    [-0.42, 0.8, 0.68, 2.9],
    [-0.2, 0.98, 0.95, 3],
    [0.08, 1, 1, 3.1],
    [0.22, 0.96, 0.9, 3.4],
    [0.221, 0.94, 0.9, 5.7],
    [0.34, 0.72, 0.55, 6.1],
    [0.44, 0.4, 0.2, 6.7],
    [0.5, 0.05, 0.01, 7.2],
  ].map(([z, deck, water, high]) => ({
    z: z! * length,
    deck: deck! * b,
    water: water! * b,
    high: high!,
    keel: 0.7,
  }));
  const parts: Part[] = [];
  for (const [z, facing, guns] of mounts)
    parts.push(
      ...turret(z * length, z > 0.22 ? 7 : 4, guns, facing, paint, {
        size: 0.42,
        reach: 5.6,
        lift: 0.1,
      })
    );
  const l = length;
  parts.push(
    box(b * 1.25, 3.2, l * 0.07, paint.upper, { y: 7.4, z: l * 0.225 }),
    box(b * 1.05, 2.6, l * 0.05, paint.upper, { y: 10.2, z: l * 0.222 }),
    box(b * 1.08, 0.8, l * 0.051, paint.dark, { y: 10.6, z: l * 0.222 }),
    box(b * 0.8, 1.8, l * 0.035, paint.upper, { y: 12.3, z: l * 0.218 }),
    strut([0, 8, l * 0.17], [0, 24, l * 0.16], 0.25, paint.upper),
    strut([-1.8, 5, l * 0.14], [0, 17, l * 0.163], 0.16, paint.upper),
    strut([1.8, 5, l * 0.14], [0, 17, l * 0.163], 0.16, paint.upper),
    strut([-3.2, 19, l * 0.162], [3.2, 19, l * 0.162], 0.09, paint.upper, 4),
    strut([0, 4, -l * 0.17], [0, 16, -l * 0.175], 0.2, paint.upper),
    box(b * 0.95, 2.2, l * 0.14, paint.upper, { y: 4.2, z: -l * 0.13 }),
    ...funnel(l * 0.105, 3.4, 11.4, 1.35, paint, 1.5),
    ...funnel(-l * 0.02, 3.4, 10.8, 1.35, paint, 1.4)
  );
  for (const z of [0.045, -0.075])
    parts.push(
      rod(1.1, 0.7, paint.side, { y: 3.7, z: z * l }, 12),
      ...[-1.1, 0, 1.1].map((x) =>
        tube(0.32, 0.32, 8, paint.dark, { x, y: 4.6, z: z * l }, 8)
      )
    );
  for (const side of [-1, 1])
    parts.push(
      ...boat(side * b * 0.86, 5.2, l * 0.1, 7),
      ...boat(side * b * 0.86, 5, -l * 0.045, 7)
    );
  return fuse(hullForm(stations, paint, { draft: 4, boot: 0.6 }), [
    ...parts,
    ...rail(stations, -l * 0.5, l * 0.51, paint.upper),
  ]);
}

export function tank(): BufferGeometry {
  return fuse(
    [
      [
        spindle(
          [
            [0, 0.5],
            [0.92, 0.5],
            [1, 0.02],
          ],
          28
        ).rotateX(-HALF_PI),
        0xb9b7ab,
      ],
    ],
    []
  );
}
