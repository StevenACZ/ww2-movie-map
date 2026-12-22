import {
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Color,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";
import { box, model, type Part, profile, rod } from "../../arsenal/parts";
import { type Env, type Inject, lit, litDepth } from "./env";
import { maskTexture, type Relief } from "./relief";
import { noise } from "./shots";
import { fuse } from "./superfort";

export type Line = [number, number][];

export class Plan {
  readonly colour: CanvasRenderingContext2D;
  readonly mask: CanvasRenderingContext2D;
  private pixels: Uint8ClampedArray | null = null;

  constructor(
    readonly half: number,
    readonly size: number
  ) {
    const make = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const k = size / (2 * half);
      context.setTransform(k, 0, 0, k, size / 2, size / 2);
      context.lineCap = "round";
      context.lineJoin = "round";
      return context;
    };
    this.colour = make();
    this.mask = make();
  }

  area(points: Line, colour: string | null, mask: string | null) {
    for (const [context, style] of [
      [this.colour, colour],
      [this.mask, mask],
    ] as const) {
      if (!style) continue;
      context.beginPath();
      points.forEach(([x, z], i) =>
        i ? context.lineTo(x, z) : context.moveTo(x, z)
      );
      context.closePath();
      context.fillStyle = style;
      context.fill();
    }
  }

  line(
    points: Line,
    width: number,
    colour: string | null,
    mask: string | null
  ) {
    for (const [context, style] of [
      [this.colour, colour],
      [this.mask, mask],
    ] as const) {
      if (!style) continue;
      context.beginPath();
      context.moveTo(...points[0]!);
      for (let i = 1; i < points.length - 1; i++) {
        const [x, z] = points[i]!;
        const [nx, nz] = points[i + 1]!;
        const last = i === points.length - 2;
        context.quadraticCurveTo(
          x,
          z,
          last ? nx : (x + nx) / 2,
          last ? nz : (z + nz) / 2
        );
      }
      if (points.length === 2) context.lineTo(...points[1]!);
      context.strokeStyle = style;
      context.lineWidth = width;
      context.stroke();
    }
  }

  at(x: number, z: number): [water: number, free: number, green: number] {
    this.pixels ??= this.mask.getImageData(0, 0, this.size, this.size).data;
    const i = Math.floor((x / (2 * this.half) + 0.5) * this.size);
    const j = Math.floor((z / (2 * this.half) + 0.5) * this.size);
    if (i < 0 || j < 0 || i >= this.size || j >= this.size) return [0, 0, 0];
    const k = (j * this.size + i) * 4;
    return [this.pixels[k]!, this.pixels[k + 1]!, this.pixels[k + 2]!];
  }

  textures() {
    const { data } = this.mask.getImageData(0, 0, this.size, this.size);
    const mask = maskTexture(new Uint8Array(data.buffer.slice(0)), this.size);
    const colour = new CanvasTexture(this.colour.canvas);
    colour.colorSpace = SRGBColorSpace;
    colour.flipY = false;
    colour.anisotropy = 8;
    return { mask, colour };
  }
}

export function rough(points: Line, amount: number, seed: number): Line {
  const out: Line = [];
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length]!;
    const steps = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.16));
    for (let k = 0; k < steps; k++) {
      const u = k / steps;
      const w = noise(seed + i * 31 + k * 7) - 0.5;
      const v = noise(seed + i * 17 + k * 3) - 0.5;
      out.push([
        ax + (bx - ax) * u + w * amount,
        az + (bz - az) * u + v * amount,
      ]);
    }
  });
  return out;
}

export function shore(
  plan: Plan,
  relief: Relief,
  wet: (x: number, z: number, h: number) => boolean
) {
  const { mask, half } = plan;
  mask.fillStyle = "#000";
  mask.fillRect(-half, -half, half * 2, half * 2);
  const cells = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = cells;
  const pen = canvas.getContext("2d")!;
  const image = pen.createImageData(cells, cells);
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const x = ((i + 0.5) / cells - 0.5) * 2 * half;
      const z = ((j + 0.5) / cells - 0.5) * 2 * half;
      const k = (j * cells + i) * 4;
      image.data[k] = wet(x, z, relief.height(x, z)) ? 255 : 0;
      image.data[k + 3] = 255;
    }
  pen.putImageData(image, 0, 0);
  mask.drawImage(canvas, -half, -half, half * 2, half * 2);
}

export interface Lot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  loss: number;
  sx: number;
  sy: number;
  sz: number;
  tint: Color;
}

const FALL: Inject = {
  key: "fall",
  vertexHead: /* glsl */ `
attribute float aLoss;
varying float vLoss;`,
  vertex: /* glsl */ `
#ifdef USE_INSTANCING
{
  vec3 origin = instanceMatrix[3].xyz;
  float r = length(origin.xz);
  float hit = aLoss * smoothstep(r, r + 0.2, uShock);
  vLoss = hit;
  vec2 away = origin.xz / max(r, 0.05);
  vec2 local = vec2(dot(away, normalize(instanceMatrix[0].xz)), dot(away, normalize(instanceMatrix[2].xz)));
  float speck = fract(sin(dot(position.xz, vec2(911.7, 357.3)) + origin.x * 71.0) * 4375.5);
  transformed.xz += local * position.y * 3.2 * hit * (1.0 - 0.72 * hit) + (speck - 0.5) * 0.012 * hit;
  transformed.y *= 1.0 - hit * (0.8 + 0.16 * speck);
}
#else
vLoss = 0.0;
#endif`,
  fragmentHead: "varying float vLoss;",
  color: /* glsl */ `
{
  vec4 grit = textureLod(tNoise, vCine * vec3(31.0, 60.0, 31.0), 0.0);
  diffuseColor.rgb *= 0.82 + 0.36 * grit.b;
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.07, 0.062, 0.054), vec3(0.34, 0.31, 0.27), clamp(grit.r * 1.5 - 0.45, 0.0, 1.0)), smoothstep(0.05, 0.8, vLoss) * 0.92);
}`,
};

const WINDOWS: Inject = {
  ...FALL,
  key: "windows",
  color: `${FALL.color}
{
  vec3 face = normalize(cross(dFdx(vCine), dFdy(vCine)));
  float along = abs(face.x) > abs(face.z) ? vCine.z : vCine.x;
  vec2 bay = fract(vec2(along / 0.0042, vCine.y / 0.0038));
  float hole = step(0.24, bay.x) * step(bay.x, 0.78) * step(0.28, bay.y) * step(bay.y, 0.82) * step(abs(face.y), 0.4);
  float fade = smoothstep(0.004, 0.0012, length(fwidth(vCine)));
  diffuseColor.rgb *= 1.0 - hole * 0.78 * fade;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.37, 0.33), smoothstep(0.02, 0.2, uShock - length(vCine.xz)));
}`,
};

export function scatter(
  env: Env,
  geometry: BufferGeometry,
  lots: Lot[],
  options: { windows?: boolean; shadow?: boolean } = {}
) {
  const inject = options.windows ? WINDOWS : FALL;
  const material = lit(
    env,
    new MeshLambertMaterial({ vertexColors: true }),
    inject
  );
  const mesh = new InstancedMesh(geometry, material, lots.length);
  const loss = new Float32Array(lots.length);
  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const euler = new Euler();
  const scale = new Vector3();
  lots.forEach((lot, i) => {
    position.set(lot.x, lot.y, lot.z);
    rotation.setFromEuler(euler.set(0, lot.yaw, 0));
    scale.set(lot.sx, lot.sy, lot.sz);
    mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
    mesh.setColorAt(i, lot.tint);
    loss[i] = lot.loss;
  });
  geometry.setAttribute("aLoss", new InstancedBufferAttribute(loss, 1));
  mesh.frustumCulled = false;
  if (options.shadow !== false) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = litDepth(env, {
      key: "fall",
      vertexHead: FALL.vertexHead,
      vertex: FALL.vertex,
    });
  }
  return mesh;
}

function home(
  w: number,
  h: number,
  l: number,
  wall: number,
  roof: number,
  x: number,
  z: number,
  ry: number
): Part[] {
  const eave = 1.16;
  return [
    box(w, h, l, wall, { x, y: h / 2, z, ry }),
    profile(
      [
        [(-l / 2) * eave, h * 0.96],
        [0, h + l * 0.27],
        [(l / 2) * eave, h * 0.96],
      ],
      w * eave,
      roof,
      { x, z, ry }
    ),
  ];
}

export function homes(variant: number): BufferGeometry {
  const parts: Part[] = [];
  const walls = [0x9c8f79, 0x847763, 0xb0a48c, 0x766a59];
  const roofs = [0x4c5156, 0x5a5f63, 0x43474c, 0x5f5a54, 0x6a6f72];
  const spots = [
    [-0.0125, -0.0125, 0.012, 0.0095, 0],
    [0.003, -0.0135, 0.0105, 0.0085, 0],
    [0.0155, -0.0065, 0.0085, 0.0145, 0],
    [-0.0135, 0.004, 0.009, 0.0125, 0],
    [0.0005, 0.0025, 0.0125, 0.009, 1],
    [-0.0095, 0.0155, 0.0135, 0.0085, 0],
    [0.0085, 0.0145, 0.0145, 0.0095, 0],
  ];
  spots.forEach(([x, z, w, l, turn], i) => {
    const seed = variant * 17 + i;
    if (noise(seed + 3) > 0.9) return;
    parts.push(
      ...home(
        w! * (0.86 + noise(seed) * 0.26),
        0.0042 + noise(seed + 9) * 0.0032,
        l! * (0.86 + noise(seed + 5) * 0.24),
        walls[Math.floor(noise(seed + 1) * walls.length)]!,
        roofs[Math.floor(noise(seed + 2) * roofs.length)]!,
        x! * (variant % 2 ? -1 : 1),
        z!,
        turn ? Math.PI / 2 : 0
      )
    );
  });
  for (let i = 0; i < 3; i++) {
    const a = noise(variant * 5 + i) * 6.28;
    parts.push(
      box(0.0045, 0.006, 0.0045, 0x3a4a2a, {
        x: Math.cos(a) * 0.019,
        y: 0.003,
        z: Math.sin(a) * 0.019,
        ry: a,
      })
    );
  }
  return model(parts);
}

export function block(): BufferGeometry {
  return model([
    box(1, 1, 1, 0xb5aa96, { y: 0.5 }),
    box(1.03, 0.05, 1.03, 0x9d9484, { y: 1.0 }),
    box(0.28, 0.16, 0.3, 0xa79d8b, { x: 0.2, y: 1.08, z: -0.18 }),
  ]);
}

export function factory(): BufferGeometry {
  const parts: Part[] = [box(1, 0.62, 1, 0x8c8172, { y: 0.31 })];
  for (const z of [-0.375, -0.125, 0.125, 0.375])
    parts.push(
      profile(
        [
          [-0.125, 0.62],
          [-0.11, 1],
          [0.125, 0.62],
        ],
        1.02,
        0x5b5a56,
        { z }
      )
    );
  return model(parts);
}

export function chimney(): BufferGeometry {
  return model([rod(0.5, 1, 0x7b5d4b, { y: 0.5 }, 9, 0.34)]);
}

export function castle(): BufferGeometry {
  const parts: Part[] = [];
  let y = 0.012;
  parts.push(box(0.05, 0.012, 0.045, 0x6f6a60, { y: 0.006 }));
  for (let i = 0; i < 5; i++) {
    const w = 0.026 - i * 0.0036;
    parts.push(
      box(w, 0.0052, w * 0.86, 0x7d6c57, { y: y + 0.0026 }),
      rod(
        w * 0.88,
        0.0024,
        0x3f4448,
        { y: y + 0.0062, ry: Math.PI / 4 },
        4,
        w * 0.52
      )
    );
    y += 0.0068;
  }
  parts.push(
    profile(
      [
        [-0.0075, y],
        [0, y + 0.005],
        [0.0075, y],
      ],
      0.015,
      0x3f4448
    )
  );
  return model(parts);
}

export function tree(detail = 0): BufferGeometry {
  const parts: [BufferGeometry, number][] = [];
  const crowns = [
    [0, 0.6, 0, 0.34],
    [0.23, 0.52, 0.09, 0.24],
    [-0.21, 0.56, -0.11, 0.25],
    [0.03, 0.81, -0.05, 0.22],
    [-0.05, 0.5, 0.23, 0.24],
    [0.1, 0.55, -0.24, 0.22],
  ];
  const low = new Color(0x1d2814);
  const high = new Color(0x55683a);
  const mixed = new Color();
  for (const [x, y, z, r] of crowns) {
    const blob = new IcosahedronGeometry(r!, detail);
    const at = blob.getAttribute("position");
    const colors = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const px = at.getX(i);
      const py = at.getY(i);
      const pz = at.getZ(i);
      const k =
        1 +
        0.3 *
          (noise(
            Math.round(px * 90) +
              Math.round(py * 70) * 3 +
              Math.round(pz * 80) * 7
          ) -
            0.5);
      at.setXYZ(i, x! + px * k, y! + py * k * 0.9, z! + pz * k);
      mixed
        .copy(low)
        .lerp(high, Math.max(0, Math.min(1, (at.getY(i) - 0.3) / 0.62)))
        .toArray(colors, i * 3);
    }
    blob.setAttribute("color", new BufferAttribute(colors, 3));
    parts.push([blob, 0xffffff]);
  }
  return fuse(parts, [rod(0.045, 0.44, 0x3a3026, { y: 0.22 }, 5, 0.03)]);
}
