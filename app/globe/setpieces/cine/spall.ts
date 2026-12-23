import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  OctahedronGeometry,
} from "three";
import type { Fx, Window } from "./fx";
import { Herd } from "./landing";
import { noise } from "./shots";
import type { CineStage } from "./stage";

const M = 0.001;
const SMOKE = 0;
const GLOW = 2;
const FALL = 9.8;

type Spot = readonly [x: number, y: number, z: number];

export interface Toss {
  at: number;
  from: Spot;
  count: number;
  up: readonly [least: number, most: number];
  out: number;
  size: readonly [least: number, most: number];
  push?: readonly [x: number, z: number];
  spread?: number;
  window: Window;
}

interface Chip {
  at: number;
  land: number;
  from: Spot;
  go: Spot;
  spin: Spot;
  size: number;
  kind: number;
  to: number;
}

function splinter(seed: number, [long, wide, deep]: Spot, hexes: number[]) {
  const geometry: BufferGeometry = new OctahedronGeometry(0.5, 0);
  const place = geometry.getAttribute("position") as BufferAttribute;
  const tones = new Float32Array(place.count * 3);
  const tone = new Color();
  for (let i = 0; i < place.count; i++) {
    const x = place.getX(i);
    const y = place.getY(i);
    const z = place.getZ(i);
    const key =
      Math.round(x * 2) * 3.1 +
      Math.round(y * 2) * 7.3 +
      Math.round(z * 2) * 13.7;
    const bend = (n: number) => 0.62 + 0.76 * noise(key + seed * n);
    place.setXYZ(
      i,
      (x * bend(1.3) + 0.22 * (noise(key + seed) - 0.5)) * wide,
      (y * bend(2.9) + 0.18 * (noise(key + seed * 5) - 0.5)) * deep,
      z * bend(4.7) * long
    );
    tone
      .set(hexes[Math.floor(i / 3) % hexes.length]!)
      .multiplyScalar(0.82 + 0.36 * noise(Math.floor(i / 3) * 3.7 + seed));
    tones.set([tone.r, tone.g, tone.b], i * 3);
  }
  geometry.deleteAttribute("uv");
  geometry.setAttribute("color", new BufferAttribute(tones, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export class Shards {
  private readonly herds: Herd[];
  private readonly chips: Chip[] = [];

  constructor(stage: CineStage, count: number) {
    this.herds = [
      splinter(2.3, [1, 0.2, 0.14], [0x4a3a2a, 0x5c4a36]),
      splinter(5.9, [1, 0.62, 0.34], [0x6f6353, 0x5a5044, 0x7c6b58]),
      splinter(8.1, [1, 0.42, 0.5], [0x6b4334, 0x57392e]),
    ].map((geometry) => new Herd(stage, geometry, count));
  }

  toss({
    at,
    from,
    count,
    up,
    out,
    size,
    push = [0, 0],
    spread = 0.6,
    window,
  }: Toss) {
    const [x, y, z] = from;
    for (let i = 0; i < count; i++) {
      const n = (k: number) => noise(i * k + at * 7.31 + x);
      const a = n(3.7) * Math.PI * 2;
      const v = out * (0.25 + 0.75 * n(5.3));
      const lift = up[0] + (up[1] - up[0]) * n(7.9) ** 1.4;
      const high = Math.max(0.1, y + spread * (n(2.9) - 0.5));
      this.chips.push({
        at: at + 0.03 * n(9.1),
        land: (lift + Math.sqrt(lift * lift + 2 * FALL * high)) / FALL,
        from: [x + spread * (n(4.3) - 0.5), high, z + spread * (n(6.7) - 0.5)],
        go: [
          Math.cos(a) * v + push[0] * n(8.3),
          lift,
          Math.sin(a) * v + push[1] * n(8.9),
        ],
        spin: [5 + 9 * n(1.9), 7 + 12 * n(2.3), 4 + 7 * n(3.1)],
        size: size[0] + (size[1] - size[0]) * n(6.1) ** 2,
        kind: i % this.herds.length,
        to: window[1],
      });
    }
  }

  begin() {
    for (const herd of this.herds) herd.begin();
  }

  draw(t: number) {
    for (const { at, land, from, go, spin, size, kind, to } of this.chips) {
      const age = t - at;
      if (age <= 0 || age >= land || t >= to) continue;
      const slow = (1 - Math.exp(-0.5 * age)) / 0.5;
      this.herds[kind]!.put(
        (from[0] + go[0] * slow) * M,
        (from[1] + go[1] * age - 0.5 * FALL * age * age) * M,
        (from[2] + go[2] * slow) * M,
        spin[0] * age + from[0] * 9,
        spin[1] * age + from[2] * 7,
        spin[2] * age,
        size
      );
    }
  }

  end() {
    for (const herd of this.herds) herd.end();
  }
}

export function spurt(
  fx: Fx,
  at: number,
  [x, z]: readonly [number, number],
  s: number,
  aside: number,
  [from, to]: Window
) {
  const n = (i: number, k: number) => noise(i * k + at * 5.7);
  fx.add({
    kind: GLOW,
    birth: at,
    life: 0.1,
    x: x * M,
    y: 0.7 * s * M,
    z: z * M,
    size: 0.0044 * s,
    grow: 0.0016 * s,
    heat: 1,
    cool: 0.22,
    from,
    to,
  });
  for (let i = 0; i < 24; i++) {
    const a = n(i, 3.3) * Math.PI * 2;
    const up = (0.003 + 0.0075 * n(i, 5.7) ** 1.3) * Math.sqrt(s);
    fx.add({
      kind: SMOKE,
      birth: at + 0.05 * n(i, 2.1),
      life: 0.42 + 0.5 * n(i, 9.1),
      x: (x + 0.9 * s * (n(i, 4.3) - 0.5)) * M,
      y: 0,
      z: (z + 0.9 * s * (n(i, 6.1) - 0.5)) * M,
      vx: Math.cos(a) * up * 0.24 + aside * 0.0016,
      vz: Math.sin(a) * up * 0.24,
      vy: up,
      drag: 0.7,
      fall: 0.95,
      drift: 0.2,
      size: 0.0005 * s,
      grow: (0.0013 + 0.0009 * n(i, 8.3)) * s,
      tone: 0.1 + 0.09 * n(i, 1.7),
      alpha: 0.9,
      from,
      to,
    });
  }
  for (let i = 0; i < 16; i++)
    fx.add({
      kind: SMOKE,
      birth: at + 0.06 + 0.12 * n(i, 5.3),
      life: 0.75 + 0.35 * n(i, 7.1),
      x: (x + 1.6 * s * (n(i, 3.9) - 0.5)) * M,
      y: 0.0002,
      z: (z + 1.6 * s * (n(i, 8.7) - 0.5)) * M,
      vx: aside * (0.002 + 0.005 * n(i, 3.7)),
      vz: 0.0016 * (n(i, 2.7) - 0.5),
      vy: 0.0004,
      drag: 1.4,
      drift: 0.3,
      size: 0.0006 * s,
      grow: 0.0018 * s,
      tone: 0.26,
      alpha: 0.3,
      from,
      to,
    });
}
