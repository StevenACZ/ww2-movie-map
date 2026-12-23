import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { box, type Part, part, rod } from "../../arsenal/parts";
import type { Quilt } from "./coast";
import { still } from "./convoy";
import { lit } from "./env";
import { Mason, type P3 } from "./mason";
import { bone } from "./monuments";
import { type Dress, MOTHER, VISITOR } from "./people";
import { noise } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { blade, type Smooth, spindle } from "./superfort";

const from = new Vector3();
const to = new Vector3();
const axis = new Vector3(0, 0, 1);
const turn = new Quaternion();

function beam(a: P3, b: P3, thick: number, hex: number): Part {
  from.set(...a);
  to.set(...b).sub(from);
  const long = to.length();
  turn.setFromUnitVectors(axis, to.normalize());
  const geometry = new BoxGeometry(thick, thick, long).applyQuaternion(turn);
  return part(geometry, hex, {
    x: (a[0] + b[0]) / 2,
    y: (a[1] + b[1]) / 2,
    z: (a[2] + b[2]) / 2,
  });
}

export const PLOTTER: Dress[] = [
  { ...VISITOR, coat: 0x465268, legs: 0x3c4557, head: 0x2e2018, hem: 0.52 },
  { ...VISITOR, coat: 0x465268, legs: 0x3c4557, head: 0x5c4327, hem: 0.52 },
];

export const LONDONERS: Dress[] = [
  { ...MOTHER, pull: false, coat: 0x6a3f3a, head: 0x3a2a20, hem: 0.5 },
  { ...VISITOR, coat: 0x3b3a3a, legs: 0x2b2a2c, head: 0x2a2725, hem: 0.5 },
  { ...VISITOR, coat: 0x6b5d45, legs: 0x3a362f, head: 0x4a4034, hem: 0.52 },
  { ...MOTHER, pull: false, coat: 0x3f5a66, head: 0x7c5a34, hem: 0.5 },
];

export class Weald {
  readonly mesh: Mesh;
  readonly uniforms;

  constructor(stage: CineStage, quilt: Quilt) {
    const geometry = new PlaneGeometry(2, 2, 110, 110).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      const far = Math.max(Math.abs(x), Math.abs(z), 1e-6);
      const reach = (0.02 * far + 60 * far ** 6) / far;
      at.setXYZ(i, x * reach, 0, z * reach);
    }
    this.uniforms = {
      uFocus: { value: new Vector2() },
      uField: { value: new Vector4(0, 0, 0.6, 0) },
      uEdge: { value: -1e3 },
      uSide: { value: 1 },
      uCity: { value: 0 },
      tQuilt: { value: quilt.texture },
      tCity: { value: quilt.texture as Texture },
      ...LAMPS,
    };
    this.mesh = new Mesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
        key: "weald",
        uniforms: this.uniforms,
        vertexHead: "uniform vec2 uFocus;",
        vertex: "transformed.xz += uFocus;",
        fragmentHead: `uniform vec4 uField;\nuniform float uEdge;\nuniform float uSide;\nuniform float uCity;\nuniform sampler2D tQuilt;\nuniform sampler2D tCity;\n${LAMP_HEAD}`,
        color: /* glsl */ `
{
  vec2 p = vCine.xz;
  if ((p.y - uEdge) * uSide < 0.0) discard;
  float near = length(fwidth(p));
  vec4 a = textureLod(tNoise, vec3(p * 1.3, 0.3), 0.0);
  vec4 b = textureLod(tNoise, vec3(p * 31.0, 0.6), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 460.0, 0.2), 0.0);
  vec4 d = textureLod(tNoise, vec3(p.x * 1900.0, p.y * 1300.0, 0.7), 0.0);
  float k = smoothstep(0.0011, 0.00008, near);
  float kk = smoothstep(0.0003, 0.00003, near);
  vec3 lawn = mix(vec3(0.07, 0.115, 0.026), vec3(0.17, 0.185, 0.062), a.b * 0.45 + b.r * 0.5);
  lawn = mix(lawn, vec3(0.24, 0.21, 0.1), smoothstep(0.6, 0.8, b.b * 0.6 + c.b * 0.45 * k) * 0.6);
  lawn *= (0.7 + 0.62 * mix(0.5, c.r, k)) * (0.72 + 0.56 * mix(0.5, d.r, kk));
  vec3 crop = texture2D(tQuilt, p / 3.2 + 0.5).rgb;
  crop *= 0.62 + 0.5 * a.b + 0.36 * (b.r - 0.5) + 0.5 * (c.r - 0.5) * k;
  float woods = smoothstep(0.62, 0.66, textureLod(tNoise, vec3(p * 0.21, 0.83), 0.0).b + 0.12 * (b.r - 0.5));
  crop = mix(crop, vec3(0.03, 0.05, 0.02) * (0.6 + 0.9 * b.r), woods);
  float field = smoothstep(uField.z, uField.z * 0.97, length(p - uField.xy) + 0.02 * (a.r - 0.5)) * uField.w;
  vec3 tone = mix(crop, lawn, field);
  vec3 town = texture2D(tCity, p / 3.2 + 0.5).rgb;
  town *= 0.78 + 0.34 * a.b + 0.3 * (b.r - 0.5) + 0.4 * (c.r - 0.5) * k;
  float bank = abs(p.x - 0.95 - 0.34 * sin(p.y * 1.25 + 0.5)) - 0.115;
  vec3 tide = vec3(0.075, 0.085, 0.07) + uHorizon * (0.1 + 0.05 * a.r);
  town = mix(tide, town, smoothstep(-0.002, 0.002, bank));
  diffuseColor.rgb = mix(tone, town, uCity);
}`,
        light: LAMP_GLSL,
      })
    );
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  update(x: number, z: number) {
    this.uniforms.uFocus.value.set(
      Math.round(x / 0.0005) * 0.0005,
      Math.round(z / 0.0005) * 0.0005
    );
  }
}

export function clifftop(x: number, z: number) {
  const broad = Math.sin(x * 2.6) * 0.1 + Math.sin(x * 6.3 + 1) * 0.045;
  const back = Math.max(0, (z - broad - 0.017) / 1.5);
  const notch = Math.max(0, Math.sin(x * 2.3 + 0.9)) ** 8;
  return (
    0.098 +
    Math.sin(x * 1.9 + 2) * 0.016 +
    Math.sin(x * 11 + 1) * 0.004 -
    notch * 0.05 +
    back * 0.034 -
    0.002
  );
}

export function steelTower(): BufferGeometry {
  const parts: Part[] = [];
  const HEX = 0x4c5355;
  const wide = (y: number) => 9.5 * (1 - y / 116) ** 1.15 + 1.1;
  const levels = [0, 15, 29, 42, 54, 65, 75, 84, 92, 100, 108];
  const corner = (y: number, k: number): P3 => {
    const w = wide(y);
    return [k === 0 || k === 3 ? -w : w, y, k < 2 ? -w : w];
  };
  for (let i = 0; i < levels.length - 1; i++) {
    const low = levels[i]!;
    const high = levels[i + 1]!;
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      parts.push(
        beam(corner(low, k), corner(high, k), 0.62, HEX),
        beam(corner(high, k), corner(high, n), 0.36, HEX),
        beam(corner(low, k), corner(high, n), 0.3, HEX),
        beam(corner(low, n), corner(high, k), 0.3, HEX)
      );
    }
  }
  for (const y of [15, 61, 106]) {
    parts.push(box(30, 0.55, 3.2, HEX, { y }));
    for (const side of [-1, 1])
      parts.push(
        beam([side * 15, y, 0], [side * wide(y + 9), y + 9, 0], 0.3, HEX),
        box(3.2, 1.1, 3.4, HEX, { x: side * 14, y: y + 0.6 })
      );
  }
  return still([], parts);
}

export function curtain(span: number): BufferGeometry {
  const parts: Part[] = [];
  for (let k = 0; k < 7; k++)
    parts.push(
      box(span, 0.16, 0.16, 0x3a3f40, { y: 62 + k * 7.2, z: 0 }),
      ...[0.2, 0.5, 0.8].map((u) =>
        box(0.12, 43, 0.12, 0x3a3f40, { x: (u - 0.5) * span, y: 84 })
      )
    );
  return still([], parts);
}

export function woodMast(): BufferGeometry {
  const parts: Part[] = [];
  const HEX = 0x5c5040;
  const w = (y: number) => 5.2 * (1 - y / 84) + 0.7;
  const at = (y: number, k: number): P3 => [
    k === 0 || k === 3 ? -w(y) : w(y),
    y,
    k < 2 ? -w(y) : w(y),
  ];
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 4; k++) {
      const a = i * 9.1;
      const b = a + 9.1;
      parts.push(
        beam(at(a, k), at(b, k), 0.5, HEX),
        beam(at(b, k), at(b, (k + 1) % 4), 0.3, HEX),
        beam(at(a, k), at(b, (k + 1) % 4), 0.26, HEX)
      );
    }
  parts.push(box(5, 0.4, 5, HEX, { y: 72.8 }));
  return still([], parts);
}

type Ink = (pen: CanvasRenderingContext2D, w: number, h: number) => void;

export class Print {
  readonly mesh: Mesh;

  constructor(
    stage: CineStage,
    [wide, high]: readonly [number, number],
    [w, h]: readonly [number, number],
    ink: Ink,
    gloss = 0
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const pen = canvas.getContext("2d")!;
    ink(pen, w, h);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    stage.keep(map);
    this.mesh = new Mesh(
      new PlaneGeometry(wide, high),
      lit(
        stage.env,
        new MeshLambertMaterial({ map, alphaTest: 0.5, transparent: false }),
        {
          key: `print-${gloss}`,
          uniforms: { ...LAMPS },
          fragmentHead: LAMP_HEAD,
          light: LAMP_GLSL,
        }
      )
    );
    this.mesh.receiveShadow = true;
    stage.scene.add(this.mesh);
  }
}

export const CHART = { lon: 0.1, lat: 50.78, x: 0.89, z: 1.4, y: 0.96 };

export function plot(lon: number, lat: number): [x: number, z: number] {
  return [(lon - CHART.lon) * CHART.x, -(lat - CHART.lat) * CHART.z];
}

const ENGLAND = [
  -2.6, 52.7, 1.72, 52.7, 1.75, 52.5, 1.6, 52.1, 1.3, 51.95, 1.25, 51.8, 0.95,
  51.74, 0.92, 51.56, 0.6, 51.5, 0.42, 51.47, 0.75, 51.44, 1, 51.36, 1.42,
  51.39, 1.4, 51.28, 1.38, 51.14, 1.18, 51.07, 0.97, 50.91, 0.74, 50.93, 0.36,
  50.81, 0.24, 50.73, -0.12, 50.82, -0.75, 50.76, -0.8, 50.71, -1.1, 50.8,
  -1.36, 50.82, -1.32, 50.73, -1.62, 50.72, -1.95, 50.6, -2.6, 50.62,
];
const WIGHT = [-1.55, 50.67, -1.3, 50.77, -1.07, 50.68, -1.3, 50.58];
const FRANCE = [
  2.8, 51.1, 1.9, 50.97, 1.6, 50.87, 1.57, 50.5, 1.5, 50.2, 1.1, 49.95, 0.4,
  49.74, 0.1, 49.5, 0.22, 49.42, -0.3, 49.3, -1.1, 49.36, -1.25, 49.68, -1.92,
  49.7, -1.8, 49.2, -1.6, 48.6, 2.8, 48.6,
];
const STATIONS = [
  [-0.41, 51.55],
  [0.13, 51.6],
  [0.21, 51.55],
  [0.56, 51.7],
  [0.03, 51.33],
  [-0.12, 51.3],
  [-0.73, 50.86],
  [0.74, 51.35],
] as const;

export const chart: Ink = (pen, w, h) => {
  const px = (lon: number, lat: number): [number, number] => {
    const [x, z] = plot(lon, lat);
    return [w / 2 + (x / 4.3) * w, h / 2 + (z / 4.7) * h];
  };
  pen.fillStyle = "#7f9a97";
  pen.fillRect(0, 0, w, h);
  const shape = (list: number[], fill: string) => {
    pen.beginPath();
    for (let i = 0; i < list.length; i += 2) {
      const [x, y] = px(list[i]!, list[i + 1]!);
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
    pen.lineWidth = w / 340;
    pen.strokeStyle = "#3c3a2f";
    pen.stroke();
  };
  shape(ENGLAND, "#cdbd8f");
  shape(WIGHT, "#cdbd8f");
  shape(FRANCE, "#b9a57c");
  pen.strokeStyle = "rgba(40,38,30,0.5)";
  pen.lineWidth = w / 900;
  for (let k = 1; k < 13; k++) {
    pen.beginPath();
    pen.moveTo((k / 13) * w, 0);
    pen.lineTo((k / 13) * w, h);
    pen.moveTo(0, (k / 13) * h);
    pen.lineTo(w, (k / 13) * h);
    pen.stroke();
  }
  pen.strokeStyle = "rgba(150,34,24,0.75)";
  pen.lineWidth = w / 380;
  for (const [a, b] of [
    [
      [-0.35, 51.48],
      [0.3, 50.8],
    ],
    [
      [-0.35, 51.48],
      [-1.05, 50.8],
    ],
    [
      [0.05, 51.5],
      [1.3, 51.12],
    ],
    [
      [0.2, 51.66],
      [1.4, 51.95],
    ],
  ] as const) {
    pen.beginPath();
    pen.moveTo(...px(a![0]!, a![1]!));
    pen.lineTo(...px(b![0]!, b![1]!));
    pen.stroke();
  }
  pen.fillStyle = "#77706a";
  pen.beginPath();
  pen.ellipse(...px(-0.11, 51.5), w / 26, w / 34, 0, 0, 7);
  pen.fill();
  for (const [lon, lat] of STATIONS) {
    const [x, y] = px(lon, lat);
    pen.fillStyle = "#24405e";
    pen.fillRect(x - w / 160, y - w / 160, w / 80, w / 80);
  }
  pen.fillStyle = "#2c2a24";
  pen.font = `600 ${Math.round(w / 40)}px Georgia, serif`;
  pen.textAlign = "center";
  pen.fillText("LONDON", px(-0.11, 51.5)[0], px(0, 51.62)[1]);
  pen.fillText("DOVER", px(1.12, 51.2)[0], px(0, 51.17)[1]);
  pen.fillText("CALAIS", px(2.12, 50.8)[0], px(0, 50.8)[1]);
};

export function thames(z: number) {
  return 0.95 + 0.34 * Math.sin(z * 1.25 + 0.5);
}

const RAINBOW = ["#b3271e", "#d9a51e", "#23508c"];

export const sectorClock: Ink = (pen, w) => {
  const c = w / 2;
  pen.fillStyle = "#26282a";
  pen.beginPath();
  pen.arc(c, c, c, 0, 7);
  pen.fill();
  pen.fillStyle = "#e6dfc9";
  pen.beginPath();
  pen.arc(c, c, c * 0.92, 0, 7);
  pen.fill();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    pen.fillStyle = RAINBOW[k % 3]!;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * c * 0.88, c + Math.sin(a) * c * 0.88);
    const b = a + Math.PI / 6;
    pen.lineTo(c + Math.cos(b) * c * 0.88, c + Math.sin(b) * c * 0.88);
    const m = (a + b) / 2;
    pen.lineTo(c + Math.cos(m) * c * 0.52, c + Math.sin(m) * c * 0.52);
    pen.fill();
  }
  pen.fillStyle = "#1d1d1b";
  pen.font = `700 ${Math.round(w / 11)}px Georgia, serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (let k = 1; k <= 12; k++) {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    pen.fillText(
      `${k}`,
      c + Math.cos(a) * c * 0.72,
      c + Math.sin(a) * c * 0.72
    );
  }
  pen.strokeStyle = "#1a1a19";
  pen.lineCap = "round";
  for (const [turnBy, long, thick] of [
    [(11 + 28 / 60) / 12, 0.42, 0.06],
    [28 / 60, 0.7, 0.04],
  ] as const) {
    const a = turnBy * Math.PI * 2 - Math.PI / 2;
    pen.lineWidth = w * thick * 0.5;
    pen.beginPath();
    pen.moveTo(c, c);
    pen.lineTo(c + Math.cos(a) * c * long, c + Math.sin(a) * c * long);
    pen.stroke();
  }
};

export const tote: Ink = (pen, w, h) => {
  pen.fillStyle = "#1d2422";
  pen.fillRect(0, 0, w, h);
  const cols = 8;
  const rows = 11;
  const cw = w / cols;
  const rh = h / rows;
  for (let i = 0; i < cols; i++) {
    pen.fillStyle = "#cfc8ae";
    pen.fillRect(i * cw + cw * 0.06, rh * 0.18, cw * 0.88, rh * 0.95);
    for (let j = 2; j < rows; j++) {
      const live = noise(i * 7.3 + j * 3.1);
      const colour = ["#c2a23a", "#a8372b", "#3d7fa6", "#d8d3bf"][j % 4]!;
      for (let k = 0; k < 3; k++) {
        const on = noise(i * 5.1 + j * 9.7 + k * 2.3) > 0.62 && live > 0.3;
        pen.fillStyle = on ? colour : "#323b38";
        pen.fillRect(
          i * cw + cw * (0.1 + k * 0.29),
          j * rh + rh * 0.18,
          cw * 0.22,
          rh * 0.6
        );
      }
    }
    pen.fillStyle = "#0f1312";
    pen.fillRect(i * cw - 2, 0, 5, h);
  }
};

const TABLE_WOOD = 0x3b2c1f;

export function opsRoom(): BufferGeometry {
  const wall = 0x6d7566;
  const parts: Part[] = [
    box(13, 0.1, 11, 0x3a3128, { y: -0.05 }),
    box(13, 6, 0.2, wall, { y: 3, z: -4.7 }),
    box(13, 1.3, 0.24, 0x3f4a42, { y: 0.65, z: -4.62 }),
    box(0.2, 6, 11, wall, { x: -6, y: 3 }),
    box(0.24, 1.3, 11, 0x3f4a42, { x: -5.93, y: 0.65 }),
    box(0.2, 6, 11, wall, { x: 6, y: 3 }),
    box(0.24, 1.3, 11, 0x3f4a42, { x: 5.93, y: 0.65 }),
    box(13, 0.2, 11, 0x7e8374, { y: 5.6 }),
    box(4.62, 0.12, 5.02, TABLE_WOOD, { y: CHART.y - 0.075 }),
    box(4.62, 0.22, 0.14, TABLE_WOOD, { y: CHART.y - 0.12, z: -2.5 }),
    box(4.62, 0.22, 0.14, TABLE_WOOD, { y: CHART.y - 0.12, z: 2.5 }),
    box(6.7, 3.3, 0.12, 0x151a19, { x: 0.2, y: 3.35, z: -4.56 }),
    box(1.9, 1.05, 0.9, 0x4a3a28, { x: -4.9, y: 0.52, z: -1.4 }),
    box(1.9, 1.05, 0.9, 0x4a3a28, { x: 4.9, y: 0.52, z: -0.4 }),
  ];
  for (const x of [-2.1, 2.1])
    for (const z of [-2.2, 0, 2.2])
      parts.push(box(0.16, 0.86, 0.16, TABLE_WOOD, { x, y: 0.43, z }));
  for (const x of [-1.9, 1.9])
    parts.push(
      rod(0.02, 2, 0x202322, { x, y: 4.6, z: -0.2 }, 6),
      part(new CylinderGeometry(0.1, 0.42, 0.26, 18, 1, true), 0x2b4a3a, {
        x,
        y: 3.55,
        z: -0.2,
      }),
      part(new CylinderGeometry(0.095, 0.415, 0.24, 18, 1, true), 0xd8d2bd, {
        x,
        y: 3.53,
        z: -0.2,
        sx: -1,
      })
    );
  return still([], parts);
}

export function rake(): BufferGeometry {
  return still(
    [],
    [
      rod(0.014, 2.05, 0x8a6b43, { rx: Math.PI / 2, z: 1.02 }, 6),
      box(0.2, 0.03, 0.03, 0x33302a, { z: 0.01 }),
    ]
  );
}

export function plaque(hostile: boolean): BufferGeometry {
  const tone = hostile ? 0xa92a20 : 0x2a5a9a;
  return still(
    [
      [
        new CylinderGeometry(0.075, 0.09, 0.03, 14).translate(0, 0.015, 0),
        0x26241f,
      ],
    ],
    [
      box(0.25, 0.15, 0.03, 0xe0d8bd, { y: 0.13, rx: -0.35 }),
      box(0.25, 0.05, 0.034, tone, { y: 0.225, z: -0.034, rx: -0.35 }),
      box(0.14, 0.03, 0.038, 0x24221e, { y: 0.135, z: 0.002, rx: -0.35 }),
      rod(0.008, 0.36, 0x6d6656, { x: 0.1, y: 0.2, z: -0.03 }, 5),
      box(0.12, 0.07, 0.008, tone, { x: 0.04, y: 0.35, z: -0.03 }),
    ]
  );
}

export function arrow(hex: number): BufferGeometry {
  return still(
    [],
    [
      box(0.035, 0.012, 0.13, hex, { y: 0.006, z: -0.03 }),
      box(0.03, 0.012, 0.085, hex, { x: 0.026, y: 0.006, z: 0.045, ry: -0.7 }),
      box(0.03, 0.012, 0.085, hex, { x: -0.026, y: 0.006, z: 0.045, ry: 0.7 }),
    ]
  );
}

export function dispersal(): BufferGeometry {
  const wood = 0x4c5140;
  const parts: Part[] = [
    box(12, 2.5, 5, wood, { y: 1.35 }),
    box(12.6, 0.12, 3.05, 0x3a3f36, { y: 3.05, z: 1.36, rx: 0.4 }),
    box(12.6, 0.12, 3.05, 0x3a3f36, { y: 3.05, z: -1.36, rx: -0.4 }),
    box(0.95, 2, 0.08, 0x23261f, { x: 1.2, y: 1.15, z: 2.52 }),
    rod(0.12, 1.3, 0x2b2c2a, { x: -3.6, y: 3.9, z: -0.8 }, 8),
    box(0.12, 2.3, 0.12, 0x6b5a40, { x: 7.4, y: 1.15, z: 2.4 }),
    box(0.6, 0.1, 0.1, 0x6b5a40, { x: 7.15, y: 2.25, z: 2.4 }),
  ];
  for (const x of [-4.6, -2.6, -0.6, 3.2, 5])
    parts.push(
      box(1.15, 0.95, 0.06, 0xd8d3c2, { x, y: 1.75, z: 2.52 }),
      box(1.03, 0.83, 0.07, 0x1d272b, { x, y: 1.75, z: 2.53 })
    );
  for (let k = 0; k < 5; k++)
    parts.push(
      box(0.55, 0.05, 0.55, 0x8a7a52, {
        x: -5 + k * 1.5,
        y: 0.42,
        z: 4.2 + 0.5 * noise(k),
      }),
      box(0.55, 0.6, 0.05, 0x8a7a52, {
        x: -5 + k * 1.5,
        y: 0.72,
        z: 3.92 + 0.5 * noise(k),
        rx: -0.3,
      })
    );
  return still(
    [
      [
        new CylinderGeometry(0.06, 0.17, 0.24, 14).translate(6.92, 2.02, 2.4),
        0x9a7a34,
      ],
    ],
    parts
  );
}

export const BELL: P3 = [6.92, 2.02, 2.4];

export function trolley(): BufferGeometry {
  const parts: Part[] = [
    box(1.1, 0.5, 0.7, 0x3c4a3a, { y: 0.52 }),
    box(1, 0.1, 0.6, 0x2b2f29, { y: 0.82 }),
    beam([0.5, 0.4, 0], [1.5, 0.75, 0], 0.05, 0x2b2f29),
  ];
  for (const z of [-0.42, 0.42])
    parts.push(
      part(new CylinderGeometry(0.26, 0.26, 0.09, 16), 0x191817, {
        rx: Math.PI / 2,
        y: 0.26,
        z,
      })
    );
  return still([], parts);
}

export function chocks(): BufferGeometry {
  const parts: Part[] = [];
  for (const x of [-1.16, 1.16])
    for (const z of [-0.55, 0.55])
      parts.push(box(0.5, 0.18, 0.2, 0x9b7a3a, { x, y: 0.09, z }));
  return still([], parts);
}

export function hangar(): BufferGeometry {
  const parts: Part[] = [
    box(38, 9, 62, 0x59594a, { y: 4.5 }),
    box(34, 7.4, 0.4, 0x23261f, { y: 3.7, z: 31.1 }),
  ];
  for (let k = 0; k < 9; k++) {
    const a = ((k - 4) / 9) * 1.5;
    parts.push(
      box(5, 0.4, 63, k % 2 ? 0x44493a : 0x50523f, {
        x: Math.sin(a) * 25,
        y: 9 + Math.cos(a) * 25 - 18.2,
        rz: -a,
      })
    );
  }
  return still([], parts);
}

export function copse(seed: number): BufferGeometry {
  const parts: Smooth[] = [];
  for (let k = 0; k < 9; k++) {
    const r = 3.4 + 2.6 * noise(seed + k * 3.7);
    const ball = new SphereGeometry(r, 9, 7);
    const at = ball.getAttribute("position");
    for (let i = 0; i < at.count; i++) {
      const s = 0.82 + 0.36 * noise(i * 1.9 + k * 7.7 + seed);
      at.setXYZ(i, at.getX(i) * s, at.getY(i) * s * 0.92, at.getZ(i) * s);
    }
    ball.computeVertexNormals();
    const tone = new Color(0x2f3d1c)
      .multiplyScalar(0.75 + 0.6 * noise(seed + k))
      .getHex();
    parts.push([
      ball.translate(
        (noise(seed + k * 1.3) - 0.5) * 30,
        r * 0.72 + 1.4 + 2.5 * noise(seed + k * 9.1),
        (noise(seed + k * 5.9) - 0.5) * 11
      ),
      tone,
    ]);
  }
  return still(parts, []);
}

export function tuft(seed: number): BufferGeometry {
  const position: number[] = [];
  const colour: number[] = [];
  const base = new Color(0x2c3812);
  const tip = new Color(seed % 2 ? 0x7d7a3c : 0x66752f);
  for (let k = 0; k < 13; k++) {
    const a = noise(seed * 3.1 + k) * 6.28;
    const r = 0.16 * noise(seed + k * 2.7);
    const h = 0.1 + 0.15 * noise(seed * 1.7 + k * 4.1);
    const lean = 0.12 * noise(k * 6.1 + seed);
    const w = 0.011;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const sx = Math.sin(a) * w;
    const sz = -Math.cos(a) * w;
    position.push(
      x - sx,
      0,
      z - sz,
      x + sx,
      0,
      z + sz,
      x + Math.cos(a) * lean,
      h,
      z + Math.sin(a) * lean
    );
    for (const c of [base, base, tip]) colour.push(c.r, c.g, c.b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(
      new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3
    )
  );
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(colour), 3)
  );
  geometry.setAttribute(
    "aSpin",
    new BufferAttribute(new Float32Array(position.length), 3)
  );
  return geometry;
}

const spun = new Euler();
const tumble = new Quaternion();

export function shard(seed: number): BufferGeometry {
  spun.set(noise(seed) * 6, noise(seed + 1) * 6, 0);
  tumble.setFromEuler(spun);
  return still(
    [],
    [
      box(0.9, 0.05, 0.55, 0x44503f),
      box(0.05, 0.12, 0.6, 0x8d9290, { x: 0.3 }),
      box(0.5, 0.04, 0.3, 0x93a5ad, { x: -0.4, z: 0.3, ry: 0.6 }),
    ]
  ).applyQuaternion(tumble);
}

const STONE = 0xa8977a;

export function airman(): BufferGeometry {
  const soft: Smooth[] = [];
  const limb = (path: [number, number, number, number][], sides = 12) =>
    soft.push([bone(path, sides), STONE]);
  limb([
    [0, 0.02, -0.02, 0.2],
    [0, 0.18, 0, 0.2],
    [0, 0.4, 0.06, 0.2],
    [0, 0.6, 0.12, 0.17],
    [0, 0.68, 0.14, 0.09],
  ]);
  soft.push(
    [
      new SphereGeometry(0.115, 18, 14)
        .scale(0.86, 1.12, 1)
        .translate(0, 0.83, 0.18),
      STONE,
    ],
    [
      new SphereGeometry(0.125, 18, 12)
        .scale(0.92, 0.72, 1.02)
        .translate(0, 0.9, 0.15),
      STONE,
    ]
  );
  limb([
    [0, 0.66, 0.13, 0.06],
    [0, 0.8, 0.16, 0.058],
  ]);
  for (const s of [-1, 1]) {
    limb([
      [s * 0.1, 0.1, 0.06, 0.105],
      [s * 0.17, 0.28, 0.3, 0.09],
      [s * 0.19, 0.43, 0.5, 0.075],
      [s * 0.18, 0.25, 0.6, 0.066],
      [s * 0.16, 0.06, 0.68, 0.062],
      [s * 0.16, 0.05, 0.86, 0.045],
    ]);
    limb([
      [s * 0.17, 0.58, 0.1, 0.075],
      [s * 0.26, 0.44, 0.2, 0.064],
      [s * 0.25, 0.44, 0.38, 0.055],
      [s * 0.07, 0.42, 0.56, 0.046],
      [s * 0.02, 0.4, 0.58, 0.04],
    ]);
  }
  for (const [x, y, z, r] of [
    [-0.09, 0.5, 0.21, 0.075],
    [0.09, 0.5, 0.21, 0.075],
    [0, 0.64, 0.16, 0.085],
  ] as const)
    soft.push([
      new SphereGeometry(r, 12, 10).scale(0.8, 1.5, 0.6).translate(x, y, z),
      STONE,
    ]);
  return still(soft, []);
}

export function hub(): BufferGeometry {
  const parts: Part[] = [
    part(new CylinderGeometry(1.5, 1.7, 0.5, 40), 0x968a74, { y: 0.25 }),
    part(new CylinderGeometry(0.85, 0.95, 0.36, 32), STONE, { y: 0.66 }),
    part(new CylinderGeometry(4.6, 4.6, 0.1, 48), 0xb8ad98, { y: 0.05 }),
  ];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    parts.push(
      box(0.36, 0.3, 0.04, 0x6f6551, {
        x: Math.sin(a) * 1.62,
        y: 0.26,
        z: Math.cos(a) * 1.62,
        ry: a,
        rx: -0.18,
      })
    );
  }
  return still([], parts);
}

export function vane(): BufferGeometry {
  const mason = new Mason();
  const edge: [number, number][] = [
    [4, 1.1],
    [8, 1.9],
    [15, 3.1],
    [24, 3.5],
    [32, 2.9],
    [36.5, 1.7],
    [38, 0.3],
  ];
  for (let i = 0; i < edge.length - 1; i++) {
    const [z0, w0] = edge[i]!;
    const [z1, w1] = edge[i + 1]!;
    mason.quad(
      [-w1, 0.05, z1],
      [w1, 0.05, z1],
      [w0, 0.05, z0],
      [-w0, 0.05, z0],
      0xa89c86
    );
    for (const s of [-1, 1]) {
      const a: P3 = [s * w0, 0, z0];
      const b: P3 = [s * w1, 0, z1];
      const o = s * 0.35;
      mason.hex(
        [
          a,
          [a[0] + o, 0, z0],
          [b[0] + o, 0, z1],
          b,
          [a[0], 0.16, z0],
          [a[0] + o, 0.16, z0],
          [b[0] + o, 0.16, z1],
          [b[0], 0.16, z1],
        ],
        0xd8d2c4
      );
    }
  }
  return still([[mason.build(), 0xffffff]], []);
}

export function gull(): BufferGeometry {
  const wings = [-1, 1].map((side): Smooth => [
    blade(
      (
        [
          [0, 0.05, 0.17, 0],
          [0.24, 0.09, 0.15, 0.06],
          [0.46, 0.06, 0.11, 0.05],
          [0.7, -0.04, 0.03, 0],
        ] as const
      ).map(([x, z, chord, y]) => ({
        at: [side * x, y + 0.02, z] as P3,
        chord,
        thick: 0.09,
      }))
    ),
    0xb9bfc4,
  ]);
  return still(
    [
      [
        spindle(
          [
            [-0.3, 0.02],
            [-0.1, 0.07],
            [0.1, 0.075],
            [0.2, 0.05],
            [0.27, 0.04],
            [0.34, 0.008],
          ],
          12
        ),
        0xf0efea,
      ],
      ...wings,
    ],
    []
  );
}

export function nameWall(): BufferGeometry {
  const parts: Part[] = [
    box(26, 0.3, 1.8, 0x8f8a7c, { y: 0.15 }),
    box(25, 1.95, 0.35, 0x14161a, { y: 1.2 }),
    box(25.4, 0.12, 0.5, 0x8f8a7c, { y: 2.2 }),
  ];
  for (let k = 0; k < 14; k++)
    parts.push(
      box(1.5, 1.5, 0.03, 0x23262c, { x: -11.7 + k * 1.8, y: 1.2, z: 0.19 }),
      ...Array.from({ length: 9 }, (_, j) =>
        box(1.1 + 0.2 * noise(k + j), 0.045, 0.01, 0x8d8a7c, {
          x: -11.7 + k * 1.8,
          y: 1.78 - j * 0.14,
          z: 0.21,
        })
      )
    );
  return still([], parts);
}

export function flagpole(): BufferGeometry {
  return still(
    [],
    [
      rod(0.09, 14, 0xe4e4e0, { y: 7 }, 10, 0.05),
      box(2.6, 1.35, 0.03, 0x86aed0, { x: 1.38, y: 12.9, ry: 0.12 }),
      box(0.95, 0.62, 0.05, 0x24346a, { x: 0.58, y: 13.2, ry: 0.12 }),
      box(0.95, 0.12, 0.07, 0xb32428, { x: 0.58, y: 13.2, ry: 0.12 }),
      box(0.12, 0.62, 0.07, 0xb32428, { x: 0.58, y: 13.2, ry: 0.12 }),
      part(new CylinderGeometry(0.3, 0.3, 0.06, 20), 0x24346a, {
        rx: Math.PI / 2,
        x: 1.98,
        y: 12.75,
        z: -0.07,
      }),
      part(new CylinderGeometry(0.2, 0.2, 0.08, 20), 0xe9e9e4, {
        rx: Math.PI / 2,
        x: 1.98,
        y: 12.75,
        z: -0.07,
      }),
      part(new CylinderGeometry(0.1, 0.1, 0.1, 16), 0xb32428, {
        rx: Math.PI / 2,
        x: 1.98,
        y: 12.75,
        z: -0.07,
      }),
    ]
  );
}
