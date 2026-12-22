import {
  BoxGeometry,
  type BufferGeometry,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
} from "three";
import { box, type Part, part, profile, rod } from "../../arsenal/parts";
import { lit } from "./env";
import { HAZE_GREY, hullForm, type Paint, strut } from "./fleet";
import type { CineStage } from "./stage";
import { fuse } from "./superfort";

export function hangar(): BufferGeometry {
  const arch: [number, number][] = [
    [-0.5, 0],
    [-0.5, 0.42],
  ];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (1 - i / 14);
    arch.push([Math.cos(a) * 0.5, 0.42 + Math.sin(a) * 0.5]);
  }
  arch.push([0.5, 0]);
  const parts: Part[] = [
    profile(arch, 1, 0xb9b6a8),
    box(0.9, 0.52, 1.012, 0x3a4246, { y: 0.27 }),
  ];
  for (let i = -3; i <= 3; i++)
    parts.push(box(0.012, 0.5, 1.02, 0x8f9088, { x: i * 0.128, y: 0.27 }));
  for (const x of [-0.5, -0.17, 0.17, 0.5])
    parts.push(
      box(0.03, 0.08, 0.7, 0x8e8b7e, { x, y: 0.93 }),
      box(0.03, 0.5, 1.03, 0xa7a497, { x, y: 0.26 })
    );
  return fuse([], parts);
}

export function palm(): BufferGeometry {
  const parts: Part[] = [];
  let x = 0;
  for (let i = 0; i < 5; i++) {
    const next = 0.055 * ((i + 1) / 5) ** 2;
    parts.push(
      strut([x, i * 0.15, 0], [next, (i + 1) * 0.15, 0], 0.017, 0x6d5f4c, 5)
    );
    x = next;
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.2;
    const lift = i % 3 === 0 ? 0.55 : i % 3 === 1 ? 0.25 : -0.05;
    let px = 0;
    let py = 0.76;
    let tilt = lift;
    for (let k = 0; k < 3; k++) {
      const l = 0.13;
      const leaf = new BoxGeometry(0.075 - k * 0.018, 0.008, l);
      leaf.translate(0, 0, l / 2);
      leaf.rotateX(-tilt);
      leaf.translate(0, py, px);
      leaf.rotateY(a);
      leaf.translate(x, 0, 0);
      parts.push(part(leaf, k ? 0x4d6a2e : 0x3b5526));
      px += Math.cos(tilt) * l;
      py += Math.sin(tilt) * l;
      tilt -= 0.62;
    }
  }
  return fuse([], parts);
}

export function signalTower(): BufferGeometry {
  const steel = 0xa9a79a;
  const parts: Part[] = [];
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    parts.push(strut([x * 5, 0, z * 5], [x * 2.2, 38, z * 2.2], 0.45, steel));
    for (let i = 0; i < 4; i++) {
      const a = 5 - i * 0.7;
      const b = 5 - (i + 1) * 0.7;
      const [nx, nz] = [z === x ? -x : x, z === x ? z : -z];
      parts.push(
        strut(
          [x * a, i * 9.5, z * a],
          [nx * b, (i + 1) * 9.5, nz * b],
          0.2,
          steel,
          4
        )
      );
    }
  }
  parts.push(
    rod(6.5, 9, 0xd9d5c8, { y: 42.5 }, 20),
    rod(6.55, 2, 0xb5463a, { y: 41 }, 20),
    rod(6.55, 2, 0xb5463a, { y: 45 }, 20),
    rod(6.6, 2.4, 0xb9b6a8, { y: 48.2 }, 20, 0.6),
    rod(0.2, 8, steel, { y: 53 }, 5)
  );
  return fuse([], parts);
}

export function quay(): BufferGeometry {
  return fuse(
    [],
    [
      box(12, 6.4, 16, 0xe2dfd4, { y: 0.6 }),
      box(12.6, 0.7, 16.6, 0xcfcbbd, { y: 3.6 }),
      box(12.4, 1.4, 16.4, 0x5d5c50, { y: 0 }),
      rod(0.6, 1.4, 0x33383a, { x: 3, y: 4.5, z: -5 }, 8),
      rod(0.6, 1.4, 0x33383a, { x: 3, y: 4.5, z: 5 }, 8),
      box(5, 0.3, 24, 0xa39a86, { x: -8, y: 3.4 }),
    ]
  );
}

const LAUNCH: Paint = {
  ...HAZE_GREY,
  side: 0xb9bcb8,
  deck: 0x9a8a6c,
  boot: 0x33373a,
};

export function launch(): BufferGeometry {
  const stations = [
    { z: -6.6, deck: 1.5, water: 1.2, high: 1 },
    { z: -3, deck: 1.9, water: 1.75, high: 1 },
    { z: 1.5, deck: 1.9, water: 1.6, high: 1.15 },
    { z: 4.6, deck: 1.3, water: 0.8, high: 1.4 },
    { z: 6.8, deck: 0.12, water: 0.05, high: 1.7 },
  ];
  return fuse(
    hullForm(stations, LAUNCH, { draft: 0.8, boot: 0.25, wall: 0.25 }),
    [
      box(2.3, 1.3, 3.2, 0xb4b7b2, { y: 1.7, z: 0.8 }),
      box(2.36, 0.5, 3.26, 0x20282c, { y: 1.9, z: 0.8 }),
      box(2.6, 0.12, 3.6, 0x8a8f8c, { y: 2.4, z: 0.8 }),
      box(1.1, 1.2, 0.5, 0x2d3438, { y: 1.6, z: -2.6 }),
      box(1.1, 1.1, 0.5, 0x35406a, { x: 0.6, y: 1.6, z: -4.2 }),
      rod(0.05, 2.6, 0x8a8f8c, { y: 3.4, z: 0.2 }, 5),
    ]
  );
}

export function memorial(): BufferGeometry {
  const white = 0xeeece5;
  const shade = 0xd3d1c8;
  const crown = (z: number) => 7.3 + 2.9 * (Math.abs(z) / 28) ** 1.7;
  const belly = (z: number) => 3.3 + 0.75 * (Math.abs(z) / 28) ** 2;
  const slab = (
    from: number,
    to: number,
    low: (z: number) => number,
    high: (z: number) => number
  ) => {
    const points: [number, number][] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const z = from + ((to - from) * i) / n;
      points.push([z, low(z)]);
    }
    for (let i = n; i >= 0; i--) {
      const z = from + ((to - from) * i) / n;
      points.push([z, high(z)]);
    }
    return points;
  };
  const parts: Part[] = [
    profile(slab(13.2, 28, belly, crown), 10.4, white),
    profile(slab(-28, -13.2, belly, crown), 10.4, white),
    profile(
      slab(-13.2, 13.2, belly, (z) => belly(z) + 0.45),
      10.4,
      shade
    ),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      profile(
        slab(
          -13.2,
          13.2,
          (z) => crown(z) - 0.8,
          (z) => crown(z)
        ),
        3.6,
        white,
        { x: side * 3.4 }
      ),
      profile(
        slab(-13.2, 13.2, belly, (z) => belly(z) + 1.35),
        0.4,
        white,
        { x: side * 5 }
      ),
      box(1.1, 1.5, 57, 0xc9c6bb, { x: side * 3.9, y: 2.5 }),
      ...[-25, -21, 21, 25].map((z) =>
        rod(0.62, 7, 0xaaa79c, { x: side * 3.9, y: -1.4, z }, 10)
      )
    );
    for (let i = 0; i <= 7; i++) {
      const z = -13.2 + (26.4 * i) / 7;
      parts.push(
        box(0.55, crown(z) - belly(z) - 0.3, 1.25, white, {
          x: side * 4.95,
          y: (crown(z) + belly(z)) / 2 - 0.1,
          z,
        })
      );
    }
  }
  for (let i = 0; i <= 7; i++) {
    const z = -13.2 + (26.4 * i) / 7;
    parts.push(box(3.6, 0.7, 1.2, white, { y: crown(z) - 0.4, z }));
  }
  parts.push(
    box(7, 0.5, 11, 0xc9c6bb, { x: 9, y: 2.2, z: 22 }),
    box(0.12, 0.9, 11, white, { x: 12.4, y: 2.9, z: 22 })
  );
  return fuse([], parts);
}

export function barbette(): BufferGeometry {
  return fuse(
    [],
    [
      rod(5.1, 4, 0x6b4a34, { y: -0.6 }, 30),
      rod(5.25, 0.35, 0x4c382b, { y: 1.35 }, 30),
      rod(4.5, 0.1, 0x20221f, { y: 1.52 }, 30),
      box(1.8, 3, 2.4, 0x5d4433, { x: 0.8, y: -0.6, z: 27 }),
      rod(0.5, 3.4, 0x5d4433, { x: -2.6, y: -0.4, z: 20 }, 8),
    ]
  );
}

export function underside(): BufferGeometry {
  const red = 0x3c2d28;
  const parts: Part[] = [
    box(1.2, 0.7, 150, red, { y: -9.2, z: -4 }),
    box(0.7, 6.4, 6.6, red, { y: -5.6, z: -90 }),
    box(1.1, 1.2, 9, red, { y: -8.4, z: -86 }),
  ];
  for (const side of [-1, 1]) {
    const x = side * 7.4;
    parts.push(
      box(0.35, 1.5, 84, red, {
        x: side * 13.2,
        y: -7.7,
        z: 0,
        rz: side * 0.8,
      }),
      strut([side * 6.2, -6.4, -52], [x, -6.6, -79], 0.42, 0x5a4a3c, 8),
      strut([x, -6.6, -76], [side * 3.4, -3.4, -75], 0.32, red, 6),
      strut([x, -6.6, -76], [side * 3.2, -8.2, -75], 0.32, red, 6),
      rod(0.75, 1.8, 0x7d6238, { x, y: -6.6, z: -79.4, rx: Math.PI / 2 }, 12)
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + side * 0.4;
      parts.push(
        box(1.5, 2.5, 0.16, 0x8a6d3e, {
          x: x + Math.sin(a) * 1.6,
          y: -6.6 + Math.cos(a) * 1.6,
          z: -79.4,
          rz: -a,
          ry: 0.45,
        })
      );
    }
  }
  return fuse([], parts);
}

export function flag(stage: CineStage) {
  const geometry = new PlaneGeometry(5.7, 3, 28, 10).translate(2.85, -1.5, 0);
  const mesh = new Mesh(
    geometry,
    lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide }),
      {
        key: "us-flag",
        vertexHead: "varying vec2 vCloth;",
        vertex: /* glsl */ `
vCloth = vec2(position.x / 5.7, -position.y / 3.0);
transformed.z += sin(position.x * 1.7 - uTime * 4.2 + position.y * 0.5) * 0.34 * vCloth.x + sin(position.x * 3.3 - uTime * 6.1) * 0.1 * vCloth.x;
transformed.y -= vCloth.x * vCloth.x * 0.55;`,
        fragmentHead: "varying vec2 vCloth;",
        color: /* glsl */ `
{
  float stripe = mod(floor(vCloth.y * 13.0), 2.0);
  vec3 cloth = mix(vec3(0.42, 0.02, 0.035), vec3(0.82), stripe);
  if (vCloth.x < 0.4 && vCloth.y < 7.0 / 13.0) {
    vec2 cell = vec2(vCloth.x / 0.4 * 6.0, vCloth.y * 13.0 / 7.0 * 5.0);
    float dot5 = smoothstep(0.32, 0.2, length(fract(cell) - 0.5));
    cloth = mix(vec3(0.018, 0.03, 0.12), vec3(0.82), dot5 * 0.9);
  }
  diffuseColor.rgb = cloth;
}`,
      }
    )
  );
  mesh.scale.setScalar(0.001);
  return mesh;
}
