import {
  AddEquation,
  BufferAttribute,
  CanvasTexture,
  CustomBlending,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
} from "three";
import { lit } from "./env";
import { Herd } from "./landing";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import {
  BELT,
  GAUGE,
  gun85,
  hull85,
  idler85,
  RING,
  SHOES,
  shoe85,
  shoeAt,
  TRUNNION,
  turret85,
  WHEELS,
  wheel85,
} from "./tank85";

const M = 0.001;

export interface Ride {
  x: number;
  y?: number;
  z: number;
  yaw: number;
  run?: number;
  turret?: number;
  gun?: number;
  kick?: number;
  rock?: number;
}

export class Tanks {
  private readonly herds: Herd[];
  private readonly shoe = { y: 0, z: 0, tilt: 0 };

  constructor(stage: CineStage, count: number) {
    this.herds = [
      new Herd(stage, hull85(), count),
      new Herd(stage, turret85(), count),
      new Herd(stage, gun85(), count),
      new Herd(stage, wheel85(), count * 10),
      new Herd(stage, idler85(), count * 4),
      new Herd(stage, shoe85(), count * SHOES * 2),
    ];
  }

  begin() {
    for (const herd of this.herds) herd.begin();
  }

  put({
    x,
    y = 0,
    z,
    yaw,
    run = 0,
    turret = 0,
    gun = 0,
    kick = 0,
    rock = 0,
  }: Ride) {
    const [hulls, turrets, guns, wheels, idlers, shoes] = this.herds as [
      Herd,
      Herd,
      Herd,
      Herd,
      Herd,
      Herd,
    ];
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const at = (lx: number, ly: number, lz: number) =>
      [
        (x + cos * lx + sin * lz) * M,
        (y + ly) * M,
        (z - sin * lx + cos * lz) * M,
      ] as const;
    hulls.put(x * M, y * M, z * M, yaw, rock);
    const lift = Math.sin(rock);
    turrets.put(
      ...at(0, RING[1] + lift * RING[2], RING[2] - lift * RING[1]),
      yaw + turret,
      rock
    );
    const reach = TRUNNION[2] - kick;
    guns.put(
      ...at(
        Math.sin(turret) * reach,
        RING[1] + TRUNNION[1] + lift * (RING[2] + reach) + gun * -kick,
        RING[2] + Math.cos(turret) * reach - lift * RING[1]
      ),
      yaw + turret,
      gun + rock
    );
    for (const s of [-1, 1]) {
      for (const w of WHEELS)
        wheels.put(...at(s * GAUGE, 0.47, w), yaw, -run / 0.415);
      idlers.put(...at(s * GAUGE, 0.72, 2.62), yaw, -run / 0.32);
      idlers.put(...at(s * GAUGE, 0.7, -2.86), yaw, -run / 0.37, 0, 1.15);
      for (let i = 0; i < SHOES; i++) {
        shoeAt((i / SHOES) * BELT - run, this.shoe);
        shoes.put(
          ...at(s * GAUGE, this.shoe.y, this.shoe.z),
          yaw,
          this.shoe.tilt
        );
      }
    }
  }

  end() {
    for (const herd of this.herds) herd.end();
  }
}

const glareVertex = /* glsl */ `
in vec2 corner;
in vec4 aSpot;
in vec4 aTone;
uniform sampler2D tDepth;
uniform vec2 uClip;
out vec2 vAt;
out vec3 vTone;
out float vSeen;
out float vOwn;
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  vec4 view = viewMatrix * vec4(aSpot.xyz, 1.0);
  vec4 mid = projectionMatrix * view;
  vOwn = -view.z;
  vec2 uv = mid.xy / mid.w * 0.5 + 0.5;
  float seen = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 o = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.004;
    seen += step(vOwn * 0.985, linear(textureLod(tDepth, uv + o, 0.0).r)) / 9.0;
  }
  vSeen = seen;
  vTone = aTone.rgb * aTone.a;
  vAt = corner;
  view.xy += corner * aSpot.w;
  gl_Position = view.z < -uClip.x ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const glareFragment = /* glsl */ `
in vec2 vAt;
in vec3 vTone;
in float vSeen;
in float vOwn;
out vec4 outColor;
uniform sampler2D tDepth;
uniform vec2 uView;
uniform vec2 uClip;
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  float r = length(vAt);
  if (r > 1.0) discard;
  float open = step(vOwn * 0.985, linear(texture(tDepth, gl_FragCoord.xy / uView).r));
  float fade = smoothstep(1.0, 0.55, r);
  float core = exp(-r * r * 1400.0) * 26.0 + exp(-r * r * 160.0) * 2.4;
  float halo = 0.055 / (0.03 + r) * 0.32;
  float streak = exp(-abs(vAt.y) * 90.0) * exp(-abs(vAt.x) * 3.2) * 0.9;
  float light = (core + halo + streak) * open + (halo * 0.35 + streak * 0.5) * vSeen;
  outColor = vec4(vTone * light * fade, 0.0);
}
`;

export class Glare {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly spot: Float32Array;
  private readonly tone: Float32Array;
  private used = 0;

  constructor(
    stage: CineStage,
    readonly capacity = 24
  ) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      "corner",
      new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)
    );
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(12), 3)
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.spot = new Float32Array(capacity * 4);
    this.tone = new Float32Array(capacity * 4);
    geometry.setAttribute(
      "aSpot",
      new InstancedBufferAttribute(this.spot, 4).setUsage(35048)
    );
    geometry.setAttribute(
      "aTone",
      new InstancedBufferAttribute(this.tone, 4).setUsage(35048)
    );
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: glareVertex,
        fragmentShader: glareFragment,
        uniforms: { ...stage.lens },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    stage.after.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    size: number,
    [r, g, b]: readonly [number, number, number],
    power: number
  ) {
    if (this.used >= this.capacity || power <= 0) return;
    const o = this.used++ * 4;
    this.spot.set([x * M, y * M, z * M, size * M], o);
    this.tone.set([r, g, b, power], o);
  }

  end() {
    this.mesh.geometry.instanceCount = this.used;
    this.mesh.visible = this.used > 0;
    for (const name of ["aSpot", "aTone"])
      this.mesh.geometry.getAttribute(name).needsUpdate = this.used > 0;
  }
}

export function pool(stage: CineStage, wide: number, deep: number) {
  const mesh = new Mesh(
    new PlaneGeometry(wide * M, deep * M).rotateX(-Math.PI / 2),
    lit(stage.env, new MeshLambertMaterial({ color: 0x14150f }), {
      key: "ditch",
      light: /* glsl */ `
{
  vec4 r = textureLod(tNoise, vec3(vCine.xz * 160.0, uTime * 0.07), 0.0);
  vec4 s = textureLod(tNoise, vec3(vCine.xz * 620.0, uTime * 0.16), 0.0);
  vec3 up = normalize(vec3((r.b - 0.5) * 0.2 + (s.b - 0.5) * 0.12, 1.0, (r.a - 0.5) * 0.2 + (s.a - 0.5) * 0.12));
  vec3 look = normalize(vCine - cameraPosition);
  vec3 bounce = reflect(look, up);
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-look, up), 0.0), 4.0);
  outgoingLight = outgoingLight * 0.6 + cineSky(vec3(bounce.x, abs(bounce.y) + 0.12, bounce.z)) * fres * 0.42;
}`,
    })
  );
  mesh.receiveShadow = true;
  stage.scene.add(mesh);
  return mesh;
}

type Path = readonly (readonly [number, number])[];
const LETTERS: Record<string, readonly Path[]> = {
  А: [
    [
      [0, 0],
      [0.48, 1],
      [1, 0],
    ],
    [
      [0.2, 0.36],
      [0.82, 0.38],
    ],
  ],
  Б: [
    [
      [0.92, 1],
      [0, 0.98],
      [0, 0],
      [0.6, 0],
      [0.93, 0.13],
      [0.95, 0.38],
      [0.65, 0.54],
      [0.02, 0.55],
    ],
  ],
  В: [
    [
      [0, 0],
      [0, 1],
      [0.6, 0.98],
      [0.82, 0.78],
      [0.6, 0.56],
      [0.05, 0.53],
    ],
    [
      [0.5, 0.54],
      [0.92, 0.36],
      [0.7, 0.04],
      [0, 0],
    ],
  ],
  Г: [
    [
      [0, 0],
      [0.02, 1],
      [0.9, 0.98],
    ],
  ],
  Д: [
    [
      [0, -0.16],
      [0, 0.04],
      [1, 0.04],
      [1, -0.16],
    ],
    [
      [0.15, 0.04],
      [0.36, 1],
      [0.82, 1],
      [0.84, 0.04],
    ],
  ],
  Е: [
    [
      [0.92, 1],
      [0, 0.98],
      [0, 0],
      [0.95, 0.02],
    ],
    [
      [0.02, 0.52],
      [0.76, 0.53],
    ],
  ],
  З: [
    [
      [0.05, 0.85],
      [0.45, 1],
      [0.85, 0.8],
      [0.4, 0.54],
      [0.92, 0.28],
      [0.5, 0],
      [0, 0.14],
    ],
  ],
  И: [
    [
      [0, 1],
      [0.02, 0],
      [0.96, 0.98],
      [0.98, 0],
    ],
  ],
  К: [
    [
      [0, 1],
      [0.02, 0],
    ],
    [
      [0.88, 1],
      [0.04, 0.48],
      [0.95, 0],
    ],
  ],
  Л: [
    [
      [0, 0],
      [0.22, 0.2],
      [0.36, 1],
      [0.92, 1],
      [0.94, 0],
    ],
  ],
  Н: [
    [
      [0, 1],
      [0.02, 0],
    ],
    [
      [0.02, 0.5],
      [0.96, 0.52],
    ],
    [
      [0.96, 1],
      [0.98, 0],
    ],
  ],
  О: [
    [
      [0.5, 1],
      [0.08, 0.78],
      [0.02, 0.36],
      [0.45, 0],
      [0.92, 0.28],
      [0.95, 0.72],
      [0.5, 1],
    ],
  ],
  Р: [
    [
      [0.02, 0],
      [0, 0.98],
      [0.6, 1],
      [0.92, 0.82],
      [0.88, 0.58],
      [0.55, 0.45],
      [0.04, 0.44],
    ],
  ],
  С: [
    [
      [0.92, 0.84],
      [0.5, 1],
      [0.06, 0.74],
      [0.04, 0.28],
      [0.45, 0],
      [0.94, 0.14],
    ],
  ],
  Т: [
    [
      [0, 0.98],
      [1, 1],
    ],
    [
      [0.5, 0.98],
      [0.52, 0],
    ],
  ],
  У: [
    [
      [0, 1],
      [0.5, 0.42],
    ],
    [
      [1, 1],
      [0.24, 0],
    ],
  ],
};

interface Stroke {
  points: [number, number][];
  from: number;
  long: number;
}

function word(
  text: string,
  x: number,
  y: number,
  tall: number,
  lean: number,
  start: number
) {
  const strokes: Stroke[] = [];
  let clock = start;
  let last: [number, number] | null = null;
  [...text].forEach((letter, i) => {
    const paths = LETTERS[letter];
    if (!paths) return;
    const size = tall * (0.94 + 0.12 * noise(i * 3.7 + y * 9));
    const drop = tall * 0.09 * (noise(i * 5.1 + x * 7) - 0.5);
    for (const path of paths) {
      const points = path.map(([u, v]): [number, number] => [
        x + i * tall * 0.86 + (u * 0.62 + v * lean) * size,
        y + drop + v * size,
      ]);
      if (last)
        clock +=
          0.45 * Math.hypot(points[0]![0] - last[0], points[0]![1] - last[1]);
      let long = 0;
      for (let k = 1; k < points.length; k++)
        long += Math.hypot(
          points[k]![0] - points[k - 1]![0],
          points[k]![1] - points[k - 1]![1]
        );
      strokes.push({ points, from: clock, long });
      clock += long;
      last = points[points.length - 1]!;
    }
  });
  return { strokes, end: clock };
}

export const TALL = 0.15;
const LIVE = word("БЕРЛИН", -0.4, 1.3, TALL, 0.06, 0);

export function penAt(u: number): [x: number, y: number, lift: number] {
  const s = Math.max(0, Math.min(1, u)) * LIVE.end;
  let last: [number, number] = LIVE.strokes[0]!.points[0]!;
  let left = 0;
  for (const { points, from, long } of LIVE.strokes) {
    if (s < from) {
      const k = (s - left) / Math.max(1e-6, from - left);
      const to = points[0]!;
      return [
        last[0] + (to[0] - last[0]) * k,
        last[1] + (to[1] - last[1]) * k,
        Math.sin(k * Math.PI),
      ];
    }
    if (s <= from + long) {
      let rest = s - from;
      for (let k = 1; k < points.length; k++) {
        const a = points[k - 1]!;
        const b = points[k]!;
        const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (rest <= span || k === points.length - 1) {
          const f = Math.min(1, rest / span);
          return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0];
        }
        rest -= span;
      }
    }
    last = points[points.length - 1]!;
    left = from + long;
  }
  return [last[0], last[1], 0];
}

export function writtenWall(stage: CineStage) {
  const wide = 9;
  const high = 3;
  const canvas = document.createElement("canvas");
  canvas.width = 3072;
  canvas.height = 1024;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 3072, 1024);
  const k = 3072 / wide;
  pen.setTransform(k, 0, 0, -k, 1536, 1024);
  pen.lineCap = pen.lineJoin = "round";
  pen.globalCompositeOperation = "lighter";
  const old = [
    word("ТЕГЕРАН", -0.42, 1.74, TALL, 0.06, 0),
    word("БАКУ", -0.4, 1.52, TALL, 0.06, 0),
  ];
  const others = [
    word("НОВОСИБИРСК", -2.55, 2.02, 0.17, 0.02, 0),
    word("ДОНБАСС", -2.3, 1.28, 0.13, -0.05, 0),
    word("КАВКАЗ", 0.95, 1.95, 0.2, 0.1, 0),
    word("ЕРЕВАН", 1.1, 1.36, 0.14, 0.03, 0),
    word("КАВКАЗ", -2.4, 0.82, 0.1, 0.05, 0),
  ];
  const draw = (strokes: Stroke[], hex: (u: number) => string, w: number) => {
    pen.lineWidth = w;
    for (const { points, from, long } of strokes) {
      let run = from;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!;
        const b = points[i]!;
        const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.ceil(span / 0.008));
        for (let j = 0; j < n; j++) {
          pen.strokeStyle = hex((run + (span * j) / n) / LIVE.end);
          pen.beginPath();
          pen.moveTo(
            a[0] + ((b[0] - a[0]) * j) / n,
            a[1] + ((b[1] - a[1]) * j) / n
          );
          pen.lineTo(
            a[0] + ((b[0] - a[0]) * (j + 1)) / n,
            a[1] + ((b[1] - a[1]) * (j + 1)) / n
          );
          pen.stroke();
        }
        run += span;
      }
      if (!long) continue;
    }
  };
  pen.globalCompositeOperation = "lighten";
  draw(
    LIVE.strokes,
    (u) => `rgb(${Math.round(20 + 235 * Math.min(1, u))},0,0)`,
    0.036
  );
  draw(LIVE.strokes, () => "rgb(0,255,0)", 0.016);
  for (const { strokes } of old) draw(strokes, () => "rgb(0,245,0)", 0.016);
  for (const { strokes } of others) draw(strokes, () => "rgb(0,150,0)", 0.014);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  stage.keep(texture);
  const uniforms = { tInk: { value: texture }, uInk: { value: 0 } };
  const mesh = new Mesh(
    new PlaneGeometry(wide * M, high * M).translate(0, (high / 2) * M, 0),
    lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
      key: "written",
      uniforms,
      vertexHead: "varying vec2 vInk;",
      vertex: "vInk = uv;",
      fragmentHead:
        "uniform sampler2D tInk;\nuniform float uInk;\nvarying vec2 vInk;\nfloat gJoint;",
      color: /* glsl */ `
{
  vec2 q = vInk * vec2(${wide.toFixed(1)}, ${high.toFixed(1)});
  vec2 cell = vec2(q.x / 1.15 + 0.5 * floor(mod(q.y / 0.56, 2.0)), q.y / 0.56);
  vec2 edge = min(fract(cell), 1.0 - fract(cell)) * vec2(1.15, 0.56);
  gJoint = smoothstep(0.012, 0.004, min(edge.x, edge.y));
  float lot = fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453);
  vec4 a = textureLod(tNoise, vec3(q * 0.37, lot), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * 2.3, 0.4 + lot), 0.0);
  vec4 c = textureLod(tNoise, vec3(q * 17.0, 0.7), 0.0);
  vec3 stone = mix(vec3(0.29, 0.25, 0.185), vec3(0.47, 0.42, 0.325), a.b * 0.5 + b.r * 0.5) * (0.88 + 0.2 * lot);
  stone *= 0.86 + 0.28 * c.r;
  stone *= 1.0 - 0.45 * smoothstep(0.5, 0.75, a.r * 0.7 + b.b * 0.3);
  vec2 hole = q - vec2(2.35, 2.35);
  float chip = smoothstep(0.7, 0.735, textureLod(tNoise, vec3(q * 0.95, 0.15), 0.0).r + 0.06 * c.r);
  stone = mix(stone, vec3(0.5, 0.45, 0.36) * (0.8 + 0.4 * c.b), chip * 0.7);
  stone *= 1.0 - 0.65 * gJoint;
  vec4 ink = texture2D(tInk, vInk);
  float on = ink.r > 0.05 ? smoothstep(uInk + 0.004, uInk - 0.004, (ink.r * 255.0 - 20.0) / 235.0) : 1.0;
  float grain = smoothstep(0.32, 0.62, c.r * 0.55 + b.a * 0.25 + 0.26);
  diffuseColor.rgb = mix(stone, vec3(0.03, 0.028, 0.026), ink.g * on * (0.55 + 0.45 * grain) * 0.92);
}`,
      emissive: /* glsl */ `
{
  vec4 rough = textureLod(tNoise, vec3(vInk * vec2(90.0, 30.0), 0.3), 0.0);
  normal = normalize(normal + (viewMatrix * vec4((rough.b - 0.5) * 0.3, (rough.a - 0.5) * 0.3 + gJoint * 0.5, 0.0, 0.0)).xyz);
}`,
    })
  );
  mesh.receiveShadow = true;
  stage.scene.add(mesh);
  return { mesh, uniforms };
}
