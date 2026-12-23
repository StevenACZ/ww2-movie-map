import {
  type BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";
import {
  box,
  dome,
  type Part,
  part,
  profile,
  rod,
  star,
  tube,
  wheel,
} from "../../arsenal/parts";
import { lit } from "./env";
import type { CineStage } from "./stage";
import { fuse } from "./superfort";

const OLIVE = 0x4d4e36;
const DARK = 0x3a3b2a;
const TRACK = 0x26241f;

export function pershingHull(): BufferGeometry {
  const parts: Part[] = [
    profile(
      [
        [-3.05, 1.02],
        [-3.12, 1.55],
        [-1.2, 1.78],
        [1.75, 1.78],
        [3.15, 1.1],
        [2.6, 0.5],
        [-2.7, 0.5],
      ],
      2.2,
      OLIVE
    ),
    box(3.36, 0.06, 5.7, OLIVE, { y: 1.36, z: -0.1 }),
    box(2, 0.16, 1.7, DARK, { y: 1.75, z: -1.95 }),
    star(0.4, 0xc4c3b5, { y: 1.47, z: 2.44, rx: -1.1 }),
    dome(0.15, DARK, { x: 0.62, y: 1.5, z: 2.28 }, 9),
    tube(0.03, 0.025, 0.5, 0x1c1c1a, { x: 0.62, y: 1.54, z: 2.5 }),
    rod(0.27, 0.1, DARK, { x: 0.55, y: 1.83, z: 1.3 }, 12),
    rod(0.27, 0.1, DARK, { x: -0.55, y: 1.83, z: 1.3 }, 12),
  ];
  for (let i = 0; i < 7; i++)
    parts.push(box(1.8, 0.04, 0.09, 0x2a2b20, { y: 1.85, z: -2.6 + i * 0.22 }));
  for (const side of [-1, 1]) {
    parts.push(
      profile(
        [
          [-3, 0.78],
          [-2.45, 0.05],
          [2.3, 0.05],
          [3.12, 0.74],
          [2.85, 1.12],
          [-2.8, 1.12],
        ],
        0.58,
        TRACK,
        { x: side * 1.42 }
      ),
      box(0.56, 0.42, 1.5, OLIVE, { x: side * 1.4, y: 1.58, z: 0.7 }),
      box(0.56, 0.42, 1.3, OLIVE, { x: side * 1.4, y: 1.58, z: -0.9 }),
      box(0.5, 0.3, 0.6, 0x6a6348, { x: side * 1.4, y: 1.92, z: -1 }),
      dome(0.1, 0xb9b8a8, { x: side * 1.05, y: 1.55, z: 2.32 }, 8)
    );
    for (let i = 0; i < 6; i++)
      parts.push(
        wheel(0.34, 0.12, 0x2b2a25, {
          x: side * 1.72,
          y: 0.42,
          z: -2 + i * 0.82,
        }),
        wheel(0.23, 0.16, 0x4e4f39, {
          x: side * 1.72,
          y: 0.42,
          z: -2 + i * 0.82,
        })
      );
    parts.push(
      wheel(0.32, 0.18, 0x4e4f39, { x: side * 1.7, y: 0.72, z: 2.72 }),
      wheel(0.32, 0.18, 0x4e4f39, { x: side * 1.7, y: 0.72, z: -2.68 })
    );
    for (let i = 0; i < 28; i++)
      parts.push(
        box(0.6, 0.05, 0.09, 0x3a3833, {
          x: side * 1.42,
          y: 0.04,
          z: -2.4 + i * 0.17,
        }),
        box(0.6, 0.05, 0.09, 0x3a3833, {
          x: side * 1.42,
          y: 1.13,
          z: -2.7 + i * 0.2,
        })
      );
  }
  return fuse([], parts);
}

export function pershingTurret(): BufferGeometry {
  const parts: Part[] = [
    part(new CylinderGeometry(1.08, 1.22, 0.86, 20), OLIVE, {
      y: 0.45,
      sz: 1.2,
    }),
    dome(1.08, OLIVE, { y: 0.87, sy: 0.16, sz: 1.2 }, 18),
    box(1.5, 0.66, 1.2, OLIVE, { y: 0.5, z: -1.4 }),
    box(1.24, 0.66, 0.4, DARK, { y: 0.48, z: 1.3 }),
    rod(0.34, 0.22, DARK, { x: 0.46, y: 1.06, z: -0.2 }, 14),
    rod(0.28, 0.08, DARK, { x: -0.48, y: 1.03, z: -0.1 }, 12),
    tube(0.04, 0.03, 1.2, 0x1c1c1a, { x: 0.2, y: 1.36, z: -1, rx: -0.14 }),
    rod(0.012, 2.6, 0x1c1c1a, { x: -0.62, y: 2, z: -1.2 }, 3),
    box(1.6, 0.4, 0.5, 0x6a6348, { y: 0.56, z: -2.15 }),
  ];
  for (const side of [-1, 1])
    parts.push(
      star(0.3, 0xc4c3b5, {
        x: side * 1.19,
        y: 0.48,
        z: 0.05,
        ry: (side * Math.PI) / 2,
      })
    );
  return fuse([], parts);
}

export function pershingGun(): BufferGeometry {
  return fuse(
    [],
    [
      tube(0.13, 0.085, 4.1, 0x3b3c2c, { z: 2.05 }, 14),
      tube(0.16, 0.16, 0.5, 0x35362a, { z: 0.2 }, 14),
      tube(0.135, 0.135, 0.42, 0x2c2d22, { z: 4.2 }, 14),
      box(0.36, 0.13, 0.12, 0x17170f, { z: 4.12 }),
      box(0.36, 0.13, 0.12, 0x17170f, { z: 4.3 }),
    ]
  );
}

export const TURRET = [0, 1.76, 0.75] as const;
export const GUN = [0, 0.48, 1.45] as const;
export const MUZZLE = [0, 2.24, 6.65] as const;

export function greyed(geometry: BufferGeometry, hex: number, much = 0.8) {
  const color = geometry.getAttribute("color") as BufferAttribute;
  const to = new Color(hex);
  const own = new Color();
  for (let i = 0; i < color.count; i++) {
    own.fromBufferAttribute(color, i);
    const light = Math.min(1.5, (own.r + own.g + own.b) / 0.2);
    color.setXYZ(
      i,
      own.r + (to.r * light - own.r) * much,
      own.g + (to.g * light - own.g) * much,
      own.b + (to.b * light - own.b) * much
    );
  }
  return geometry;
}

export type Spot = readonly [
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  tone: number,
];

const matrix = new Matrix4();
const turn = new Quaternion();
const axis = new Vector3(0, 1, 0);
const place = new Vector3();
const grow = new Vector3();
const shade = new Color();

export function scatter(
  stage: CineStage,
  geometry: BufferGeometry,
  spots: readonly Spot[],
  shadow = true
) {
  const mesh = new InstancedMesh(
    geometry,
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true })),
    Math.max(1, spots.length)
  );
  mesh.count = spots.length;
  spots.forEach(([x, y, z, yaw, size, tone], i) => {
    mesh.setMatrixAt(
      i,
      matrix.compose(
        place.set(x, y, z),
        turn.setFromAxisAngle(axis, yaw),
        grow.setScalar(0.001 * size)
      )
    );
    mesh.setColorAt(i, shade.setRGB(tone, tone, tone));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
  return mesh;
}
