import { Vector3 } from "three";
import { densify, toVec3, type LonLat } from "./geo";
import type { LandMask } from "./land-mask";

const DEG = Math.PI / 180;
const PROBE = 0.16 * DEG;
const PROBES = 26;

export interface RailPoint {
  at: Vector3;
  forward: Vector3;
  /** Signed turn per unit of length; positive to the right. */
  bend: number;
}

function blur(points: Vector3[], reach: number, closed: boolean): Vector3[] {
  const n = points.length;
  return points.map((_, i) => {
    const r = closed ? reach : Math.min(reach, i, n - 1 - i);
    const sum = new Vector3();
    for (let j = -r; j <= r; j++) sum.add(points[(i + j + n) % n]!);
    return sum.normalize();
  });
}

const ROOM = 15 * DEG;
const LEAST = 6 * DEG;

/** Opens a short circuit around its centre, so a formation fits in it. */
function widen(points: Vector3[]): Vector3[] {
  const centre = new Vector3();
  let length = 0;
  points.forEach((p, i) => {
    centre.add(p);
    length += p.angleTo(points[(i + 1) % points.length]!);
  });
  centre.normalize();
  const k = Math.max(Math.min(1.8, ROOM / length), Math.min(4, LEAST / length));
  if (k <= 1) return points;
  return points.map((p) =>
    p.clone().sub(centre).multiplyScalar(k).add(centre).normalize()
  );
}

/** Smooth route on the globe, sampled by length, for units that never stop. */
export class Rail {
  readonly length: number;
  /** Middle of the route. */
  readonly hub = new Vector3();
  readonly closed: boolean;
  private readonly count: number;
  private readonly p: Float32Array;
  private readonly t: Float32Array;
  private readonly k: Float32Array;
  /** Open water to the left and to the right of every sample. */
  private raw: Float32Array | null = null;
  private free: Float32Array | null = null;
  private surveyed = 0;
  /** Change of the last `room` asked for, per unit of length. */
  slope = 0;

  constructor(path: LonLat[], air: boolean, oneWay: boolean) {
    const first = path[0]!;
    const last = path[path.length - 1]!;
    let closed =
      Math.abs(first[0] - last[0]) < 0.01 &&
      Math.abs(first[1] - last[1]) < 0.01;
    let points = densify(path, 0.25).map(([lon, lat]) => toVec3(lon, lat));
    if (closed) points.pop();
    const total = (closed ? [...points, points[0]!] : points).reduce(
      (sum, p, i, all) => sum + (i ? all[i - 1]!.angleTo(p) : 0),
      0
    );
    let radius = Math.min((air ? 1.7 : 0.55) * DEG, total * 0.07);
    if (air && !closed && !oneWay) {
      const lane = Math.min(0.9 * DEG, total * 0.12);
      const shift = (side: number) =>
        points.map((p, i) => {
          const a = points[Math.max(0, i - 1)]!;
          const b = points[Math.min(points.length - 1, i + 1)]!;
          return b
            .clone()
            .sub(a)
            .cross(p)
            .setLength(lane * side)
            .add(p)
            .normalize();
        });
      points = [...shift(1), ...shift(-1).reverse()];
      closed = true;
      radius = lane;
    }
    const reach = Math.max(1, Math.round(radius / (0.25 * DEG)));
    for (let i = 0; i < 3; i++) points = blur(points, reach, closed);
    if (air && closed) points = widen(points);
    if (closed) points.push(points[0]!.clone());

    const lengths = [0];
    for (let i = 1; i < points.length; i++)
      lengths.push(lengths[i - 1]! + points[i - 1]!.angleTo(points[i]!));
    this.closed = closed;
    this.length = lengths[lengths.length - 1]!;
    const n = Math.max(24, Math.min(420, Math.ceil(this.length / (0.3 * DEG))));
    this.count = n;
    this.p = new Float32Array((n + 1) * 3);
    this.t = new Float32Array((n + 1) * 3);
    this.k = new Float32Array(n + 1);
    for (const p of points) this.hub.add(p);
    this.hub.normalize();
    const v = new Vector3();
    let j = 1;
    for (let i = 0; i <= n; i++) {
      const d = (i / n) * this.length;
      while (j < lengths.length - 1 && lengths[j]! < d) j++;
      const span = lengths[j]! - lengths[j - 1]!;
      v.lerpVectors(
        points[j - 1]!,
        points[j]!,
        span > 0 ? (d - lengths[j - 1]!) / span : 0
      )
        .normalize()
        .toArray(this.p, i * 3);
    }
    const a = new Vector3();
    const b = new Vector3();
    const wrap = (i: number) =>
      closed ? (i + n) % n : Math.max(0, Math.min(n, i));
    for (let i = 0; i <= n; i++) {
      a.fromArray(this.p, wrap(i - 1) * 3);
      b.fromArray(this.p, wrap(i + 1) * 3);
      b.sub(a)
        .normalize()
        .toArray(this.t, i * 3);
    }
    const step = this.length / n;
    const raw = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) {
      v.fromArray(this.p, i * 3);
      a.fromArray(this.t, wrap(i - 1) * 3);
      b.fromArray(this.t, wrap(i + 1) * 3);
      raw[i] = b.sub(a).dot(a.cross(v)) / (2 * step);
    }
    for (let i = 0; i <= n; i++) {
      let sum = 0;
      for (let q = -3; q <= 3; q++) sum += raw[wrap(i + q)]!;
      this.k[i] = sum / 7;
    }
  }

  get measured(): boolean {
    return this.free !== null;
  }

  /** Measures the water beside the route, a few samples per call. */
  survey(mask: LandMask, samples: number) {
    const n = this.count;
    const raw = (this.raw ??= new Float32Array((n + 1) * 2));
    const at = new Vector3();
    const side = new Vector3();
    const p = new Vector3();
    const end = Math.min(n + 1, this.surveyed + samples);
    for (let i = this.surveyed; i < end; i++) {
      at.fromArray(this.p, i * 3);
      side.fromArray(this.t, i * 3).cross(at);
      for (const right of [0, 1]) {
        let k = 1;
        while (
          k < PROBES &&
          !mask.at(
            p
              .copy(at)
              .addScaledVector(side, (right ? k : -k) * PROBE)
              .normalize()
          )
        )
          k++;
        raw[i * 2 + right] = (k - 1) * PROBE;
      }
    }
    this.surveyed = end;
    if (end <= n) return;
    const wrap = (i: number) =>
      this.closed ? (i + n) % n : Math.max(0, Math.min(n, i));
    const reach = Math.max(2, Math.round((1.3 * DEG * n) / this.length));
    const low = new Float32Array(raw.length);
    const free = new Float32Array(raw.length);
    for (const [from, to, mean] of [
      [raw, low, false],
      [low, free, true],
    ] as const)
      for (let i = 0; i <= n; i++)
        for (const right of [0, 1]) {
          let value = mean ? 0 : Infinity;
          for (let q = -reach; q <= reach; q++) {
            const x = from[wrap(i + q) * 2 + right]!;
            value = mean ? value + x / (2 * reach + 1) : Math.min(value, x);
          }
          to[i * 2 + right] = value;
        }
    this.free = free;
    this.raw = null;
  }

  /** Width of open water beside the route at `s`. */
  room(s: number, right: boolean): number {
    this.slope = 0;
    const { free, length, count } = this;
    if (!free) return Infinity;
    if (this.closed) s -= Math.floor(s / length) * length;
    const f = Math.max(0, Math.min(count - 1e-3, (s / length) * count));
    const i = Math.floor(f);
    const a = free[i * 2 + (right ? 1 : 0)]!;
    const b = free[i * 2 + 2 + (right ? 1 : 0)]!;
    this.slope = ((b - a) * count) / length;
    return a + (b - a) * (f - i);
  }

  /** False when `s` falls outside an open route. */
  at(s: number, out: RailPoint): boolean {
    const L = this.length;
    let inside = true;
    if (this.closed) s -= Math.floor(s / L) * L;
    else if (s < 0 || s > L) {
      inside = false;
      s = s < 0 ? 0 : L;
    }
    const f = (s / L) * this.count;
    const i = Math.min(this.count - 1, Math.floor(f));
    const u = f - i;
    const w = 1 - u;
    const { p, t, k } = this;
    const a = i * 3;
    out.at
      .set(
        p[a]! * w + p[a + 3]! * u,
        p[a + 1]! * w + p[a + 4]! * u,
        p[a + 2]! * w + p[a + 5]! * u
      )
      .normalize();
    out.forward.set(
      t[a]! * w + t[a + 3]! * u,
      t[a + 1]! * w + t[a + 4]! * u,
      t[a + 2]! * w + t[a + 5]! * u
    );
    out.forward.addScaledVector(out.at, -out.forward.dot(out.at)).normalize();
    out.bend = k[i]! * w + k[i + 1]! * u;
    return inside;
  }
}

const STEPS = 96;
const RATIO = 0.42;

/** Unit oval flown or sailed on the spot: x ahead, z to the right, per step. */
export const OVAL = (() => {
  const fine = 1440;
  const lengths = [0];
  const at = (i: number) => (i / fine) * Math.PI * 2;
  for (let i = 1; i <= fine; i++)
    lengths.push(
      lengths[i - 1]! +
        Math.hypot(
          Math.sin(at(i)) - Math.sin(at(i - 1)),
          RATIO * (Math.cos(at(i)) - Math.cos(at(i - 1)))
        )
    );
  const length = lengths[fine]!;
  const data = new Float32Array((STEPS + 1) * 5);
  let j = 0;
  for (let i = 0; i <= STEPS; i++) {
    while (j < fine && lengths[j]! < (i / STEPS) * length) j++;
    const a = at(j);
    const dx = Math.cos(a);
    const dz = RATIO * Math.sin(a);
    const v = Math.hypot(dx, dz);
    data.set(
      [Math.sin(a), -RATIO * Math.cos(a), dx / v, dz / v, RATIO / v ** 3],
      i * 5
    );
  }
  return {
    length,
    at(u: number, out: Float32Array) {
      const f = (u - Math.floor(u)) * STEPS;
      const i = Math.min(STEPS - 1, Math.floor(f));
      const w = f - i;
      for (let q = 0; q < 5; q++)
        out[q] = data[i * 5 + q]! * (1 - w) + data[i * 5 + 5 + q]! * w;
    },
  };
})();
