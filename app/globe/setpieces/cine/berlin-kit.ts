import {
  type BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import { box, type Part, rod } from "../../arsenal/parts";
import { still } from "./convoy";
import { lit } from "./env";
import { type Dress, MOTHER, RIFLEMAN, VISITOR } from "./people";
import { noise } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";
import { LOT } from "./west";

const WHITE = 0xb9b6ab;

export const WOMEN: Dress[] = [
  { ...MOTHER, pull: false, coat: 0x4b4652, head: 0x8d8072 },
  { ...MOTHER, pull: false, coat: 0x5e4336, head: 0x5b6470, hem: 0.46 },
];

export const MEN: Dress[] = [
  { ...VISITOR, coat: 0x3d3c3e, legs: 0x2c2b2c, head: 0x2b2826, hem: 0.5 },
  { ...VISITOR, coat: 0x57493a, legs: 0x35312d, head: 0x3b342c, hem: 0.5 },
];

export const CREW: Dress = {
  ...RIFLEMAN,
  coat: 0x3f454b,
  legs: 0x363a3f,
  boots: 0x1f1e1d,
  head: 0x2c3032,
  hat: "helmet",
  pack: undefined,
  rifle: false,
};

export const TODAY_DRESS: Dress[] = [
  { ...VISITOR, coat: 0x2f3c52, head: 0x3a3f49 },
  { ...VISITOR, coat: 0x7a3b34, head: 0x2b2a2e, hem: 0.55 },
  { ...VISITOR, coat: 0x6d6552, head: 0x4a3a30, hem: 0.5 },
  { ...VISITOR, coat: 0x3f5347, head: 0x8a7a63 },
];

export function shelterDoor(): BufferGeometry {
  const hard: Part[] = [
    box(3.3, 3.1, 0.9, 0x7c7568, { y: 1.55, z: 0.2 }),
    box(2, 2.4, 0.04, 0x0b0907, { y: 1.2, z: 0.67 }),
    box(0.16, 2.5, 0.12, WHITE, { x: -1.06, y: 1.25, z: 0.7 }),
    box(0.16, 2.5, 0.12, WHITE, { x: 1.06, y: 1.25, z: 0.7 }),
    box(2.28, 0.16, 0.12, WHITE, { y: 2.48, z: 0.7 }),
    box(0.92, 2.3, 0.07, 0x3d453f, { x: -1.5, y: 1.18, z: 1.08, ry: 1.25 }),
    box(1.15, 0.13, 0.04, WHITE, { x: 2.35, y: 1.95, z: 0.14 }),
    box(0.5, 0.13, 0.04, WHITE, { x: 2, y: 2.1, z: 0.14, rz: 0.75 }),
    box(0.5, 0.13, 0.04, WHITE, { x: 2, y: 1.8, z: 0.14, rz: -0.75 }),
  ];
  const bags: [SphereGeometry, number][] = [];
  for (const side of [-1, 1])
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 4 - (row > 3 ? 1 : 0); i++)
        bags.push([
          new SphereGeometry(0.5, 8, 6)
            .scale(0.62, 0.24, 0.42)
            .rotateY(0.2 * (noise(row * 5 + i) - 0.5))
            .translate(
              side * (1.75 + 0.6 * i + (row % 2) * 0.28),
              0.11 + row * 0.2,
              1.02 + 0.06 * noise(i * 3 + row)
            ),
          noise(i + row * 7 + side) > 0.5 ? 0x7f745c : 0x6f6650,
        ]);
  return still(bags, hard);
}

export function pavement(): BufferGeometry {
  const hard: Part[] = [
    box(4.6, 0.16, LOT, 0x6b675f, { y: 0.08 }),
    box(0.3, 0.17, LOT, 0x7f7b71, { x: 2.3, y: 0.085 }),
  ];
  for (let i = 0; i < 5; i++)
    hard.push(
      box(0.31, 0.02, 1.5, WHITE, { x: 2.3, y: 0.175, z: (i - 2) * (LOT / 5) }),
      box(0.02, 0.13, 1.5, WHITE, { x: 2.455, y: 0.1, z: (i - 2) * (LOT / 5) })
    );
  return still([], hard);
}

export function lantern(): BufferGeometry {
  return still(
    [],
    [
      rod(0.055, 4.4, 0x23262a, { y: 2.2 }, 8, 0.04),
      rod(0.12, 0.7, 0x23262a, { y: 0.35 }, 10),
      box(0.7, 0.05, 0.05, 0x23262a, { y: 4 }),
      box(0.34, 0.5, 0.34, 0x3a3f42, { y: 4.68 }),
      box(0.44, 0.09, 0.44, 0x1f2225, { y: 4.96 }),
      box(0.13, 0.9, 0.13, WHITE, { y: 1 }),
    ]
  );
}

export function remnant(): BufferGeometry {
  const hard: Part[] = [];
  for (let i = 0; i < 14; i++) {
    const u = (i - 6.5) * 0.52;
    const high = 2.9 + 1.5 * noise(i * 2.9) + (i > 9 ? 0.9 : 0);
    hard.push(
      box(0.53, high, 0.42, 0x968c7a, { x: u, y: high / 2 }),
      box(0.54, 0.42, 0.5, 0x6f675a, { x: u, y: 0.21 })
    );
  }
  hard.push(
    box(0.3, 3.1, 0.62, 0x5a4236, { x: 3.7, y: 1.55 }),
    box(1.2, 2.2, 0.06, 0x2a221c, { x: 2.7, y: 1.1, z: 0.2 })
  );
  return still([], hard);
}

export function hoseReel(): BufferGeometry {
  const hard: Part[] = [];
  for (let i = 0; i < 26; i++) {
    const at = (k: number) =>
      [
        0.5 * Math.sin(k * 0.55) + 0.2 * Math.sin(k * 1.3),
        -k * 0.62 + 0.25 * Math.sin(k * 0.8),
      ] as const;
    const [x0, z0] = at(i);
    const [x1, z1] = at(i + 1);
    hard.push(
      rod(
        0.045,
        Math.hypot(x1 - x0, z1 - z0) * 1.06,
        0x5c5344,
        {
          x: (x0 + x1) / 2,
          y: 0.05,
          z: (z0 + z1) / 2,
          rx: Math.PI / 2,
          ry: Math.atan2(x1 - x0, z1 - z0),
        },
        6
      )
    );
  }
  return still([], hard);
}

export function nozzle(): BufferGeometry {
  return still(
    [],
    [
      rod(0.035, 0.9, 0x6f6238, { z: 0.45, rx: Math.PI / 2 }, 8, 0.022),
      rod(0.05, 0.5, 0x5c5344, { z: -0.2, rx: Math.PI / 2 }, 8),
    ]
  );
}

export function bench(): BufferGeometry {
  return still(
    [],
    [
      box(1.8, 0.06, 0.42, 0x6a5038, { y: 0.45 }),
      box(1.8, 0.34, 0.05, 0x6a5038, { y: 0.78, z: -0.2, rx: -0.15 }),
      box(0.08, 0.45, 0.4, 0x2a2c2e, { x: -0.7, y: 0.22 }),
      box(0.08, 0.45, 0.4, 0x2a2c2e, { x: 0.7, y: 0.22 }),
    ]
  );
}

export class Chalk {
  readonly mesh: Mesh;
  readonly show = { value: 0 };

  constructor(stage: CineStage, text: string, wide: number, high: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const pen = canvas.getContext("2d")!;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, 1024, 256);
    pen.strokeStyle = "#fff";
    pen.lineCap = pen.lineJoin = "round";
    let x = 40;
    for (const [i, letter] of [...text].entries()) {
      const strokes = STROKES[letter];
      if (!strokes) {
        x += 62;
        continue;
      }
      const [step, ...lines] = strokes;
      const dip = 14 * (noise(i * 3.7) - 0.5);
      const lean = 0.06 + 0.07 * (noise(i * 5.1) - 0.5);
      for (const line of lines) {
        pen.lineWidth = 17 + 4 * noise(i + line.length);
        pen.beginPath();
        for (let k = 0; k < line.length; k += 2) {
          const v = line[k + 1]!;
          const px = x + line[k]! * 1.2 + (100 - v) * lean;
          const py = 48 + dip + v * 1.55;
          if (k) pen.lineTo(px, py);
          else pen.moveTo(px, py);
        }
        pen.stroke();
      }
      x += step * 1.2 + 34;
    }
    const chalk = new CanvasTexture(canvas);
    chalk.anisotropy = 8;
    stage.keep(chalk);
    this.mesh = new Mesh(
      new PlaneGeometry(wide, high),
      lit(
        stage.env,
        new MeshLambertMaterial({ color: 0xd9d6cc, transparent: true }),
        {
          key: "chalk",
          uniforms: { tChalk: { value: chalk }, uShow: this.show, ...LAMPS },
          vertexHead: "varying vec2 vMark;",
          vertex: "vMark = uv;",
          fragmentHead: `varying vec2 vMark;\nuniform sampler2D tChalk;\nuniform float uShow;\n${LAMP_HEAD}`,
          color: /* glsl */ `
{
  float ink = texture2D(tChalk, vMark).r * smoothstep(uShow, uShow - 0.012, vMark.x);
  float dust = textureLod(tNoise, vCine * 2600.0, 0.0).r;
  float near = smoothstep(0.0002, 0.00002, length(fwidth(vCine)));
  diffuseColor.a = ink * mix(0.85, smoothstep(0.06, 0.42, dust), near);
  if (diffuseColor.a < 0.02) discard;
}`,
          light: LAMP_GLSL,
        }
      )
    );
    this.mesh.renderOrder = 2;
    stage.scene.add(this.mesh);
  }
}

const STROKES: Record<string, [step: number, ...lines: number[][]]> = {
  W: [74, [0, 0, 18, 100, 37, 30, 56, 100, 74, 0]],
  i: [8, [4, 40, 4, 100], [4, 14, 5, 18]],
  r: [30, [0, 40, 0, 100], [0, 60, 12, 44, 30, 42]],
  l: [6, [2, 0, 2, 100]],
  e: [
    42,
    [0, 70, 42, 68, 38, 48, 22, 39, 6, 48, 0, 70, 6, 92, 24, 101, 42, 92],
  ],
  b: [
    42,
    [0, 0, 0, 100],
    [0, 58, 16, 40, 34, 44, 42, 70, 34, 95, 16, 100, 0, 88],
  ],
  n: [36, [0, 40, 0, 100], [0, 60, 14, 41, 30, 44, 36, 62, 36, 100]],
};
