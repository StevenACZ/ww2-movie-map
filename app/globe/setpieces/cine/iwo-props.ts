import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  SphereGeometry,
} from "three";
import { box, dome, type Part, part, rod } from "../../arsenal/parts";
import { amtrac } from "./iwo-kit";
import { noise } from "./shots";
import { fuse } from "./superfort";

function joined(list: BufferGeometry[]): BufferGeometry {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    const total = flat.reduce(
      (sum, g) => sum + g.getAttribute(name).array.length,
      0
    );
    const data = new Float32Array(total);
    let o = 0;
    for (const g of flat) {
      const array = g.getAttribute(name).array;
      data.set(array, o);
      o += array.length;
    }
    out.setAttribute(name, new BufferAttribute(data, 3));
  }
  return out;
}

export function loadedAmtrac(): BufferGeometry {
  const men: Part[] = [];
  for (let i = 0; i < 14; i++) {
    const x = (i % 2 ? 0.48 : -0.48) + (noise(i * 3.1) - 0.5) * 0.3;
    const z = 0.8 - Math.floor(i / 2) * 0.66 + (noise(i * 5.3) - 0.5) * 0.2;
    const h = 0.16 + noise(i * 7.7) * 0.14;
    men.push(
      box(0.46, 0.9, 0.3, 0x646a50, { x, y: 1.55 + h, z }),
      box(0.36, 0.42, 0.2, 0x7c734f, { x, y: 1.72 + h, z: z - 0.24 }),
      rod(0.09, 0.2, 0xa37b60, { x, y: 2.08 + h, z }, 7),
      dome(0.16, 0x58603f, { x, y: 2.17 + h, z }, 9)
    );
  }
  return joined([amtrac(true), fuse([], men)]);
}

export function landingGear(): BufferGeometry {
  const parts: Part[] = [];
  const wheel = (x: number, z: number, r: number) =>
    parts.push(
      part(
        new CylinderGeometry(r, r, 0.42, 22).rotateZ(Math.PI / 2),
        0x1b1b1b,
        { x, y: r, z }
      ),
      part(
        new CylinderGeometry(r * 0.5, r * 0.5, 0.46, 16).rotateZ(Math.PI / 2),
        0x8c9092,
        { x, y: r, z }
      )
    );
  for (const side of [-1, 1]) {
    const x = side * 4.35;
    wheel(x - 0.42, 0.7, 0.71);
    wheel(x + 0.42, 0.7, 0.71);
    parts.push(
      rod(0.13, 2.6, 0xa3a7a8, { x, y: 1.9, z: 0.7 }, 12),
      box(0.05, 1.3, 1.7, 0xb4b8b9, { x: x + side * 0.8, y: 2.2, z: 0.8 })
    );
  }
  wheel(-0.26, 10.2, 0.46);
  wheel(0.26, 10.2, 0.46);
  parts.push(rod(0.09, 1.7, 0xa3a7a8, { y: 1.2, z: 10.2 }, 10));
  return fuse([], parts);
}

export function stretcher(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.52, 0.03, 1.86, 0x6f6a49, { y: 0 }),
      box(0.045, 0.045, 2.5, 0x6b5334, { x: -0.28, y: 0.01 }),
      box(0.045, 0.045, 2.5, 0x6b5334, { x: 0.28, y: 0.01 }),
    ]
  );
}

export function crate(): BufferGeometry {
  const parts: Part[] = [box(0.56, 0.4, 0.38, 0x5f4a30, { y: 0.2 })];
  for (const y of [0.05, 0.2, 0.35])
    parts.push(box(0.58, 0.1, 0.4, 0x6f5838, { y }));
  return fuse([], parts);
}

export function letter(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.24, 0.012, 0.32, 0x4e3b25, { y: 0 }),
      box(0.17, 0.004, 0.25, 0xd9d0b4, { y: 0.01 }),
    ]
  );
}

export function pencil(): BufferGeometry {
  return fuse([], [rod(0.0055, 0.15, 0x8b3a24, { y: 0.075 }, 7)]);
}

export function footprint(): BufferGeometry {
  const rings = [
    [0, -0.035],
    [0.7, -0.03],
    [1, 0.018],
    [1.3, 0.03],
    [1.75, 0],
  ];
  const sides = 14;
  const position: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const shade = [0x14110f, 0x15120f, 0x1d1a17, 0x2b2722, 0x27231f];
  for (const [r, [wide, y]] of rings.entries()) {
    const c = new Color(shade[r]!);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      position.push(
        Math.cos(a) * 0.075 * wide!,
        y! + 0.03 + 0.008 * noise(i * 3 + r * 7),
        Math.sin(a) * 0.155 * wide!
      );
      colours.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < sides; i++) {
      const a = r * sides + i;
      const b = r * sides + ((i + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colours), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function binoculars(): BufferGeometry {
  return fuse(
    [[new SphereGeometry(0.018, 8, 6).translate(0, 0, -0.05), 0x1c1c1a]],
    [
      box(0.05, 0.05, 0.14, 0x23231f, { x: -0.034 }),
      box(0.05, 0.05, 0.14, 0x23231f, { x: 0.034 }),
    ]
  );
}
