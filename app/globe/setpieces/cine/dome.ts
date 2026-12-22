import {
  type BufferGeometry,
  CylinderGeometry,
  Quaternion,
  Vector3,
} from "three";
import { box, model, type Part, part, rod } from "../../arsenal/parts";
import { noise } from "./shots";

const M = 0.001;
const UP = new Vector3(0, 1, 0);

export function beam(
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
  hex: number,
  sides = 5
): Part {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const axis = to.clone().sub(from);
  const geometry = new CylinderGeometry(radius, radius, axis.length(), sides);
  geometry.applyQuaternion(
    new Quaternion().setFromUnitVectors(UP, axis.normalize())
  );
  const mid = from.add(to).multiplyScalar(0.5);
  return part(geometry, hex, { x: mid.x, y: mid.y, z: mid.z });
}

interface WallOptions {
  floors: number;
  bays: number;
  storey: number;
  hex: number;
  keep?: (u: number) => number;
  solid?: number;
}

function wall(
  parts: Part[],
  ax: number,
  az: number,
  bx: number,
  bz: number,
  options: WallOptions
) {
  const { floors, bays, storey, hex } = options;
  const length = Math.hypot(bx - ax, bz - az);
  const ry = Math.atan2(-(bz - az), bx - ax);
  const bay = length / bays;
  const solid = options.solid ?? 0.4;
  const put = (
    u: number,
    y: number,
    w: number,
    h: number,
    d = 0.55,
    tint = hex
  ) =>
    parts.push(
      box(w * M, h * M, d * M, tint, {
        x: (ax + (bx - ax) * u) * M,
        y: y * M,
        z: (az + (bz - az) * u) * M,
        ry,
      })
    );
  for (let i = 0; i <= bays; i++) {
    const u = i / bays;
    const top = floors * storey * (options.keep?.(u) ?? 1);
    if (top > 0.4) put(u, top / 2, bay * solid, top, 0.75);
  }
  for (let i = 0; i < bays; i++) {
    const u = (i + 0.5) / bays;
    const top = floors * storey * (options.keep?.(u) ?? 1);
    for (let f = 0; f <= floors; f++) {
      const y = f * storey;
      if (y > top + 0.1) break;
      const h = f === 0 ? 1.2 : 1.55;
      put(u, y + h / 2 - (f ? 0.7 : 0), bay, h, 0.6);
      if (!options.keep && f < floors)
        put(u, y + storey * 0.55, bay * 0.6, storey * 0.6, 0.12, 0x2b3134);
    }
  }
}

export function promotionHall(ruined: boolean): BufferGeometry {
  const parts: Part[] = [];
  const stone = ruined ? 0x9c8d7a : 0xb9ab94;
  const storey = 4.1;
  const broken = (seed: number, low: number, high: number) =>
    ruined
      ? (u: number) => {
          const at = u * 4.2 + seed * 3.7;
          const i = Math.floor(at);
          const f = at - i;
          const v =
            (noise(i) * (1 - f) + noise(i + 1) * f) * 0.8 +
            noise(Math.floor(u * 23) + seed * 3) * 0.2;
          return low + (high - low) * v;
        }
      : undefined;
  const wing = (z0: number, z1: number, seed: number) => {
    const near = Math.abs(z0) < Math.abs(z1) ? 0 : 1;
    const shape = (lo: number, hi: number, s: number) => {
      const cut = broken(s, lo, hi);
      return cut && ((u: number) => cut(u) * (1 - 0.35 * Math.abs(u - near)));
    };
    wall(parts, -7, z0, -7, z1, {
      floors: 3,
      bays: 7,
      storey,
      hex: stone,
      keep: shape(0.6, 1.1, seed),
    });
    wall(parts, 9, z0, 9, z1, {
      floors: 3,
      bays: 7,
      storey,
      hex: stone,
      keep: shape(0.12, 0.85, seed + 2),
    });
    const end = Math.abs(z0) > Math.abs(z1) ? z0 : z1;
    wall(parts, -7, end, 9, end, {
      floors: 3,
      bays: 5,
      storey,
      hex: stone,
      keep: broken(seed + 5, 0.2, 0.75),
    });
    if (!ruined)
      parts.push(
        box(16.6 * M, 0.8 * M, Math.abs(z1 - z0) * M, 0x5d6a66, {
          x: 1 * M,
          y: (storey * 3 + 0.3) * M,
          z: ((z0 + z1) / 2) * M,
        })
      );
  };
  wing(-7, -26, 1);
  wing(7, 26, 11);
  const sides = 14;
  const rx = 6.4;
  const rz = 8.2;
  const drum = 17.4;
  const cx = -4.6;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const b = ((i + 1) / sides) * Math.PI * 2;
    wall(
      parts,
      cx + Math.cos(a) * rx,
      Math.sin(a) * rz,
      cx + Math.cos(b) * rx,
      Math.sin(b) * rz,
      {
        floors: 4,
        bays: 1,
        storey: drum / 4,
        hex: stone,
        solid: 0.62,
        keep: ruined ? () => 0.985 + noise(i * 7) * 0.04 : undefined,
      }
    );
  }
  const ribs = 14;
  const steel = ruined ? 0x3b3a37 : 0x5f7f76;
  const point = (a: number, e: number): [number, number, number] => [
    (cx + Math.cos(a) * rx * Math.cos(e)) * M,
    (drum + 1.2 + Math.sin(e) * 6.6) * M,
    Math.sin(a) * rz * Math.cos(e) * M,
  ];
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    parts.push(
      beam(
        [(cx + Math.cos(a) * rx) * M, drum * 0.97 * M, Math.sin(a) * rz * M],
        point(a, 0),
        0.16 * M,
        steel
      )
    );
    for (let k = 0; k < 6; k++)
      parts.push(
        beam(
          point(a, (k / 6) * 1.5),
          point(a, ((k + 1) / 6) * 1.5),
          0.17 * M,
          steel
        )
      );
    for (const e of [0, 0.42, 0.82, 1.18])
      parts.push(
        beam(
          point(a, e),
          point(((i + 1) / ribs) * Math.PI * 2, e),
          0.13 * M,
          steel
        )
      );
  }
  if (!ruined)
    for (let k = 0; k < 7; k++) {
      const e0 = (k / 7) * 1.5;
      const e1 = ((k + 1) / 7) * 1.5;
      parts.push(
        part(
          new CylinderGeometry(
            Math.cos(e1) * 1.01,
            Math.cos(e0) * 1.01,
            (Math.sin(e1) - Math.sin(e0)) * 6.6 * M,
            20,
            1,
            true
          ).scale(rx * M, 1, rz * M),
          0x5f8a7e,
          {
            x: cx * M,
            y: (drum + 1.2 + ((Math.sin(e0) + Math.sin(e1)) / 2) * 6.6) * M,
          }
        )
      );
    }
  parts.push(
    rod(0.9 * M, 1.4 * M, steel, { x: cx * M, y: (drum + 8.2) * M }, 8, 0.5 * M)
  );
  if (ruined)
    for (let i = 0; i < 150; i++) {
      const s = 0.4 + noise(i * 3) * 1.7;
      const inside = noise(i * 5 + 1);
      parts.push(
        box(s * M, s * 0.55 * M, s * 0.8 * M, i % 3 ? 0x7d6f5f : 0x685d51, {
          x: (-10 + inside * 24) * M,
          y: noise(i * 7) * 1.3 * M,
          z: (-31 + noise(i * 11) * 62) * M,
          ry: i,
          rz: noise(i) - 0.5,
        })
      );
    }
  return model(parts);
}
