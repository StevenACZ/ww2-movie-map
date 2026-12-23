import type { SeaCraft } from "~~/shared/crafts";
import { Kit } from "./map-kit";

const C = {
  grey: 0x9aa4a8,
  light: 0xb6bfc1,
  dark: 0x59636a,
  deck: 0xa08c69,
  steel: 0x7c878c,
  black: 0x34383a,
  white: 0xe6e3d6,
  buff: 0xcaa75f,
  red: 0x9c4a38,
  hatch: 0x6f6550,
  boat: 0xd8d2bd,
};

/** Metres, x measured from the bow backwards; the waterline is y = 0. */
class Ship extends Kit {
  constructor(
    readonly length: number,
    readonly beam: number,
    readonly deck: number
  ) {
    super();
  }

  X(x: number) {
    return this.length / 2 - x;
  }

  /** Hull with a flared bow; `full` is how far the full beam reaches. */
  hull(
    side: number,
    top: number,
    { bow = 0.26, stern = 0.12, transom = 0.4, sheer = 0.35 } = {}
  ) {
    const L = this.length;
    const b = this.beam / 2;
    const s: number[][] = [];
    for (const u of [0, 0.25, 0.5, 0.75, 1])
      s.push([u * bow * L, b * Math.sin((u * Math.PI) / 2) ** 0.85]);
    s.push([L * (1 - stern), b]);
    s.push([L * (1 - stern * 0.4), b * (0.55 + transom * 0.4)]);
    s.push([L, b * transom]);
    const y = (x: number) =>
      this.deck * (1 + sheer * Math.max(0, 1 - x / (bow * L)) ** 1.6);
    for (let i = 0; i < s.length - 1; i++) {
      const [xa, wa] = s[i] as [number, number];
      const [xb, wb] = s[i + 1] as [number, number];
      const ya = y(xa);
      const yb = y(xb);
      this.quad(
        [this.X(xa), ya, -wa],
        [this.X(xa), ya, wa],
        [this.X(xb), yb, wb],
        [this.X(xb), yb, -wb],
        top,
        [0, 1, 0]
      );
      for (const z of [1, -1]) {
        const lean = 0.86;
        const n: [number, number, number] = [(wb - wa) / (xb - xa), -0.05, z];
        this.quad(
          [this.X(xa), ya, wa * z],
          [this.X(xb), yb, wb * z],
          [this.X(xb), 0, wb * lean * z],
          [this.X(xa + (i ? 0 : L * 0.02)), 0, wa * lean * z],
          side,
          n
        );
      }
    }
    const w = b * transom;
    this.quad(
      [this.X(L), this.deck, -w],
      [this.X(L), this.deck, w],
      [this.X(L), 0, w * 0.86],
      [this.X(L), 0, -w * 0.86],
      side,
      [-1, 0, 0]
    );
  }

  block(
    x: number,
    l: number,
    w: number,
    h: number,
    hex: number,
    up = 0,
    z = 0
  ) {
    this.box(this.X(x), this.deck + up, z, l, h, w, hex, 0.94);
  }

  funnel(x: number, r: number, h: number, hex: number, up = 0, lean = 0) {
    this.post(this.X(x), this.deck + up, 0, r, h, hex, {
      lean,
      cap: C.black,
      long: 1.35,
      top: r * 0.92,
    });
  }

  mast(x: number, h: number, up = 0, w = 0.9) {
    this.box(this.X(x), this.deck + up, 0, w, h, w, C.dark, 0.6);
  }

  /** Gun house; `aim` 1 fires over the bow, -1 over the stern. */
  gun(
    x: number,
    size: number,
    aim: number,
    barrels = 2,
    up = 0,
    hex = C.light
  ) {
    const y = this.deck + up;
    this.post(this.X(x), y, 0, size * 0.62, size * 0.5, hex, {
      top: size * 0.5,
      long: 1.15,
    });
    for (let i = 0; i < barrels; i++)
      this.box(
        this.X(x) + aim * size * 1.15,
        y + size * 0.25,
        (i - (barrels - 1) / 2) * size * 0.34,
        size * 1.5,
        size * 0.13,
        size * 0.13,
        C.dark
      );
  }

  boats(xs: number[], up: number) {
    for (const x of xs)
      for (const s of [1, -1])
        this.box(
          this.X(x),
          this.deck + up,
          s * this.beam * 0.36,
          7,
          2,
          2.6,
          C.boat,
          0.8
        );
  }
}

function freighter(hull: number, house: number, stack: number, deck: number) {
  const s = new Ship(134, 18, 7);
  s.hull(hull, deck, { bow: 0.2, stern: 0.14, transom: 0.35 });
  s.block(9, 12, 10, 3, hull);
  for (const [x, l] of [
    [24, 13],
    [42, 13],
    [84, 12],
    [100, 13],
  ] as const) {
    s.block(x, l, 9, 1.4, C.hatch);
    s.box(s.X(x), s.deck + 1.4, 0, l * 0.86, 0.3, 7.4, 0xb9ac86);
  }
  s.block(64, 21, 16, 5, house);
  s.block(61, 13, 13, 4, house, 5);
  s.block(57, 5, 17, 3, house, 9);
  s.funnel(67, 2.7, 10, stack, 7);
  s.boats([64, 72], 5);
  s.block(123, 11, 11, 4, house);
  for (const x of [33, 92]) {
    s.mast(x, 21, 0, 1.3);
    for (const d of [1, -1])
      for (const z of [2.6, -2.6])
        s.box(s.X(x) - d * 7, s.deck + 7, z, 13, 0.6, 0.6, C.boat);
  }
  return s;
}

function tanker() {
  const s = new Ship(154, 21, 6);
  s.hull(C.black, 0x8d5546, { bow: 0.18, stern: 0.13, transom: 0.4 });
  s.block(9, 14, 13, 4, C.grey);
  s.block(60, 12, 18, 6, C.white);
  s.block(58, 7, 19, 4, C.white, 6);
  s.block(131, 25, 17, 5, C.white);
  s.block(129, 14, 12, 3, C.white, 5);
  s.funnel(133, 3, 9, C.black, 7);
  s.box(s.X(86), s.deck + 2.4, 0, 98, 0.7, 2, C.boat);
  for (const x of [30, 44, 78, 92, 106])
    s.box(s.X(x), s.deck, 0, 1.2, 1.4, 15, C.steel);
  s.mast(34, 17);
  s.mast(100, 17);
  return s;
}

function liner() {
  const s = new Ship(236, 27, 11);
  s.hull(C.steel, C.deck, { bow: 0.24, stern: 0.16, transom: 0.3 });
  s.block(116, 142, 24, 5, C.light);
  s.block(112, 122, 20, 5, C.light, 5);
  s.block(108, 104, 13, 3, C.light, 10);
  for (const x of [78, 108, 138]) s.funnel(x, 5, 15, C.grey, 12, 3);
  s.boats([70, 82, 94, 106, 118, 130, 142, 154], 10);
  s.mast(38, 26);
  s.mast(196, 22);
  return s;
}

function destroyer(kind: "allied" | "ijn" | "ww1") {
  if (kind === "ww1") {
    const s = new Ship(84, 8.4, 3.4);
    s.hull(C.steel, C.dark, { bow: 0.3, transom: 0.5, sheer: 0.7 });
    s.block(14, 15, 6, 2.6, C.grey);
    s.block(21, 5, 6, 4, C.light, 2);
    for (const x of [31, 38, 45, 52]) s.funnel(x, 1.5, 6.4, C.steel, 0);
    s.gun(12, 3, 1, 1, 2.6);
    s.gun(60, 3, -1, 1);
    s.gun(77, 3, -1, 1);
    s.mast(25, 14, 0, 0.7);
    return s;
  }
  const s = new Ship(114, 11.6, 4.2);
  s.hull(C.grey, kind === "ijn" ? 0x7d5f4c : C.steel, {
    bow: 0.34,
    transom: 0.55,
    sheer: 0.7,
  });
  s.block(30, 16, 8, 3, C.light);
  s.block(37, 9, 8.4, 6, C.light, 1);
  s.block(37, 6, 9.4, 2.4, C.grey, 7);
  const funnels = kind === "ijn" ? [49, 65] : [51, 68];
  for (const x of funnels)
    s.funnel(x, kind === "ijn" ? 2.5 : 2.1, 8, C.steel, 0, 2.6);
  for (const x of [59, 77])
    s.box(s.X(x), s.deck + 0.6, 0, 9, 1.7, 3.6, C.dark, 0.9);
  s.mast(43, 17, 3, 0.9);
  s.block(90, 15, 7, 3, C.light);
  s.gun(19, 4, 1, 2);
  if (kind !== "ijn") s.gun(27, 4, 1, 2, 3);
  s.gun(88, 4, -1, 2, 3);
  s.gun(100, 4, -1, 2);
  return s;
}

function corvette() {
  const s = new Ship(63, 10.4, 4.6);
  s.hull(0xb9c6c8, C.steel, {
    bow: 0.34,
    stern: 0.2,
    transom: 0.35,
    sheer: 0.6,
  });
  s.block(26, 15, 7.4, 4, C.white);
  s.block(23, 6, 8.4, 3, 0x9fc1c4, 4);
  s.funnel(33, 1.9, 7.4, 0x9fc1c4, 2);
  s.gun(13, 3.4, 1, 1, 1.6);
  s.mast(19, 14, 0, 0.8);
  s.block(44, 14, 5.6, 2.4, C.white);
  s.box(s.X(57), s.deck, 0, 6, 1.4, 5, C.dark);
  return s;
}

function cruiser() {
  const s = new Ship(188, 19, 6);
  s.hull(C.grey, C.deck, { bow: 0.34, transom: 0.4 });
  s.block(86, 74, 13, 4, C.light);
  s.block(60, 13, 12, 9, C.light, 3);
  s.block(60, 7, 14, 3, C.grey, 12);
  s.funnel(82, 4, 12, C.steel, 3, 2.4);
  s.funnel(106, 3.6, 11, C.steel, 3, 2.4);
  s.mast(70, 24, 3);
  s.mast(114, 20, 3);
  s.gun(32, 7, 1, 3);
  s.gun(45, 7, 1, 3, 3.4);
  s.gun(136, 7, -1, 3, 3.4);
  s.gun(150, 7, -1, 3);
  s.boats([92, 98], 4);
  return s;
}

function dreadnought() {
  const s = new Ship(186, 27, 6.6);
  s.hull(C.steel, C.deck, { bow: 0.3, transom: 0.35 });
  s.block(78, 58, 15, 4, C.grey);
  s.block(56, 11, 13, 8, C.grey, 2);
  s.funnel(68, 3.1, 14, C.steel, 3);
  s.funnel(86, 3.5, 14, C.steel, 3);
  s.gun(32, 9, 1, 2);
  s.gun(45, 9, 1, 2, 4);
  s.gun(103, 9, -1, 2, 1);
  s.gun(130, 9, -1, 2, 4);
  s.gun(144, 9, -1, 2);
  s.mast(61, 30, 6, 1.5);
  s.mast(94, 22, 3, 1.2);
  return s;
}

function battleship(kind: "allied" | "bismarck" | "yamato") {
  const big = kind === "yamato";
  const twin = kind === "bismarck";
  const s = new Ship(big ? 263 : 248, big ? 39 : 35, 8);
  s.hull(C.grey, big ? 0xb39a72 : C.deck, { bow: 0.36, transom: 0.35 });
  const barrels = twin ? 2 : 3;
  const size = twin ? 12.5 : 15;
  s.block(128, 66, 24, 5, C.light);
  s.block(98, 17, 18, 12, C.light, 4);
  s.block(98, 9, 12, 12, C.light, 14);
  if (big) s.block(98, 5, 14, 4, C.grey, 25);
  s.funnel(big ? 120 : 126, big ? 7 : 6.4, 15, C.steel, 5, big ? 6 : 0);
  if (!big && !twin) s.funnel(144, 6, 14, C.steel, 5);
  s.block(twin ? 158 : 160, 12, 14, 7, C.light, 4);
  s.mast(108, 38, 5, 1.8);
  s.gun(56, size, 1, barrels);
  s.gun(76, size, 1, barrels, 5);
  s.gun(180, size, -1, barrels, twin ? 5 : 1);
  if (twin) s.gun(199, size, -1, barrels);
  for (const x of [116, 130, 144])
    for (const z of [1, -1])
      s.post(s.X(x), s.deck + 3, z * 13, 3.2, 3.4, C.light, { top: 2.4 });
  return s;
}

function carrier(kind: "us" | "uk" | "ijn") {
  const s = new Ship(258, 29, 14);
  s.hull(C.grey, C.steel, { bow: 0.24, transom: 0.5, sheer: 0 });
  const deck = kind === "us" ? 0x6f8494 : kind === "uk" ? 0x8b9496 : 0xc2a36c;
  const y = s.deck + 3;
  const w = 17;
  const plan = [
    [s.X(7), -w * 0.62],
    [s.X(7), w * 0.62],
    [s.X(46), w * 0.94],
    [s.X(232), w * 0.94],
    [s.X(254), w * 0.7],
    [s.X(254), -w * 0.7],
    [s.X(232), -w],
    [s.X(46), -w],
  ];
  s.sheet(plan, y, deck);
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length]!;
    s.quad(
      [a[0]!, y, a[1]!],
      [b[0]!, y, b[1]!],
      [b[0]!, y - 3, b[1]!],
      [a[0]!, y - 3, a[1]!],
      C.dark,
      [(b[1]! - a[1]!) * -1, 0, b[0]! - a[0]!]
    );
  });
  const line = (x: number, l: number, z: number, t: number, hex: number) =>
    s.sheet(
      [
        [s.X(x), z - t],
        [s.X(x), z + t],
        [s.X(x + l), z + t],
        [s.X(x + l), z - t],
      ],
      y + 0.5,
      hex
    );
  if (kind === "ijn") {
    for (const z of [-7, 0, 7]) line(44, 178, z, 0.6, C.white);
    s.dot(s.X(27), y + 0.5, 0, 8.4, C.white, 14);
    s.dot(s.X(27), y + 1, 0, 7.4, 0xc7352c, 14);
  } else for (let x = 16; x < 238; x += 17) line(x, 10, 0, 0.75, C.white);
  for (const x of [62, 128, 196])
    line(x, 13, 0, 7, kind === "ijn" ? 0xa98c5a : 0x5c6f7e);
  const long = kind === "ijn" ? 18 : 34;
  const island = (kind === "ijn" ? 1 : 1) * 14.4;
  s.box(s.X(112), y, island, long, 9, 6, C.light, 0.95);
  s.box(s.X(104), y + 9, island, long * 0.36, 7, 5, C.light, 0.9);
  if (kind === "ijn") s.box(s.X(136), y - 4, island + 5, 15, 5, 5, C.steel);
  else
    s.post(s.X(120), y + 7, island, 3.4, 10, C.steel, {
      cap: C.black,
      long: 2.1,
    });
  s.box(s.X(105), y + 14, island, 1.4, 17, 1.4, C.dark, 0.6);
  const tint = kind === "ijn" ? 0xd8dac6 : kind === "us" ? 0x456187 : 0x66734f;
  for (let i = 0; i < 6; i++) {
    const x = s.X(190 + i * 9.5);
    const z = i % 2 ? 6.5 : -5.5;
    s.box(x, y, z, 8.4, 1.8, 1.7, tint, 0.8);
    s.box(x + 1, y + 1, z, 2.6, 0.7, 10.6, tint, 0.95);
    s.box(x - 3.6, y + 1, z, 1.4, 0.6, 4, tint);
  }
  return s;
}

function landing() {
  const s = new Ship(100, 15.4, 5.4);
  s.hull(C.steel, C.grey, { bow: 0.12, stern: 0.1, transom: 0.8, sheer: 0.5 });
  s.block(82, 17, 13, 4, C.light);
  s.block(80, 9, 9, 4, C.light, 4);
  s.funnel(87, 1.6, 4, C.steel, 6);
  s.mast(76, 15, 4);
  for (let i = 0; i < 5; i++)
    for (const z of [3.4, -3.4])
      s.box(s.X(20 + i * 10.6), s.deck, z, 6.4, 2.5, 2.8, 0x7c7d55, 0.8);
  s.boats([70], 1);
  return s;
}

function submarine(kind: "vii" | "ww1" | "gato" | "iboat") {
  const size = { vii: 67, ww1: 64, gato: 95, iboat: 108 }[kind];
  const s = new Ship(size, 6.6, 1.9);
  const hull =
    kind === "gato" ? 0x8b98a0 : kind === "iboat" ? 0x8a9499 : 0xaab5b8;
  const deck = kind === "gato" ? 0x66727a : 0x76807f;
  const L = size;
  const r = kind === "gato" || kind === "iboat" ? 4 : 3.2;
  s.body(
    [
      [0, 0.1, 1.2, 0.9],
      [0.07, 0.4, 0.7, 1.2],
      [0.22, 0.9, 0.1, 1.7],
      [0.42, 1.05, 0, 1.8],
      [0.62, 1, 0, 1.75],
      [0.84, 0.62, 0, 1.4],
      [1, 0.08, 0, 0.8],
    ].map(([u, w, y, h]) => [s.X(u! * L), w! * r, y!, h!]),
    hull,
    hull,
    0,
    10
  );
  s.sheet(
    [
      [s.X(L * 0.005), 0],
      [s.X(L * 0.1), r * 0.36],
      [s.X(L * 0.4), r * 0.5],
      [s.X(L * 0.7), r * 0.46],
      [s.X(L * 0.97), r * 0.08],
      [s.X(L * 0.97), -r * 0.08],
      [s.X(L * 0.7), -r * 0.46],
      [s.X(L * 0.4), -r * 0.5],
      [s.X(L * 0.1), -r * 0.36],
    ],
    2.15,
    deck
  );
  const tower = L * 0.47;
  const long = kind === "ww1" ? 6 : kind === "gato" ? 13 : 9;
  s.post(s.X(tower), 1.9, 0, r * 0.42, kind === "ww1" ? 3.4 : 4.6, hull, {
    long: long / r / 0.84,
    top: r * 0.38,
    cap: C.dark,
    sides: 9,
  });
  s.box(s.X(tower + long * 0.75), 3.4, 0, long * 0.6, 0.8, r * 0.95, C.dark);
  s.box(s.X(tower), 6, 0, 0.7, kind === "gato" ? 7 : 4.4, 0.7, C.dark);
  const gun = (x: number) => {
    s.post(s.X(x), 2.1, 0, 0.8, 1.2, C.dark);
    s.box(s.X(x) + 2.4, 3, 0, 5.4, 0.55, 0.55, C.dark);
  };
  gun(L * (kind === "gato" ? 0.63 : 0.35));
  if (kind === "ww1" || kind === "iboat") gun(L * 0.62);
  s.box(s.X(L * 0.96), 0.2, 0, 2.4, 1.6, 0.4, C.dark);
  return s;
}

const BUILD: Record<SeaCraft, () => Ship> = {
  merchant: () => freighter(C.grey, C.light, C.steel, 0x9c7f5e),
  maru: () => freighter(C.black, C.white, C.buff, 0xa8694c),
  tanker,
  liner,
  landing,
  corvette,
  destroyer: () => destroyer("allied"),
  destroyerIjn: () => destroyer("ijn"),
  destroyerWw1: () => destroyer("ww1"),
  cruiser,
  dreadnought,
  battleship: () => battleship("allied"),
  bismarck: () => battleship("bismarck"),
  yamato: () => battleship("yamato"),
  carrierUs: () => carrier("us"),
  carrierUk: () => carrier("uk"),
  carrierIjn: () => carrier("ijn"),
  uboatWw1: () => submarine("ww1"),
  uboatVii: () => submarine("vii"),
  gato: () => submarine("gato"),
  iboat: () => submarine("iboat"),
  sClass: () => submarine("vii"),
};

export function isSea(id: string): id is SeaCraft {
  return id in BUILD;
}

export function buildSea(id: SeaCraft) {
  const s = BUILD[id]();
  return { geometry: s.build(s.length), metres: s.length };
}
