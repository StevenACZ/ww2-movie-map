import {
  BufferAttribute,
  type BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { box, type Part, rod } from "../../arsenal/parts";
import { aim } from "./aircraft";
import { type Inject, lit, litDepth } from "./env";
import { bone } from "./monuments";
import { loft } from "./planes";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const BODY = 0;
const LEFT_LEG = 1;
const RIGHT_LEG = 2;
const LEFT_ARM = 3;
const RIGHT_ARM = 4;

const SKIN = 0xb08a72;
const FELT = 0x55524e;
const LEATHER = 0x2b2622;
const WOOD = 0x4a3524;
const IRON = 0x26282a;

type Level = [height: number, wide: number, deep: number, ahead?: number];

function tower(levels: Level[], sides = 12) {
  return loft(
    levels.map(([z, w, h, ahead = 0]) => ({ z, w, h, y: -ahead })),
    Math.max(5, Math.round(sides * fine))
  ).rotateX(-Math.PI / 2);
}

function ball(
  r: number,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1
) {
  return new SphereGeometry(r, Math.round(12 * fine), Math.round(9 * fine))
    .scale(sx, sy, sz)
    .translate(x, y, z);
}

function tag<T extends BufferGeometry>(geometry: T, limb: number): T {
  const count = geometry.getAttribute("position").count;
  geometry.setAttribute(
    "aLimb",
    new BufferAttribute(new Float32Array(count).fill(limb), 1)
  );
  return geometry;
}

export interface Dress {
  coat: number;
  legs: number;
  boots: number;
  head: number;
  hem?: number;
  wide?: number;
  hat: "ushanka" | "shawl" | "cap" | "helmet";
  wrap?: number;
  pack?: number;
  rifle?: boolean;
  pull?: boolean;
  tucked?: boolean;
  hug?: boolean;
  row?: boolean;
}

let fine = 1;

export function distant(dress: Dress): BufferGeometry {
  fine = 0.5;
  const geometry = figure(dress);
  fine = 1;
  return geometry;
}

export function figure(dress: Dress): BufferGeometry {
  const { coat, legs, boots, head, hem = 0.62, wide = 1, hat } = dress;
  const soft: [BufferGeometry, number, number][] = [];
  const hard: [Part, number][] = [];
  const add = (geometry: BufferGeometry, hex: number, limb = BODY) =>
    soft.push([geometry, hex, limb]);
  for (const [side, limb] of [
    [-1, LEFT_LEG],
    [1, RIGHT_LEG],
  ] as const) {
    add(
      tower(
        [
          [0.36, 0.075, 0.085],
          [0.5, 0.085, 0.095],
          [0.72, 0.1, 0.11],
          [0.94, 0.11, 0.12],
        ],
        9
      ).translate(side * 0.1, 0, 0),
      legs,
      limb
    );
    add(
      tower(
        [
          [0, 0.07, 0.15, 0.06],
          [0.05, 0.075, 0.155, 0.06],
          [0.12, 0.07, 0.1, 0.015],
          [0.3, 0.075, 0.08],
          [0.42, 0.088, 0.095],
        ],
        9
      ).translate(side * 0.1, 0, 0),
      boots,
      limb
    );
  }
  add(
    tower(
      [
        [hem, 0.27 * wide, 0.22 * wide],
        [hem + 0.14, 0.25 * wide, 0.2 * wide],
        [0.98, 0.205 * wide, 0.155 * wide],
        [1.04, 0.2 * wide, 0.15 * wide],
        [1.22, 0.215 * wide, 0.165 * wide, 0.01],
        [1.36, 0.205 * wide, 0.145 * wide],
        [1.43, 0.165 * wide, 0.12],
        [1.48, 0.1, 0.09, 0.01],
        [1.53, 0.07, 0.07, 0.015],
      ],
      16
    ),
    coat
  );
  add(
    tower(
      [
        [0.985, 0.212 * wide, 0.162 * wide],
        [1.035, 0.21 * wide, 0.16 * wide],
      ],
      16
    ),
    LEATHER
  );
  for (const [side, limb] of [
    [-1, LEFT_ARM],
    [1, RIGHT_ARM],
  ] as const) {
    if (dress.hug) {
      const low = side > 0 ? -0.12 : 0.06;
      add(
        bone(
          [
            [side * 0.17 * wide, 1.4, -0.01, 0.075],
            [side * 0.25 * wide, 1.31 + low * 0.3, 0.1, 0.082],
            [side * 0.27 * wide, 1.24 + low * 0.7, 0.26, 0.068],
            [side * 0.12, 1.26 + low, 0.4, 0.058],
            [side * -0.02, 1.28 + low, 0.43, 0.05],
          ],
          10
        ),
        coat
      );
      continue;
    }
    const bent = dress.tucked || (dress.pull && side === 1);
    const back = dress.pull && side === 1 ? -0.28 : 0.2;
    add(
      tower(
        bent
          ? [
              [1.02, 0.062, 0.065, back],
              [1.08, 0.068, 0.072, back * 0.6],
              [1.2, 0.072, 0.075, back * 0.15],
              [1.32, 0.08, 0.088],
              [1.4, 0.07, 0.078],
              [1.45, 0.035, 0.045],
            ]
          : [
              [0.8, 0.055, 0.058, 0.06],
              [0.98, 0.066, 0.068, 0.03],
              [1.16, 0.07, 0.074],
              [1.32, 0.08, 0.088],
              [1.4, 0.07, 0.078],
              [1.45, 0.035, 0.045],
            ],
        10
      )
        .translate(0, -1.4, 0)
        .rotateZ(side * (dress.tucked ? -0.02 : 0.11))
        .translate(side * 0.196 * wide, 1.4, 0),
      coat,
      dress.tucked || dress.pull ? BODY : limb
    );
    add(
      ball(
        0.055,
        side * (dress.tucked ? 0.12 : 0.262) * wide,
        bent ? 1.02 : 0.77,
        bent ? back * 1.1 : 0.07
      ),
      FELT,
      dress.tucked || dress.pull ? BODY : limb
    );
  }
  add(ball(0.1, 0, 1.6, 0.03, 0.86, 1.12, 0.98), SKIN);
  if (hat === "ushanka") {
    add(ball(0.125, 0, 1.66, 0.0, 0.98, 0.86, 1.05), head);
    for (const side of [-1, 1])
      add(ball(0.06, side * 0.1, 1.57, 0, 0.6, 1.5, 1), head);
    add(ball(0.06, 0, 1.69, 0.105, 1.5, 0.75, 0.6), head);
  } else if (hat === "shawl") {
    add(ball(0.135, 0, 1.63, -0.018, 0.96, 1.12, 1), head);
    add(
      tower(
        [
          [1.36, 0.23, 0.17],
          [1.44, 0.18, 0.14, 0.01],
          [1.52, 0.11, 0.11, 0.01],
        ],
        14
      ),
      head
    );
  } else if (hat === "helmet") {
    add(ball(0.14, 0, 1.665, 0, 0.98, 0.78, 1.08), head);
    add(ball(0.115, 0, 1.57, -0.02, 0.98, 0.9, 0.95), FELT);
  } else {
    add(ball(0.115, 0, 1.655, -0.005, 0.98, 0.72, 1.05), head);
    add(
      tower(
        [
          [1.42, 0.13, 0.12, 0.01],
          [1.56, 0.115, 0.115, 0.0],
          [1.63, 0.112, 0.112, -0.02],
        ],
        12
      ),
      FELT
    );
  }
  if (dress.wrap !== undefined)
    add(
      tower(
        [
          [0.86, 0.33, 0.25],
          [1.02, 0.31, 0.235],
          [1.24, 0.29, 0.21, 0.01],
          [1.4, 0.24, 0.17, 0.01],
          [1.5, 0.13, 0.13, 0.01],
          [1.56, 0.12, 0.12],
        ],
        16
      ),
      dress.wrap
    );
  if (dress.pack !== undefined)
    add(ball(0.165, 0, 1.2, -0.21, 0.95, 1.15, 0.72), dress.pack);
  if (dress.rifle)
    hard.push(
      [
        rod(0.014, 0.72, IRON, { x: 0.13, y: 1.62, z: -0.2, rz: -0.12 }, 6),
        BODY,
      ],
      [
        box(0.045, 0.72, 0.055, WOOD, {
          x: 0.05,
          y: 0.98,
          z: -0.2,
          rz: -0.12,
        }),
        BODY,
      ]
    );
  return fuse(
    soft.map(([geometry, hex, limb]): Smooth => [tag(geometry, limb), hex]),
    hard.map(([[geometry, color], limb]): Part => [tag(geometry, limb), color])
  );
}

export function speck({ coat, legs, head, hem = 0.55 }: Dress): BufferGeometry {
  fine = 0.4;
  const soft: [BufferGeometry, number, number][] = [
    [
      tower([
        [hem, 0.24, 0.2],
        [1.0, 0.21, 0.16],
        [1.38, 0.23, 0.15],
        [1.5, 0.08, 0.08],
      ]),
      coat,
      BODY,
    ],
    [
      tower([
        [1.48, 0.08, 0.08],
        [1.62, 0.12, 0.12],
        [1.77, 0.06, 0.06],
      ]),
      head,
      BODY,
    ],
  ];
  for (const [side, limb] of [
    [-1, LEFT_LEG],
    [1, RIGHT_LEG],
  ] as const)
    soft.push([
      tower([
        [0, 0.08, 0.12],
        [0.8, 0.1, 0.1],
      ]).translate(side * 0.1, 0, 0),
      legs,
      limb,
    ]);
  fine = 1;
  return fuse(
    soft.map(([geometry, hex, limb]): Smooth => [tag(geometry, limb), hex])
  );
}

export function seated(dress: Dress): BufferGeometry {
  const { coat, legs, boots, head, wide = 1 } = dress;
  const parts: [BufferGeometry, number][] = [
    [
      tower(
        [
          [0, 0.24 * wide, 0.24 * wide],
          [0.16, 0.22 * wide, 0.19 * wide],
          [0.42, 0.225 * wide, 0.17 * wide, 0.02],
          [0.58, 0.22 * wide, 0.145 * wide, 0.03],
          [0.67, 0.13, 0.11, 0.04],
          [0.72, 0.075, 0.075, 0.05],
        ],
        14
      ),
      coat,
    ],
    [ball(0.1, 0, 0.8, 0.09, 0.86, 1.1, 0.98), SKIN],
    [ball(0.128, 0, 0.855, 0.05, 0.98, 0.9, 1.05), head],
    [ball(0.2, 0, 0.24, 0.24, 1.15, 0.5, 0.6), coat],
  ];
  for (const side of [-1, 1])
    parts.push(
      [ball(0.105, side * 0.12, 0.1, 0.26, 0.9, 0.85, 2.1), legs],
      [
        tower(
          [
            [-0.4, 0.07, 0.13, 0.5],
            [-0.32, 0.07, 0.09, 0.46],
            [0.1, 0.085, 0.09, 0.44],
          ],
          9
        ).translate(side * 0.12, 0, 0),
        boots,
      ],
      ...(dress.row
        ? ([
            [
              bone(
                [
                  [side * 0.18 * wide, 0.58, 0.02, 0.07],
                  [side * 0.27 * wide, 0.42, 0.14, 0.078],
                  [side * 0.24 * wide, 0.36, 0.34, 0.066],
                  [side * 0.16, 0.4, 0.52, 0.052],
                ],
                9
              ),
              coat,
            ],
            [ball(0.055, side * 0.15, 0.41, 0.56), FELT],
          ] as [BufferGeometry, number][])
        : ([
            [ball(0.075, side * 0.23 * wide, 0.42, 0.1, 0.9, 2.1, 1.2), coat],
          ] as [BufferGeometry, number][]))
    );
  if (dress.pack !== undefined)
    parts.push([ball(0.19, 0, 0.36, -0.22, 0.9, 1.05, 0.62), dress.pack]);
  if (dress.hat === "ushanka")
    for (const side of [-1, 1])
      parts.push([ball(0.055, side * 0.1, 0.78, 0.05, 0.6, 1.5, 1), head]);
  return fuse(
    parts.map(([geometry, hex]): Smooth => [tag(geometry, BODY), hex])
  );
}

const WALK: Inject = {
  key: "walk",
  fragmentHead: "varying vec3 vBody;",
  color: /* glsl */ `
{
  vec4 fold = textureLod(tNoise, vec3(vBody.x * 0.9, vBody.y * 0.34, vBody.z * 0.9), 0.0);
  vec4 weave = textureLod(tNoise, vBody * 2.7, 0.0);
  float near = smoothstep(0.02, 0.004, length(fwidth(vBody)));
  diffuseColor.rgb *= mix(1.0, 0.62 + 0.5 * fold.r + 0.24 * weave.b, near);
}`,
  emissive: /* glsl */ `
{
  float top = inverseTransformDirection(normal, viewMatrix).y;
  float grip = textureLod(tNoise, vBody * 1.6, 0.0).b;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.76, 0.82), uFrost * smoothstep(0.42, 0.95, top + (grip - 0.5) * 0.7) * (0.15 + 0.85 * smoothstep(1.2, 1.42, vBody.y)));
}`,
  vertexHead: /* glsl */ `
varying vec3 vBody;
attribute float aLimb;
attribute vec3 aGait;
vec2 swung(vec2 p, vec2 pivot, float a) {
  vec2 d = p - pivot;
  float c = cos(a);
  float s = sin(a);
  return pivot + vec2(d.x * c + d.y * s, d.y * c - d.x * s);
}
vec2 stride(vec2 p, float rest, bool free) {
  float ph = aGait.x + (aLimb == 2.0 || aLimb == 3.0 ? 3.14159265 : 0.0);
  if (aLimb > 0.5 && aLimb < 2.5) {
    float bend = aGait.y * 1.5 * max(cos(ph - 0.35), 0.0);
    if (rest < 0.48) p = swung(p, free ? vec2(0.0) : vec2(0.48, 0.0), bend);
    p = swung(p, free ? vec2(0.0) : vec2(0.92, 0.0), -aGait.y * sin(ph));
  } else if (aLimb > 2.5) {
    p = swung(p, free ? vec2(0.0) : vec2(1.4, 0.0), -aGait.y * 0.7 * sin(ph));
  }
  float up = smoothstep(0.8, 1.6, rest) * aGait.z;
  p = swung(p, free ? vec2(0.0) : vec2(0.92, 0.0), -up);
  if (!free) p.x += 0.05 * aGait.y * (cos(2.0 * aGait.x) - 1.0);
  return p;
}`,
  normal: `objectNormal.yz = stride(objectNormal.yz, position.y, true);`,
  vertex: `vBody = position;
transformed.yz = stride(transformed.yz, position.y, false);`,
};

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export class Crowd {
  readonly mesh: InstancedMesh;
  readonly uniforms = { uFrost: { value: 0.7 }, ...LAMPS };
  private readonly gait: InstancedBufferAttribute;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number
  ) {
    this.gait = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.gait.setUsage(35048);
    geometry.setAttribute("aGait", this.gait);
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        ...WALK,
        uniforms: this.uniforms,
        fragmentHead: `${WALK.fragmentHead}\nuniform float uFrost;\n${LAMP_HEAD}`,
        light: LAMP_GLSL,
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "walk",
      vertexHead: WALK.vertexHead,
      vertex: WALK.vertex,
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    {
      walked = 0,
      swing = 0,
      stoop = 0,
      size = 1,
      pitch = 0,
      roll = 0,
    }: {
      walked?: number;
      swing?: number;
      stoop?: number;
      size?: number;
      pitch?: number;
      roll?: number;
    } = {}
  ) {
    if (this.used >= this.count) return;
    rotation.copy(aim(yaw, pitch, roll));
    const cycle = 3.68 * Math.sin(Math.max(swing, 0.05)) * 0.001 * size;
    this.gait.setXYZ(
      this.used,
      ((walked / cycle) * Math.PI * 2) % (Math.PI * 2),
      swing,
      stoop
    );
    this.mesh.setMatrixAt(
      this.used++,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.gait.needsUpdate = true;
  }
}

export const RIFLEMAN: Dress = {
  coat: 0x6a665c,
  legs: 0x56534a,
  boots: 0x4a4744,
  head: 0x565350,
  hat: "ushanka",
  pack: 0x5a574c,
  rifle: true,
};

export const WHITE_SMOCK: Dress = {
  coat: 0xb4b8bb,
  legs: 0xaab0b4,
  boots: 0x4d473f,
  head: 0xa9aeb0,
  hat: "helmet",
  hem: 0.7,
  wide: 1.06,
  pack: 0x5a574c,
  rifle: true,
};

export const PRISONER: Dress = {
  coat: 0x4c5150,
  legs: 0x3f4342,
  boots: 0x262322,
  head: 0x464a4a,
  hat: "cap",
  hem: 0.5,
  tucked: true,
};

export const PRISONER_WRAPPED: Dress = {
  coat: 0x474b49,
  legs: 0x3b3e3d,
  boots: 0x57504a,
  head: 0x67625a,
  hat: "shawl",
  hem: 0.46,
  wrap: 0x6c6a66,
  tucked: true,
};

export const MOTHER: Dress = {
  coat: 0x3d3d44,
  legs: 0x35312e,
  boots: 0x4d463e,
  head: 0x918d86,
  hat: "shawl",
  hem: 0.42,
  wide: 0.98,
  pull: true,
};

export const VISITOR: Dress = {
  coat: 0x31415a,
  legs: 0x23262c,
  boots: 0x1c1b1b,
  head: 0x7a3a3a,
  hat: "cap",
  hem: 0.72,
};
