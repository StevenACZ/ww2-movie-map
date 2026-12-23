import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";
import type { Site } from "./ruins";
import { noise } from "./shots";

type Dot = [x: number, z: number];

export const SPAN = 3.2;

const ROOFS = ["#4d4642", "#5b4a40", "#454548", "#665447", "#50504e"];
const LIT = ["#7b6f66", "#8a6f5e", "#6d6f73", "#957a66", "#7c7c78"];

function split(shape: Dot[], at: Dot, dx: number, dz: number): [Dot[], Dot[]] {
  const left: Dot[] = [];
  const right: Dot[] = [];
  const side = ([x, z]: Dot) => (x - at[0]) * dz - (z - at[1]) * dx;
  shape.forEach((p, i) => {
    const q = shape[(i + 1) % shape.length]!;
    const a = side(p);
    const b = side(q);
    (a >= 0 ? left : right).push(p);
    if (a >= 0 !== b >= 0) {
      const u = a / (a - b);
      const mid: Dot = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
      left.push(mid);
      right.push(mid);
    }
  });
  return [left, right];
}

function area(shape: Dot[]) {
  return Math.abs(
    shape.reduce((sum, [x, z], i) => {
      const [a, b] = shape[(i + 1) % shape.length]!;
      return sum + x * b - a * z;
    }, 0) / 2
  );
}

function middle(shape: Dot[]): Dot {
  const n = shape.length;
  return [
    shape.reduce((sum, p) => sum + p[0], 0) / n,
    shape.reduce((sum, p) => sum + p[1], 0) / n,
  ];
}

export function borough(size: number) {
  const half = SPAN / 2;
  const blocks: { shape: Dot[]; park: boolean }[] = [];
  let seed = 3;
  const next = () => noise((seed += 1.31));
  const carve = (shape: Dot[], depth: number) => {
    const whole = area(shape);
    if (depth > 5 && next() < 0.035 && whole < 0.09) {
      blocks.push({ shape, park: true });
      return;
    }
    if (whole < 0.0105 + 0.007 * next()) {
      blocks.push({ shape, park: whole < 0.009 && next() < 0.07 });
      return;
    }
    let best = 0;
    let dx = 1;
    let dz = 0;
    shape.forEach(([x, z], i) => {
      const [a, b] = shape[(i + 1) % shape.length]!;
      const long = Math.hypot(a - x, b - z);
      if (long > best) {
        best = long;
        dx = (a - x) / long;
        dz = (b - z) / long;
      }
    });
    const [cx, cz] = middle(shape);
    const slip = (next() - 0.5) * 0.3 * best;
    const lean = Math.PI / 2 + (next() - 0.5) * (depth < 6 ? 0.8 : 0.22);
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    const [a, b] = split(
      shape,
      [cx + dx * slip, cz + dz * slip],
      dx * c - dz * s,
      dx * s + dz * c
    );
    if (a.length < 3 || b.length < 3) {
      blocks.push({ shape, park: false });
      return;
    }
    carve(a, depth + 1);
    carve(b, depth + 1);
  };
  carve(
    [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ],
    0
  );

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const k = size / SPAN;
  pen.fillStyle = "#77716a";
  pen.fillRect(0, 0, size, size);
  pen.translate(size / 2, size / 2);
  pen.scale(k, k);
  const rows: Site[] = [];
  blocks.forEach(({ shape, park }, id) => {
    const [cx, cz] = middle(shape);
    const inner = shape.map(([x, z]): Dot => {
      const long = Math.hypot(x - cx, z - cz) || 1;
      const keep = Math.max(0, 1 - 0.0085 / long);
      return [cx + (x - cx) * keep, cz + (z - cz) * keep];
    });
    pen.beginPath();
    inner.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)));
    pen.closePath();
    pen.fillStyle = park
      ? "#4c5a33"
      : ["#4f4c3a", "#565040", "#494a38"][id % 3]!;
    pen.fill();
    if (park) {
      for (let i = 0; i < 26; i++) {
        const p = inner[Math.floor(noise(id + i * 3.1) * inner.length)]!;
        const u = Math.sqrt(noise(id * 3 + i * 1.7));
        pen.fillStyle = i % 2 ? "#2f3d20" : "#3a4726";
        pen.beginPath();
        pen.arc(
          cx + (p[0] - cx) * u * 0.93,
          cz + (p[1] - cz) * u * 0.93,
          0.0035 + 0.003 * noise(i),
          0,
          7
        );
        pen.fill();
      }
      return;
    }
    const taken: Dot[] = [];
    inner
      .map((p, i) => {
        const q = inner[(i + 1) % inner.length]!;
        return { p, q, long: Math.hypot(q[0] - p[0], q[1] - p[1]) };
      })
      .sort((a, b) => b.long - a.long)
      .forEach(({ p, q, long }) => {
        const count = Math.floor((long - 0.004) / 0.0388);
        if (count < 1) return;
        const ux = (q[0] - p[0]) / long;
        const uz = (q[1] - p[1]) / long;
        const facing = (cx - p[0]) * -uz + (cz - p[1]) * ux > 0 ? 1 : -1;
        const nx = -uz * facing;
        const nz = ux * facing;
        const yaw = Math.atan2(-uz, ux);
        for (let i = 0; i < count; i++) {
          const along = long / 2 + (i - (count - 1) / 2) * 0.0388;
          const x = p[0] + ux * along + nx * 0.0115;
          const z = p[1] + uz * along + nz * 0.0115;
          if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 0.031))
            continue;
          taken.push([x, z]);
          rows.push({ x, z, yaw });
          pen.save();
          pen.translate(x, z);
          pen.fillStyle = "rgba(24,22,26,0.55)";
          pen.rotate(-yaw);
          pen.fillRect(-0.0195, -0.0095, 0.043, 0.0235);
          for (const hand of [-1, 1])
            for (let lot = 0; lot < 7; lot++) {
              const tone = Math.floor(noise(id * 7 + i * 3 + lot + hand) * 5);
              const face = hand * Math.cos(yaw) > 0;
              pen.fillStyle = (face ? LIT : ROOFS)[tone]!;
              pen.fillRect(
                -0.0189 + lot * 0.0054,
                hand > 0 ? 0.0002 : -0.0111,
                0.0052,
                0.0109
              );
            }
          pen.restore();
        }
      });
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  texture.flipY = false;
  return { texture, rows };
}
