import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshLambertMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, part, rod, tube, wheel } from "../../arsenal/parts";
import { lit, litDepth } from "./env";
import { bag } from "./men";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const SKIN = 0xa9785c;
const PLANK = [0x8b7b61, 0x7b6b53, 0x978669, 0x6d5f49];
const CLAY = 0x4d5458;

type Joint = [x: number, y: number, z: number];

export interface Joints {
  hip: Joint;
  chest: Joint;
  head: Joint;
  face?: number;
  elbows: [Joint, Joint];
  hands: [Joint, Joint];
  knees: [Joint, Joint];
  feet: [Joint, Joint];
}

export interface Outfit {
  shirt: number;
  trousers: number;
  bare?: boolean;
  helmet?: boolean;
}

function limb(path: [...Joint, radius: number][], sides = 7): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const n = path.length;
  const run = new Vector3();
  const across = new Vector3();
  const over = new Vector3();
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(n - 1, i + 1)]!;
    run.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (!i)
      across.set(
        Math.abs(run.x) > 0.8 ? 0 : 1,
        0,
        Math.abs(run.x) > 0.8 ? 1 : 0
      );
    over.crossVectors(run, across).normalize();
    across.crossVectors(over, run).normalize();
    const [x, y, z, r] = path[i]!;
    for (let j = 0; j < sides; j++) {
      const t = (j / sides) * Math.PI * 2;
      const c = Math.cos(t) * r;
      const s = Math.sin(t) * r;
      position.push(
        x + across.x * c + over.x * s,
        y + across.y * c + over.y * s,
        z + across.z * c + over.z * s
      );
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  for (const [ring, flip] of [
    [0, true],
    [n - 1, false],
  ] as const) {
    const mid = position.length / 3;
    const [x, y, z] = path[ring]!;
    position.push(x, y, z);
    for (let j = 0; j < sides; j++) {
      const a = ring * sides + j;
      const b = ring * sides + ((j + 1) % sides);
      if (flip) index.push(mid, b, a);
      else index.push(mid, a, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const blend = (a: Joint, b: Joint, u: number): Joint => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];

function palm(elbow: Joint, hand: Joint) {
  const along = new Vector3(...hand).sub(new Vector3(...elbow)).normalize();
  const across = new Vector3(0, 1, 0).cross(along);
  if (across.lengthSq() < 0.05)
    across.set(1, 0, 0).addScaledVector(along, -along.x);
  across.normalize();
  const back = new Vector3().crossVectors(along, across);
  return (far: number, wide: number, high: number): Joint => [
    hand[0] + along.x * far + across.x * wide + back.x * high,
    hand[1] + along.y * far + across.y * wide + back.y * high,
    hand[2] + along.z * far + across.z * wide + back.z * high,
  ];
}

export function sapper(j: Joints, look: Outfit, extra: Smooth[] = []) {
  const list: Smooth[] = [];
  const add = (geometry: BufferGeometry, hex: number) =>
    list.push([geometry, hex]);
  const { hip, chest } = j;
  const head = blend(chest, j.head, 0.87);
  const mid = blend(hip, chest, 0.5);
  const neck = blend(chest, head, 0.42);
  const spine = new Vector3(
    chest[0] - hip[0],
    chest[1] - hip[1],
    chest[2] - hip[2]
  ).normalize();
  add(
    limb(
      [
        [...blend(hip, chest, -0.16), 0.105],
        [...hip, 0.148],
        [...mid, 0.142],
        [...blend(hip, chest, 0.8), 0.162],
        [...chest, 0.142],
        [...blend(chest, head, 0.22), 0.076],
      ],
      14
    ),
    look.shirt
  );
  add(
    limb(
      [
        [...blend(hip, chest, -0.17), 0.108],
        [...hip, 0.153],
        [...blend(hip, chest, 0.14), 0.149],
      ],
      14
    ),
    look.trousers
  );
  add(
    limb(
      [
        [...blend(chest, head, 0.1), 0.062],
        [...neck, 0.055],
        [...blend(chest, head, 0.7), 0.055],
      ],
      10
    ),
    SKIN
  );
  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1;
    const shoulder: Joint = [chest[0] + s * 0.175, chest[1], chest[2]];
    const elbow = j.elbows[side];
    const hand = j.hands[side];
    const cuff = look.bare ? 0.12 : 0.8;
    const reach = palm(elbow, hand);
    add(
      limb(
        [
          [...blend(chest, shoulder, 0.35), 0.09],
          [...shoulder, 0.078],
          [...blend(shoulder, elbow, 0.5), 0.06],
          [...elbow, 0.051],
          [...blend(elbow, hand, cuff), 0.05],
        ],
        10
      ),
      look.shirt
    );
    add(
      limb(
        [
          [...blend(elbow, hand, cuff - 0.1), 0.045],
          [...blend(elbow, hand, 0.9), 0.031],
          [...hand, 0.038],
          [...reach(0.045, 0, 0), 0.037],
          [...reach(0.06, 0, -0.004), 0.024],
        ],
        9
      ),
      SKIN
    );
    for (let i = 0; i < 4; i++) {
      const w = (i - 1.5) * 0.0185;
      const long = 1 - 0.09 * Math.abs(i - 1.4);
      add(
        limb(
          [
            [...reach(0.03, w, 0.004), 0.0125],
            [...reach(0.03 + 0.045 * long, w * 1.12, -0.004), 0.0115],
            [...reach(0.03 + 0.072 * long, w * 1.12, -0.022), 0.0105],
            [...reach(0.03 + 0.08 * long, w * 1.1, -0.043), 0.007],
          ],
          7
        ),
        SKIN
      );
    }
    add(
      limb(
        [
          [...reach(-0.005, -s * 0.02, -0.004), 0.017],
          [...reach(0.03, -s * 0.05, -0.012), 0.0135],
          [...reach(0.055, -s * 0.055, -0.028), 0.009],
        ],
        7
      ),
      SKIN
    );
    const knee = j.knees[side];
    const foot = j.feet[side];
    const thigh: Joint = [hip[0] + s * 0.085, hip[1], hip[2]];
    add(
      limb(
        [
          [...thigh, 0.1],
          [...blend(thigh, knee, 0.45), 0.087],
          [...knee, 0.067],
          [...blend(knee, foot, 0.3), 0.064],
          [...blend(knee, foot, 0.85), 0.05],
        ],
        11
      ),
      look.trousers
    );
    const toe = new Vector3(
      foot[0] - knee[0],
      foot[1] - knee[1],
      foot[2] - knee[2]
    ).normalize();
    const out = new Vector3(0, 1, 0)
      .addScaledVector(toe, -toe.y)
      .addScaledVector(new Vector3(0, 0, -1), toe.y < -0.7 ? 1 : 0)
      .normalize();
    add(
      limb(
        [
          [...blend(knee, foot, 0.8), 0.056],
          [...foot, 0.056],
          [
            foot[0] + out.x * 0.1,
            foot[1] + out.y * 0.1,
            foot[2] + out.z * 0.1,
            0.047,
          ],
          [
            foot[0] + out.x * 0.19,
            foot[1] + out.y * 0.19,
            foot[2] + out.z * 0.19,
            0.026,
          ],
        ],
        9
      ),
      0x211b17
    );
  }
  const nose = j.face ?? 0;
  const skull = (r: number, sx: number, sy: number, sz: number, lift: number) =>
    new SphereGeometry(r, 16, 12)
      .scale(sx, sy, sz)
      .translate(0, lift, 0)
      .rotateX(nose)
      .translate(...head);
  add(skull(0.1, 0.84, 1.14, 0.98, 0), SKIN);
  add(
    new SphereGeometry(0.026, 7, 6)
      .scale(0.75, 1.1, 0.9)
      .translate(0, -0.018, -0.1)
      .rotateX(nose)
      .translate(...head),
    SKIN
  );
  add(
    new SphereGeometry(0.105, 14, 10)
      .scale(0.88, 1, 0.95)
      .translate(0, 0.028, 0.018)
      .rotateX(nose)
      .translate(...head),
    0x2b2018
  );
  add(
    new SphereGeometry(look.helmet ? 0.15 : 0.115, 16, 8)
      .scale(0.96, look.helmet ? 0.42 : 0.5, 1.04)
      .translate(0, 0.082, 0)
      .rotateX(nose)
      .translate(...head),
    look.helmet ? 0x4c4a35 : 0x5c5338
  );
  add(
    limb(
      [
        [chest[0] - 0.1, chest[1] + spine.y * 0.02, chest[2] - 0.135, 0.014],
        [hip[0] - 0.08, hip[1] + 0.04, hip[2] - 0.15, 0.014],
      ],
      4
    ),
    0x3a3023
  );
  add(
    limb(
      [
        [chest[0] + 0.1, chest[1] + spine.y * 0.02, chest[2] - 0.135, 0.014],
        [hip[0] + 0.08, hip[1] + 0.04, hip[2] - 0.15, 0.014],
      ],
      4
    ),
    0x3a3023
  );
  return fuse([...list, ...extra]);
}

export class Morph {
  readonly mesh: Mesh;
  private readonly uniforms = { uPose: { value: 0 } };

  constructor(
    stage: CineStage,
    from: BufferGeometry,
    to: BufferGeometry,
    shadow = true
  ) {
    from.setAttribute("aNext", to.getAttribute("position").clone());
    from.setAttribute("aTurn", to.getAttribute("normal").clone());
    to.dispose();
    const inject = {
      key: "morph",
      uniforms: this.uniforms,
      vertexHead:
        "attribute vec3 aNext; attribute vec3 aTurn; uniform float uPose;",
      normal: "objectNormal = normalize(mix(objectNormal, aTurn, uPose));",
      vertex: "transformed = mix(transformed, aNext, uPose);",
    };
    this.mesh = new Mesh(
      from,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), inject)
    );
    this.mesh.scale.setScalar(0.001);
    this.mesh.castShadow = shadow;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = litDepth(stage.env, inject);
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  pose(u: number) {
    this.uniforms.uPose.value = u;
  }
}

const TUNNEL = { w: 0.98, h: 1.42, length: 13 };

export function gallery(): BufferGeometry {
  const { w, h, length } = TUNNEL;
  const parts: Part[] = [];
  const board = (i: number) => PLANK[Math.floor(noise(i * 1.7) * 4)]!;
  for (let i = 0; i < length / 0.235; i++) {
    const z = 0.42 + i * 0.235;
    for (const side of [-1, 1])
      for (let k = 0; k < 2; k++)
        parts.push(
          box(0.05, h / 2 - 0.008, 0.224, board(i * 3 + side + k * 7), {
            x: side * (w / 2 + 0.028 + 0.012 * noise(i * 5 + side + k)),
            y: h * (0.25 + k * 0.5),
            z,
            ry: (noise(i * 7 + side) - 0.5) * 0.05,
          })
        );
    parts.push(
      box(w + 0.1, 0.05, 0.224, board(i * 5), {
        y: h + 0.026 + 0.01 * noise(i * 11),
        z,
        rz: (noise(i * 13) - 0.5) * 0.02,
      }),
      box(w + 0.1, 0.05, 0.224, board(i * 9 + 2), { y: -0.03, z })
    );
    if (i % 5 === 1) {
      for (const side of [-1, 1])
        parts.push(
          box(0.09, h, 0.11, 0x5a4329, {
            x: side * (w / 2 - 0.045),
            y: h / 2,
            z,
          })
        );
      parts.push(box(w, 0.1, 0.11, 0x5a4329, { y: h - 0.05, z }));
    }
  }
  for (const side of [-1, 1])
    parts.push(
      box(0.05, 0.045, length, 0x4f3d27, {
        x: side * 0.2,
        y: 0.02,
        z: 1.9 + length / 2,
      })
    );
  parts.push(
    tube(0.055, 0.055, length, 0x4b4e48, {
      x: -w / 2 + 0.11,
      y: h - 0.17,
      z: 0.5 + length / 2,
    })
  );
  for (let i = 0; i < 8; i++)
    parts.push(
      tube(0.066, 0.066, 0.06, 0x3c3e39, {
        x: -w / 2 + 0.11,
        y: h - 0.17,
        z: 1.2 + i * 1.6,
      })
    );
  parts.push(box(w + 1, h + 1, 0.1, 0x120f0c, { y: h / 2, z: length }));
  return fuse([], parts);
}

export function clayFace(): BufferGeometry {
  const { w, h } = TUNNEL;
  const n = 90;
  const span = 3.4;
  const position: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const tint = new Color();
  const hole = (x: number, y: number) =>
    Math.max(Math.abs(x) - w / 2, Math.abs(y - h / 2) - h / 2);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * span * 1.5;
      const y = h / 2 + (j / n - 0.5) * span;
      const cut =
        0.03 * noise(Math.floor(x * 7) * 3.1 + Math.floor(y * 5) * 7.7) +
        0.02 * noise(i * 3.3 + j * 1.9);
      const d = hole(x, y);
      position.push(x, y, d < 0.02 ? 0.44 : -cut + 0.1 * Math.exp(-d * 9));
      tint
        .set(CLAY)
        .multiplyScalar(
          0.5 +
            0.5 * noise(Math.floor(x * 7) * 5.1 + Math.floor(y * 5) * 2.7) +
            0.2 * noise(i * 7 + j * 5)
        );
      colour.push(tint.r, tint.g, tint.b);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * span * 1.5;
      const y = h / 2 + ((j + 0.5) / n - 0.5) * span;
      if (hole(x, y) < -0.02) continue;
      const a = j * (n + 1) + i;
      index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colour), 3)
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function lump(seed: number, r = 0.11): BufferGeometry {
  const body = new IcosahedronGeometry(r, 1);
  const at = body.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const k =
      0.8 +
      0.4 *
        noise(
          Math.round(at.getX(i) * 60) * 3 +
            Math.round(at.getY(i) * 60) * 7 +
            Math.round(at.getZ(i) * 60) * 13 +
            seed
        );
    at.setXYZ(i, at.getX(i) * k * 1.25, at.getY(i) * k * 0.75, at.getZ(i) * k);
  }
  body.computeVertexNormals();
  return fuse([[body, CLAY]]);
}

export function bench(): BufferGeometry {
  const list: Smooth[] = [];
  for (let i = 0; i < 26; i++) {
    const x = (noise(i * 3.1) - 0.5) * 0.8;
    const z = 0.02 + noise(i * 5.3) * 0.55;
    list.push([
      lump(i, 0.07 + 0.08 * noise(i * 7.1)).translate(x, 0.04, z),
      CLAY,
    ]);
  }
  return fuse(list);
}

export function cross(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.24, 0.05, 1.5, 0x6d5436, { y: 0.62, z: 1.62, rx: -0.72 }),
      box(0.92, 0.07, 0.12, 0x6d5436, { y: 0.88, z: 1.72, rx: -0.72 }),
    ]
  );
}

const blade = (y: number, z: number, tilt: number): Smooth[] => {
  const place = ([geometry, color]: Part): Smooth => [
    geometry.rotateX(tilt).translate(0, y, z),
    color.getHex(),
  ];
  return [
    place(box(0.13, 0.02, 0.36, 0x7d8286, { z: -0.24 })),
    place(tube(0.022, 0.022, 0.34, 0x6d5436, { z: 0.06 })),
    place(box(0.34, 0.035, 0.035, 0x6d5436, { z: -0.02 })),
  ];
};

const kick = (u: number): BufferGeometry => {
  const z = 0.62 - 0.36 * u;
  const y = 0.5 - 0.03 * u;
  return sapper(
    {
      hip: [0, 0.42, 1.26],
      chest: [0, 0.76, 1.6],
      head: [0, 1.0, 1.72],
      face: 0.5,
      elbows: [
        [-0.36, 0.72, 1.44],
        [0.36, 0.72, 1.44],
      ],
      hands: [
        [-0.38, 0.92, 1.62],
        [0.38, 0.92, 1.62],
      ],
      knees: [
        [-0.17, 0.86 - 0.22 * u, 0.98 - 0.12 * u],
        [0.17, 0.86 - 0.22 * u, 0.98 - 0.12 * u],
      ],
      feet: [
        [-0.1, y + 0.03, z + 0.06],
        [0.1, y + 0.03, z + 0.06],
      ],
    },
    { shirt: 0x8d8468, trousers: 0x57503a, bare: true },
    blade(y, z, 0.06)
  );
};

export function kicker(stage: CineStage) {
  return new Morph(stage, kick(0), kick(1));
}

const heave = (u: number): BufferGeometry =>
  sapper(
    {
      hip: [0.2, 0.36, 2.72],
      chest: [0.13, 0.76, 2.55 + 0.05 * u],
      head: [0.08, 1.02, 2.42 + 0.05 * u],
      face: 0.35 - 0.2 * u,
      elbows: [
        [-0.12, 0.62 + 0.1 * u, 2.4],
        [0.36, 0.62 + 0.1 * u, 2.38],
      ],
      hands: [
        [-0.08, 0.36 + 0.34 * u, 2.16 + 0.1 * u],
        [0.2, 0.36 + 0.34 * u, 2.14 + 0.1 * u],
      ],
      knees: [
        [0.02, 0.42, 2.36],
        [0.36, 0.42, 2.4],
      ],
      feet: [
        [0.05, 0.07, 2.78],
        [0.34, 0.07, 2.82],
      ],
    },
    { shirt: 0x6a6144, trousers: 0x4f4833, bare: true },
    [[lump(3, 0.13).translate(0.06, 0.38 + 0.36 * u, 2.08 + 0.1 * u), CLAY]]
  );

export function bagger(stage: CineStage) {
  return new Morph(stage, heave(0), heave(1));
}

export function trolley(): BufferGeometry {
  const parts: Part[] = [
    box(0.52, 0.05, 1.0, 0x5d482d, { y: 0.2 }),
    box(0.52, 0.12, 0.05, 0x5d482d, { y: 0.27, z: 0.5 }),
    box(0.52, 0.12, 0.05, 0x5d482d, { y: 0.27, z: -0.5 }),
  ];
  for (const x of [-0.2, 0.2])
    for (const z of [-0.34, 0.34])
      parts.push(wheel(0.09, 0.05, 0x26221d, { x, y: 0.12, z }));
  const sacks: Smooth[] = [];
  for (let i = 0; i < 6; i++)
    sacks.push([
      bag(0.25, 0.17, 0.42, 0, 0, 0, 10)
        .rotateY(Math.PI / 2 + (noise(i) - 0.5) * 0.3)
        .translate(
          (noise(i * 3) - 0.5) * 0.08,
          0.31 + Math.floor(i / 3) * 0.16,
          ((i % 3) - 1) * 0.28
        ),
      0x7b6b4c,
    ]);
  return fuse(sacks, parts);
}

const shove = (u: number): BufferGeometry =>
  sapper(
    {
      hip: [0, 0.68, 0.98],
      chest: [0, 0.94, 0.62],
      head: [0, 1.06, 0.4],
      face: -0.15,
      elbows: [
        [-0.25, 0.72, 0.5],
        [0.25, 0.72, 0.5],
      ],
      hands: [
        [-0.17, 0.62, 0.22],
        [0.17, 0.62, 0.22],
      ],
      knees: [
        [-0.1, 0.42, 0.72 + 0.34 * u],
        [0.1, 0.42, 1.06 - 0.34 * u],
      ],
      feet: [
        [-0.1, 0.07 + 0.05 * (1 - u), 1.0 + 0.42 * u],
        [0.1, 0.07 + 0.05 * u, 1.42 - 0.42 * u],
      ],
    },
    { shirt: 0x77704f, trousers: 0x57503a, bare: true }
  );

export function trammer(stage: CineStage) {
  return new Morph(stage, shove(0), shove(1));
}

export function candle(): BufferGeometry {
  return fuse(
    [],
    [
      rod(0.017, 0.1, 0xd9cfae, { y: 0.05 }, 9),
      box(0.05, 0.012, 0.09, 0x2b2620, { y: -0.004 }),
    ]
  );
}

export function flame(): BufferGeometry {
  return new SphereGeometry(0.013, 10, 8)
    .scale(1, 2.2, 1)
    .translate(0, 0.13, 0);
}

export const ROOM = { w: 3.3, h: 2.15, deep: 6 };

export function chamber(end = true): BufferGeometry {
  const { w, h, deep } = ROOM;
  const parts: Part[] = [];
  const board = (i: number) => PLANK[Math.floor(noise(i * 2.3) * 4)]!;
  for (let i = 0; i < deep / 0.24; i++) {
    const z = -i * 0.24;
    for (const side of [-1, 1])
      parts.push(
        box(0.05, h, 0.228, board(i * 3 + side), {
          x: side * (w / 2 + 0.03 + 0.015 * noise(i * 5 + side)),
          y: h / 2,
          z,
        })
      );
    parts.push(
      box(w + 0.2, 0.06, 0.228, board(i * 5), { y: h + 0.03, z }),
      box(w + 0.2, 0.05, 0.228, board(i * 9), { y: -0.03, z })
    );
    if (i % 6 === 2) {
      for (const side of [-1, 1])
        parts.push(
          box(0.16, h, 0.17, 0x58422a, {
            x: side * (w / 2 - 0.08),
            y: h / 2,
            z,
          })
        );
      parts.push(box(w, 0.18, 0.18, 0x58422a, { y: h - 0.09, z }));
    }
  }
  if (end)
    parts.push(box(w + 0.4, h + 0.4, 0.06, 0x6f5f49, { y: h / 2, z: -deep }));
  return fuse([], parts);
}

export function tin(): BufferGeometry {
  return fuse(
    [],
    [
      box(0.25, 0.34, 0.25, 0x82857a, { y: 0.17 }),
      box(0.256, 0.018, 0.256, 0x5f625a, { y: 0.335 }),
      box(0.256, 0.018, 0.256, 0x5f625a, { y: 0.012 }),
      rod(0.045, 0.03, 0x4c4e47, { y: 0.352 }, 10),
      box(0.17, 0.11, 0.004, 0xb7ac86, { y: 0.18, z: 0.127 }),
    ]
  );
}

export function* tins(): Generator<
  [x: number, y: number, z: number, yaw: number]
> {
  const { w, deep } = ROOM;
  for (let k = 0; k < 20; k++)
    for (const side of [-1, 1])
      for (let c = 0; c < 3; c++) {
        const tall = 5 - c * 1 - (noise(k * 3 + c * 7 + side) > 0.7 ? 1 : 0);
        for (let y = 0; y < tall; y++)
          yield [
            side * (w / 2 - 0.3 - c * 0.262),
            y * 0.352,
            -0.75 - k * 0.262,
            (noise(k * 5 + c * 3 + y + side) - 0.5) * 0.12 +
              (side > 0 ? -Math.PI / 2 : Math.PI / 2) * (c === 2 ? 1 : 0),
          ];
      }
  for (let i = 0; i < 5; i++)
    for (let y = 0; y < 5; y++)
      yield [
        (i - 2) * 0.262,
        y * 0.352,
        -deep + 0.35,
        0.05 * (noise(i + y) - 0.5),
      ];
}

export function leads(): BufferGeometry {
  const list: Smooth[] = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1;
    const z = -1.1 - i * 0.5;
    const top = 1.06 + 0.35 * (i % 3 ? 1 : 0) * 0;
    list.push([
      limb(
        [
          [side * 0.82, top, z, 0.007],
          [side * 0.62, top - 0.06, z + 0.03, 0.007],
          [side * 0.52, 0.5, z + 0.1, 0.007],
          [side * 0.3, 0.02, z + 0.3, 0.007],
          [side * 0.06 + 0.02 * i, 0.012, z + 0.8, 0.007],
          [0.02 * (i - 4), 0.012, 0.6, 0.007],
          [0.02 * (i - 4), 0.012, 2.4, 0.007],
        ],
        5
      ),
      i % 3 ? 0x5e1f18 : 0x1b1a18,
    ]);
  }
  return fuse(list);
}

const stow = (u: number): BufferGeometry =>
  sapper(
    {
      hip: [-0.62, 0.78, 1.2],
      chest: [-0.5 + 0.06 * u, 1.18, 1.05 - 0.05 * u],
      head: [-0.44 + 0.08 * u, 1.44, 0.98 - 0.05 * u],
      face: -0.25,
      elbows: [
        [-0.6 + 0.12 * u, 0.98 + 0.1 * u, 0.82],
        [-0.16 + 0.12 * u, 0.98 + 0.12 * u, 0.86],
      ],
      hands: [
        [-0.5 + 0.34 * u, 0.86 + 0.3 * u, 0.74 - 0.44 * u],
        [-0.14 + 0.34 * u, 0.86 + 0.3 * u, 0.76 - 0.44 * u],
      ],
      knees: [
        [-0.72, 0.46, 1.02],
        [-0.44, 0.46, 0.96],
      ],
      feet: [
        [-0.74, 0.07, 1.22],
        [-0.42, 0.07, 1.14],
      ],
    },
    { shirt: 0x6e6547, trousers: 0x504934, bare: true }
  );

export function stower(stage: CineStage) {
  return new Morph(stage, stow(0), stow(1));
}

const fire = (u: number): BufferGeometry =>
  sapper(
    {
      hip: [0, 0.42, 0.62],
      chest: [0, 0.86 - 0.05 * u, 0.44 - 0.04 * u],
      head: [0, 1.13 - 0.06 * u, 0.36 - 0.05 * u],
      face: -0.42,
      elbows: [
        [-0.3, 0.76 - 0.12 * u, 0.22],
        [0.3, 0.76 - 0.12 * u, 0.22],
      ],
      hands: [
        [-0.1, 0.66 - 0.24 * u, 0.02],
        [0.1, 0.66 - 0.24 * u, 0.02],
      ],
      knees: [
        [-0.2, 0.46, 0.24],
        [0.24, 0.1, 0.36],
      ],
      feet: [
        [-0.2, 0.06, 0.42],
        [0.2, 0.08, 0.86],
      ],
    },
    { shirt: 0x5e5436, trousers: 0x554c31, helmet: true },
    [
      [
        limb(
          [
            [-0.15, 0.66 - 0.24 * u, 0.02, 0.016],
            [0.15, 0.66 - 0.24 * u, 0.02, 0.016],
          ],
          8
        ),
        0x2a2119,
      ],
      [
        limb(
          [
            [0, 0.25, 0.02, 0.012],
            [0, 0.66 - 0.24 * u, 0.02, 0.012],
          ],
          6
        ),
        0x8f8a78,
      ],
    ]
  );

const watch = (u: number): BufferGeometry =>
  sapper(
    {
      hip: [0, 0.96, 0],
      chest: [0, 1.4, -0.02],
      head: [0.01, 1.68, -0.07],
      face: -0.3 - 0.12 * u,
      elbows: [
        [-0.3, 1.15, -0.1],
        [0.33 - 0.03 * u, 1.5 - 0.34 * u, -0.1],
      ],
      hands: [
        [-0.1, 1.24, -0.32],
        [0.3 - 0.06 * u, 1.78 - 0.74 * u, -0.16 - 0.18 * u],
      ],
      knees: [
        [-0.1, 0.52, -0.03],
        [0.11, 0.52, -0.02],
      ],
      feet: [
        [-0.12, 0.08, 0.02],
        [0.13, 0.08, 0],
      ],
    },
    { shirt: 0x6b6040, trousers: 0x6a5f40, helmet: true },
    [
      [
        new SphereGeometry(0.03, 12, 8)
          .scale(1, 1, 0.35)
          .rotateX(-0.7)
          .translate(-0.09, 1.31, -0.35),
        0xc9b68a,
      ],
      [
        limb(
          [
            [-0.14, 0.9, -0.17, 0.014],
            [0.02, 1.18, -0.175, 0.014],
            [0.15, 1.42, -0.12, 0.014],
          ],
          5
        ),
        0x4a3420,
      ],
      [
        limb(
          [
            [-0.17, 0.93, 0, 0.02],
            [0, 0.93, -0.165, 0.02],
            [0.17, 0.93, 0, 0.02],
          ],
          5
        ),
        0x4a3420,
      ],
    ]
  );

export function officer(stage: CineStage) {
  return new Morph(stage, watch(0), watch(1));
}

export function firer(stage: CineStage) {
  return new Morph(stage, fire(0), fire(1));
}

export function exploder(): BufferGeometry {
  return fuse(
    [
      [
        limb(
          [
            [0.1, 0.3, 0.05, 0.008],
            [0.3, 0.12, -0.05, 0.008],
            [0.7, 0.01, -0.3, 0.008],
            [1.6, 0.01, -0.9, 0.008],
          ],
          5
        ),
        0x5e1f18,
      ],
      [
        limb(
          [
            [-0.1, 0.3, 0.05, 0.008],
            [0.1, 0.1, -0.12, 0.008],
            [0.62, 0.01, -0.36, 0.008],
            [1.6, 0.01, -0.98, 0.008],
          ],
          5
        ),
        0x1b1a18,
      ],
    ],
    [
      box(0.3, 0.3, 0.22, 0x5d4225, { y: 0.15, z: 0.02 }),
      box(0.32, 0.025, 0.24, 0x3d2c19, { y: 0.3, z: 0.02 }),
      box(0.305, 0.03, 0.225, 0x2b2118, { y: 0.08, z: 0.02 }),
      rod(0.018, 0.04, 0xa88a4a, { x: 0.1, y: 0.32, z: 0.05 }, 8),
      rod(0.018, 0.04, 0xa88a4a, { x: -0.1, y: 0.32, z: 0.05 }, 8),
      part(new SphereGeometry(0.01, 6, 5), 0xa88a4a, { y: 0.32, z: -0.05 }),
    ]
  );
}
