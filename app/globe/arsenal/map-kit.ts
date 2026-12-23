import {
  BufferGeometry,
  Float32BufferAttribute,
  Int8BufferAttribute,
  Uint8BufferAttribute,
} from "three";

export type V3 = [number, number, number];
export type Paint = number | ((i: number) => number);

const paint = (p: Paint, i: number) => (typeof p === "number" ? p : p(i));

/**
 * Triangle soup for the small models of the globe. Metres, x forward, y up,
 * z to the right. Every face is wound to agree with the normal it is given.
 */
export class Kit {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly c: number[] = [];

  tri(a: V3, b: V3, c: V3, hex: number, na: V3, nb = na, nc = na, alpha = 255) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const len = Math.hypot(x, y, z);
    if (len < 1e-9) return;
    const flip =
      x * (na[0] + nb[0] + nc[0]) +
        y * (na[1] + nb[1] + nc[1]) +
        z * (na[2] + nb[2] + nc[2]) <
      0;
    const flat = na === nb && nb === nc;
    const k = (flip ? -127 : 127) / len;
    for (const [v, m] of flip
      ? ([
          [a, na],
          [c, nc],
          [b, nb],
        ] as const)
      : ([
          [a, na],
          [b, nb],
          [c, nc],
        ] as const)) {
      this.p.push(v[0], v[1], v[2]);
      if (flat) this.n.push(x * k, y * k, z * k);
      else {
        const l = 127 / (Math.hypot(m[0], m[1], m[2]) || 1);
        this.n.push(m[0] * l, m[1] * l, m[2] * l);
      }
      this.c.push(hex >> 16, (hex >> 8) & 255, hex & 255, alpha);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, hex: number, n: V3, alpha = 255) {
    this.tri(a, b, c, hex, n, n, n, alpha);
    this.tri(a, c, d, hex, n, n, n, alpha);
  }

  /** Rounded body through rings of [x, half width, y, half height]. */
  body(
    rings: number[][],
    top: Paint,
    belly: Paint = top,
    z = 0,
    sides = 8,
    alpha = 255
  ) {
    const at = (r: number[], j: number): V3 => {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      return [
        r[0]!,
        (r[2] ?? 0) + Math.cos(a) * (r[3] ?? r[1]!),
        z + Math.sin(a) * r[1]!,
      ];
    };
    const normal = (j: number): V3 => {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      return [0, Math.cos(a), Math.sin(a)];
    };
    for (let i = 0; i < rings.length - 1; i++) {
      const r = rings[i]!;
      const s = rings[i + 1]!;
      const slope = (s[1]! - r[1]!) / Math.max(0.01, Math.abs(s[0]! - r[0]!));
      const lean = (r[0]! > s[0]! ? 1 : -1) * slope;
      for (let j = 0; j < sides; j++) {
        const na = normal(j);
        const nb = normal(j + 1);
        na[0] = nb[0] = lean;
        const mid = na[1] + nb[1];
        const hex = paint(mid > -0.7 ? top : belly, i);
        const a = at(r, j);
        const b = at(r, j + 1);
        const c = at(s, j + 1);
        const d = at(s, j);
        this.tri(a, b, c, hex, na, nb, nb, alpha);
        this.tri(a, c, d, hex, na, nb, na, alpha);
      }
    }
  }

  /** Mirrored aerofoil through stations of [z, leading x, trailing x, y]. */
  wing(stations: number[][], top: Paint, belly: number, thick = 0.09) {
    for (const side of [1, -1])
      for (let i = 0; i < stations.length - 1; i++) {
        const [za, la, ta, ya = 0] = stations[i]!;
        const [zb, lb, tb, yb = 0] = stations[i + 1]!;
        const ca = la! - ta!;
        const cb = lb! - tb!;
        const p = (x: number, y: number, z: number): V3 => [x, y, z * side];
        const hex = paint(top, i);
        const ra = p(la! - ca * 0.32, ya + ca * thick, za!);
        const rb = p(lb! - cb * 0.32, yb + cb * thick, zb!);
        const fa = p(la!, ya, za!);
        const fb = p(lb!, yb, zb!);
        const ba = p(ta!, ya, za!);
        const bb = p(tb!, yb, zb!);
        this.quad(fa, fb, rb, ra, hex, [1, 1, 0]);
        this.quad(ra, rb, bb, ba, hex, [0, 1, 0]);
        this.quad(fa, fb, bb, ba, belly, [0, -1, 0]);
      }
  }

  /** Upright plate through [x, y] points. */
  plate(points: number[][], z: number, thick: number, hex: number) {
    const at = (i: number, s: number): V3 => {
      const q = points[i % points.length]!;
      return [q[0]!, q[1]!, z + s * thick];
    };
    for (const s of [1, -1])
      for (let i = 1; i < points.length - 1; i++)
        this.tri(at(0, s), at(i, s), at(i + 1, s), hex, [0, 0.3, s]);
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      const x = b[1]! - a[1]!;
      const y = a[0]! - b[0]!;
      const n: V3 = y < 0 ? [-x, -y, 0] : [x, y, 0];
      if (n[1] > 0)
        this.quad(at(i, 1), at(i + 1, 1), at(i + 1, -1), at(i, -1), hex, n);
    }
  }

  /** Flat outline of [x, z] points, seen from above. */
  sheet(points: number[][], y: number, hex: number, alpha = 255) {
    const up: V3 = [0, 1, 0];
    for (let i = 1; i < points.length - 1; i++)
      this.tri(
        [points[0]![0]!, y, points[0]![1]!],
        [points[i]![0]!, y, points[i]![1]!],
        [points[i + 1]![0]!, y, points[i + 1]![1]!],
        hex,
        up,
        up,
        up,
        alpha
      );
  }

  dot(x: number, y: number, z: number, r: number, hex: number, sides = 10) {
    this.sheet(
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [x + Math.cos(a) * r, z + Math.sin(a) * r];
      }),
      y,
      hex
    );
  }

  box(
    x: number,
    y: number,
    z: number,
    l: number,
    h: number,
    w: number,
    hex: number,
    taper = 1,
    alpha = 255
  ) {
    const p = (i: number, j: number, k: number): V3 => [
      x + (i * l * (j ? taper : 1)) / 2,
      y + j * h,
      z + (k * w * (j ? taper : 1)) / 2,
    ];
    this.quad(
      p(1, 1, 1),
      p(1, 1, -1),
      p(-1, 1, -1),
      p(-1, 1, 1),
      hex,
      [0, 1, 0],
      alpha
    );
    for (const s of [1, -1]) {
      this.quad(
        p(s, 0, 1),
        p(s, 0, -1),
        p(s, 1, -1),
        p(s, 1, 1),
        hex,
        [s, 0, 0],
        alpha
      );
      this.quad(
        p(1, 0, s),
        p(-1, 0, s),
        p(-1, 1, s),
        p(1, 1, s),
        hex,
        [0, 0, s],
        alpha
      );
    }
  }

  /** Upright cylinder that can lean back: funnels, masts, turrets, tanks. */
  post(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    hex: number,
    { lean = 0, top = r, cap = hex, long = 1, sides = 7 } = {}
  ) {
    const p = (j: number, t: number): V3 => {
      const a = (j / sides) * Math.PI * 2;
      const q = t ? top : r;
      return [
        x + Math.cos(a) * q * long - t * lean,
        y + t * h,
        z + Math.sin(a) * q,
      ];
    };
    for (let j = 0; j < sides; j++) {
      const a = ((j + 0.5) / sides) * Math.PI * 2;
      this.quad(p(j, 0), p(j + 1, 0), p(j + 1, 1), p(j, 1), hex, [
        Math.cos(a),
        0.1,
        Math.sin(a),
      ]);
      this.tri([x - lean, y + h, z], p(j, 1), p(j + 1, 1), cap, [0, 1, 0]);
    }
  }

  /** Spinning propeller: a faint disc plus the blur seen from above. */
  prop(x: number, y: number, z: number, r: number) {
    const at = (i: number): V3 => {
      const a = (i / 12) * Math.PI * 2;
      return [x, y + Math.cos(a) * r, z + Math.sin(a) * r];
    };
    const n: V3 = [1, 0.4, 0];
    for (let i = 0; i < 12; i++)
      this.tri([x, y, z], at(i), at(i + 1), 0xe8e2cf, n, n, n, 46);
    this.sheet(
      [
        [x + 0.07, z - r],
        [x + 0.07, z + r],
        [x - 0.07, z + r],
        [x - 0.07, z - r],
      ],
      y + 0.02,
      0xe8e2cf,
      96
    );
  }

  /** Unit-size geometry: `metres` becomes 1. */
  build(metres: number): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        this.p.map((v) => v / metres),
        3
      )
    );
    geometry.setAttribute("normal", new Int8BufferAttribute(this.n, 3, true));
    geometry.setAttribute("paint", new Uint8BufferAttribute(this.c, 4, true));
    return geometry;
  }
}
