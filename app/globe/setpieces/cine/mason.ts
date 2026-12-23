import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";

export type P3 = [number, number, number];

const u = new Vector3();
const v = new Vector3();
const n = new Vector3();

export class Mason {
  private readonly position: number[] = [];
  private readonly colour: number[] = [];
  private readonly tone = new Color();

  quad(a: P3, b: P3, c: P3, d: P3, low: number, high = low) {
    const lo = this.tone.set(low).toArray();
    const hi = this.tone.set(high).toArray();
    this.position.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.colour.push(...lo, ...lo, ...hi, ...lo, ...hi, ...hi);
  }

  hex(p: [P3, P3, P3, P3, P3, P3, P3, P3], low: number, high = low) {
    const [a, b, c, d, e, f, g, h] = p;
    const mid: P3 = [0, 0, 0];
    for (const q of p) for (let i = 0; i < 3; i++) mid[i]! += q[i]! / 8;
    const side = (i: P3, j: P3, k: P3, l: P3, lo: number, hi: number) => {
      u.set(k[0] - i[0], k[1] - i[1], k[2] - i[2]);
      v.set(l[0] - j[0], l[1] - j[1], l[2] - j[2]);
      n.crossVectors(u, v);
      const out =
        n.x * ((i[0] + j[0] + k[0] + l[0]) / 4 - mid[0]) +
        n.y * ((i[1] + j[1] + k[1] + l[1]) / 4 - mid[1]) +
        n.z * ((i[2] + j[2] + k[2] + l[2]) / 4 - mid[2]);
      if (out >= 0) this.quad(i, j, k, l, lo, hi);
      else this.quad(j, i, l, k, lo, hi);
    };
    side(a, b, f, e, low, high);
    side(b, c, g, f, low, high);
    side(c, d, h, g, low, high);
    side(d, a, e, h, low, high);
    side(e, f, g, h, high, high);
    side(a, b, c, d, low, low);
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(this.position), 3)
    );
    geometry.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(this.colour), 3)
    );
    geometry.computeVertexNormals();
    return geometry;
  }
}
