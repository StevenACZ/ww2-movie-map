import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import { aim } from "./aircraft";
import { lit } from "./env";
import type { P3 } from "./mason";
import { noise } from "./shots";
import type { CineStage } from "./stage";

type Line = readonly (readonly [x: number, z: number])[];

const HALF = 2.9;
const SPREE: Line = [
  [3.2, 0.32],
  [2.5, 0.12],
  [1.9, 0.02],
  [1.4, -0.2],
  [0.92, -0.27],
  [0.48, -0.2],
  [0.23, -0.1],
  [0.17, -0.3],
  [0, -0.54],
  [-0.34, -0.63],
  [-0.66, -0.48],
  [-0.95, -0.24],
  [-1.4, -0.12],
  [-2, -0.26],
  [-3.2, -0.5],
];
const CANAL: Line = [
  [-3.2, 0.9],
  [-2, 1.05],
  [-1.2, 1.3],
  [-0.4, 1.42],
  [0.5, 1.62],
  [1.6, 1.7],
  [3.2, 1.5],
];

function away(line: Line, x: number, z: number) {
  let best = 9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i]!;
    const [bx, bz] = line[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const u = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
    );
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u));
  }
  return best;
}

const inPark = (x: number, z: number) =>
  x < -0.02 && x > -2.3 && z > 0.12 && z < 1.12 + 0.12 * Math.sin(x * 3);
const inSquare = (x: number, z: number) =>
  (x > -0.46 && x < 0.2 && z > -0.2 && z < 0.2) ||
  (x > -0.05 && x < 0.24 && z > 0.1 && z < 0.42);

function courtyard(seed: number, loss: number, fine: number) {
  const position: number[] = [];
  const colour: number[] = [];
  const body: number[] = [];
  const tone = new Color();
  const rnd = (k: number) => noise(seed * 13.1 + k * 2.17);
  const w = 104;
  const d = 82;
  const deep = 13;
  const high = 20 + 3 * rnd(1);
  const face = (p: readonly P3[], hex: number, kind: number) => {
    tone.set(hex);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      position.push(...p[i]!);
      colour.push(tone.r, tone.g, tone.b);
      body.push(kind);
    }
  };
  const wound = [0, 1, 2].map((i) => ({
    x: (rnd(10 + i) - 0.5) * w,
    z: (rnd(20 + i) - 0.5) * d,
    r: 16 + 26 * rnd(30 + i),
    by: loss * (0.5 + 0.6 * rnd(40 + i)),
  }));
  const crest = (x: number, z: number) => {
    let h = high * (0.94 + 0.1 * noise(Math.floor(x / 13) + seed));
    for (const hole of wound) {
      const u = Math.max(0, 1 - Math.hypot(x - hole.x, z - hole.z) / hole.r);
      h *= 1 - Math.min(0.92, hole.by * u * (2 - u));
    }
    const jag = noise(Math.floor(x * 0.31) * 3.7 + Math.floor(z * 0.31) + seed);
    return Math.max(1.4, h - loss * 4.5 * jag * jag);
  };
  const wall = (
    [ax, az]: readonly [number, number],
    [bx, bz]: readonly [number, number],
    thick: number,
    hex: number,
    low = 1
  ) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(long / fine));
    const nx = (-(bz - az) / long) * thick * 0.5;
    const nz = ((bx - ax) / long) * thick * 0.5;
    for (let i = 0; i < n; i++) {
      const at = (k: number): [number, number] => [
        ax + ((bx - ax) * k) / n,
        az + ((bz - az) * k) / n,
      ];
      const [x0, z0] = at(i);
      const [x1, z1] = at(i + 1);
      const h0 = crest(x0, z0) * low;
      const h1 = crest(x1, z1) * low;
      face(
        [
          [x0 + nx, 0, z0 + nz],
          [x0 + nx, h0, z0 + nz],
          [x1 + nx, h1, z1 + nz],
          [x1 + nx, 0, z1 + nz],
        ],
        hex,
        1
      );
      face(
        [
          [x1 - nx, 0, z1 - nz],
          [x1 - nx, h1, z1 - nz],
          [x0 - nx, h0, z0 - nz],
          [x0 - nx, 0, z0 - nz],
        ],
        hex,
        1
      );
      face(
        [
          [x0 + nx, h0, z0 + nz],
          [x0 - nx, h0, z0 - nz],
          [x1 - nx, h1, z1 - nz],
          [x1 + nx, h1, z1 + nz],
        ],
        0x6b6052,
        0
      );
    }
  };
  const x = w / 2;
  const z = d / 2;
  const hues = [0xb8ab94, 0xa99a84, 0xc4b9a2, 0x9c8874];
  const hue = (k: number) => hues[Math.floor(rnd(50 + k) * 4)]!;
  wall([-x, z], [x, z], 1.1, hue(1));
  wall([x, z], [x, -z], 1.1, hue(2));
  wall([x, -z], [-x, -z], 1.1, hue(3));
  wall([-x, -z], [-x, z], 1.1, hue(4));
  const ix = x - deep;
  const iz = z - deep;
  wall([-ix, iz], [ix, iz], 0.9, 0x9a7a63, 0.96);
  wall([ix, iz], [ix, -iz], 0.9, 0x9a7a63, 0.96);
  wall([ix, -iz], [-ix, -iz], 0.9, 0x9a7a63, 0.96);
  wall([-ix, -iz], [-ix, iz], 0.9, 0x9a7a63, 0.96);
  const lots = 6;
  for (let i = 1; i < lots; i++) {
    const at = -x + (w * i) / lots;
    wall([at, z], [at, iz], 0.8, 0x9f8a74, 0.9);
    wall([at, -iz], [at, -z], 0.8, 0x9f8a74, 0.9);
  }
  for (let i = 1; i < 4; i++) {
    const at = -iz + (2 * iz * i) / 4;
    wall([x, at], [ix, at], 0.8, 0x9f8a74, 0.9);
    wall([-ix, at], [-x, at], 0.8, 0x9f8a74, 0.9);
  }
  for (const s of [-1, 1]) {
    const at = s * ix * 0.42;
    wall([at - 6, iz], [at - 6, -iz * 0.7], 0.8, 0x9b826c, 0.88);
    wall([at + 6, iz], [at + 6, -iz * 0.7], 0.8, 0x9b826c, 0.88);
    wall([at - 6, -iz * 0.7], [at + 6, -iz * 0.7], 0.8, 0x9b826c, 0.88);
  }
  for (let i = 0; i < lots; i++)
    for (const s of [-1, 1]) {
      if (rnd(70 + i * 2 + s) < 0.35 + loss * 0.75) continue;
      const x0 = -x + (w * i) / lots;
      const x1 = x0 + w / lots;
      const mid = s * (z - deep / 2);
      const top = high + 4.2;
      const out = s * z;
      const inn = s * iz;
      const slope = (a: number): P3[] => {
        const q: P3[] = [
          [x0, high - 0.4, a],
          [x0, top, mid],
          [x1, top, mid],
          [x1, high - 0.4, a],
        ];
        return a > mid ? q.reverse() : q;
      };
      const hex = rnd(90 + i) > 0.5 ? 0x5d3a2c : 0x3f3a36;
      face(slope(out), hex, 0);
      face(slope(inn), hex, 0);
    }
  const n = fine < 8 ? 9 : 4;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const at = (a: number, b: number): P3 => {
        const px = (a / n - 0.5) * (w - 1);
        const pz = (b / n - 0.5) * (d - 1);
        const edge = Math.abs(px) > ix - 1 || Math.abs(pz) > iz - 1;
        return [
          px,
          (edge ? 2.4 : 0.5) + 2.6 * loss * noise(a * 3.1 + b * 7.3 + seed),
          pz,
        ];
      };
      face(
        [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)],
        [0x5f5447, 0x6d5c4b, 0x4e463d][Math.floor(rnd(120 + i * 5 + j) * 3)]!,
        0
      );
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
  geometry.setAttribute(
    "aWall",
    new BufferAttribute(new Float32Array(body), 1)
  );
  geometry.computeVertexNormals();
  return geometry;
}

function bareTree(seed: number) {
  const position: number[] = [];
  const limb = (a: P3, b: P3, r: number) => {
    for (const [ux, uz] of [
      [1, 0],
      [0, 1],
    ] as const)
      position.push(
        a[0] - ux * r,
        a[1],
        a[2] - uz * r,
        a[0] + ux * r,
        a[1],
        a[2] + uz * r,
        ...b
      );
  };
  const tall = 6 + 5 * noise(seed);
  limb([0, 0, 0], [0.3, tall, 0.2], 0.42);
  for (let i = 0; i < 6; i++) {
    const a = noise(seed + i * 3.3) * 6.28;
    const y = tall * (0.35 + 0.1 * i);
    const l = 2.6 - i * 0.28;
    limb([0, y, 0], [Math.cos(a) * l, y + l * 0.8, Math.sin(a) * l], 0.17);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.computeVertexNormals();
  return geometry;
}

const matrix = new Matrix4();
const place = new Vector3();
const turn = new Quaternion();
const size = new Vector3();

export class Roofless {
  readonly meshes: Mesh[] = [];

  constructor(stage: CineStage, eye: readonly [x: number, z: number]) {
    this.floor(stage);
    const near: [number, number, number, number][][] = [[], [], []];
    const far: [number, number, number, number][][] = [[], [], []];
    const lean = 0.09;
    for (let i = -26; i <= 26; i++)
      for (let j = -32; j <= 32; j++) {
        const gx = i * 0.124 + (Math.abs(j) % 2 ? 0.02 : 0);
        const gz = j * 0.102;
        const district =
          Math.floor((gx + 9) / 1.3) + Math.floor((gz + 9) / 1.1);
        const yaw = lean * (((district * 7) % 5) - 2);
        const x = gx + 0.012 * (noise(i * 3 + j) - 0.5);
        const z = gz + 0.01 * (noise(i + j * 5) - 0.5);
        if (Math.hypot(x, z) > 3.15) continue;
        if (away(SPREE, x, z) < 0.098 || away(CANAL, x, z) < 0.08) continue;
        if (inPark(x, z) || inPark(x - 0.05, z) || inPark(x, z + 0.05))
          continue;
        if (inSquare(x, z)) continue;
        if (Math.abs(z - 0.3) < 0.058 && x > 0) continue;
        const close = Math.hypot(x - eye[0], z - eye[1]) < 1.15;
        const kind = Math.floor(noise(i * 7.3 + j * 3.1) * 3);
        (close ? near : far)[kind]!.push([
          x,
          z,
          yaw + (noise(i + j * 9) > 0.5 ? Math.PI : 0),
          0.92 + 0.2 * noise(i * 2.3 + j * 4.7),
        ]);
      }
    const losses = [0.35, 0.65, 0.95];
    const material = () =>
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true, side: 2 }), {
        key: "roofless",
        vertexHead:
          "attribute float aWall;\nvarying vec3 vBody;\nvarying float vWall;\nvarying float vLot;",
        vertex:
          "vBody = position;\nvWall = aWall;\nvLot = fract(instanceMatrix[3].x * 91.7 + instanceMatrix[3].z * 57.3);",
        fragmentHead:
          "varying vec3 vBody;\nvarying float vWall;\nvarying float vLot;",
        color: /* glsl */ `
{
  float wide = length(fwidth(vBody));
  float along = abs(normalize(cross(dFdx(vBody), dFdy(vBody))).x) > 0.5 ? vBody.z : vBody.x;
  vec2 cell = vec2(along / 3.1, (vBody.y - 1.2) / 3.7);
  vec2 q = abs(fract(cell) - 0.5);
  float e = clamp(wide * 0.3, 0.02, 0.5);
  float hole = smoothstep(0.21 + e, 0.21 - e, q.x) * smoothstep(0.3 + e, 0.3 - e, q.y) * step(0.0, vBody.y - 1.2) * vWall;
  vec4 grime = textureLod(tNoise, vec3(vBody.xz * 0.013, vBody.y * 0.02 + vLot), 0.0);
  vec4 grit = textureLod(tNoise, vec3(vBody.xz * 0.11, vBody.y * 0.1 + vLot), 0.0);
  diffuseColor.rgb *= (0.78 + 0.42 * grime.b + 0.3 * (grit.r - 0.5)) * (0.85 + 0.3 * vLot);
  diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.55, 0.8, grime.r * 0.8 + vLot * 0.2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.016, 0.015), hole * 0.88);
}`,
      });
    for (const [close, groups] of [
      [true, near],
      [false, far],
    ] as const)
      groups.forEach((spots, kind) => {
        const mesh = new InstancedMesh(
          courtyard(
            kind * 5 + (close ? 1 : 2),
            losses[kind]!,
            close ? 4.4 : 13
          ),
          material(),
          Math.max(1, spots.length)
        );
        spots.forEach(([x, z, yaw, s], i) =>
          mesh.setMatrixAt(
            i,
            matrix.compose(
              place.set(x, 0, z),
              turn.copy(aim(yaw, 0, 0)),
              size.set(0.001, 0.001 * s, 0.001)
            )
          )
        );
        mesh.count = spots.length;
        mesh.castShadow = close;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.add(stage, mesh);
      });
    const trees: [number, number][] = [];
    for (let i = 0; i < 1700; i++) {
      const x = -2.3 * noise(i * 1.91);
      const z = 0.1 + 1.15 * noise(i * 3.37);
      if (!inPark(x, z) || Math.abs(z - 0.3) < 0.03) continue;
      if (noise(Math.floor(x * 9) + Math.floor(z * 9) * 7.7) < 0.3) continue;
      trees.push([x, z]);
    }
    const wood = new InstancedMesh(
      bareTree(3),
      lit(stage.env, new MeshLambertMaterial({ color: 0x3a3128, side: 2 }), {
        key: "stump",
      }),
      trees.length
    );
    trees.forEach(([x, z], i) =>
      wood.setMatrixAt(
        i,
        matrix.compose(
          place.set(x, 0, z),
          turn.copy(aim(i * 2.4, 0, 0)),
          size.setScalar(0.001 * (0.6 + 0.9 * noise(i * 5.1)))
        )
      )
    );
    wood.frustumCulled = false;
    wood.receiveShadow = true;
    this.add(stage, wood);
  }

  private add(stage: CineStage, mesh: Mesh) {
    this.meshes.push(mesh);
    stage.scene.add(mesh);
  }

  private floor(stage: CineStage) {
    const n = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = n;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, n, n);
    const k = n / (2 * HALF);
    pen.setTransform(k, 0, 0, k, n / 2, n / 2);
    pen.globalCompositeOperation = "lighter";
    pen.lineCap = pen.lineJoin = "round";
    pen.fillStyle = "#0f0";
    pen.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = -0.02 - (2.28 * i) / 40;
      pen.lineTo(x, 1.12 + 0.12 * Math.sin(x * 3));
    }
    pen.lineTo(-2.3, 0.12);
    pen.lineTo(-0.02, 0.12);
    pen.fill();
    const run = (line: Line, wide: number, hex: string) => {
      pen.strokeStyle = hex;
      pen.lineWidth = wide;
      pen.beginPath();
      line.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)));
      pen.stroke();
    };
    run(SPREE, 0.052, "#f00");
    run(CANAL, 0.022, "#f00");
    pen.globalCompositeOperation = "source-over";
    run(
      [
        [-2.9, 0.3],
        [2.9, 0.3],
      ],
      0.032,
      "#00f"
    );
    const texture = new CanvasTexture(canvas);
    texture.flipY = false;
    texture.anisotropy = 8;
    stage.keep(texture);
    const mesh = new Mesh(
      new PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
        key: "cityfloor",
        uniforms: { tPlan: { value: texture } },
        fragmentHead: `uniform sampler2D tPlan;\nvec3 gPlan;`,
        color: /* glsl */ `
{
  vec2 p = vCine.xz;
  vec2 uv = p / ${(2 * HALF).toFixed(2)} + 0.5;
  vec2 inside = step(abs(uv - 0.5), vec2(0.499));
  gPlan = texture2D(tPlan, uv).rgb * inside.x * inside.y;
  vec4 a = textureLod(tNoise, vec3(p * 1.1, 0.2), 0.0);
  vec4 b = textureLod(tNoise, vec3(p * 9.0, 0.5), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 61.0, 0.8), 0.0);
  vec3 street = mix(vec3(0.11, 0.1, 0.09), vec3(0.25, 0.22, 0.185), b.b * 0.6 + c.r * 0.45 - 0.1);
  vec2 lot = fract(p / vec2(0.124, 0.102)) - 0.5;
  float roof = smoothstep(3.0, 3.3, length(p));
  street = mix(street, vec3(0.2, 0.18, 0.16) * (0.6 + 0.8 * step(0.36, max(abs(lot.x), abs(lot.y)))), roof * 0.7);
  vec3 park = mix(vec3(0.07, 0.075, 0.04), vec3(0.16, 0.13, 0.085), a.r * 0.5 + b.b * 0.5);
  float pit = smoothstep(0.7, 0.8, c.r);
  park *= 1.0 - 0.5 * pit;
  diffuseColor.rgb = mix(street, park, smoothstep(0.3, 0.7, gPlan.g));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.03, 0.03), smoothstep(0.35, 0.65, gPlan.r));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.22, 0.19), gPlan.b * (0.7 + 0.3 * b.b));
}`,
        light: /* glsl */ `
{
  float water = smoothstep(0.35, 0.65, gPlan.r);
  if (water > 0.0) {
    vec4 r = textureLod(tNoise, vec3(vCine.xz * 90.0, uTime * 0.05), 0.0);
    vec3 up = normalize(vec3((r.b - 0.5) * 0.12, 1.0, (r.a - 0.5) * 0.12));
    vec3 look = normalize(vCine - cameraPosition);
    vec3 bounce = reflect(look, up);
    float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-look, up), 0.0), 5.0);
    outgoingLight += water * cineSky(vec3(bounce.x, abs(bounce.y), bounce.z)) * fres;
  }
}`,
      })
    );
    mesh.receiveShadow = true;
    mesh.position.y = -0.0004;
    this.add(stage, mesh);
  }

  show(on: boolean) {
    for (const mesh of this.meshes) mesh.visible = on;
  }
}
