import {
  CylinderGeometry,
  ExtrudeGeometry,
  Mesh,
  MeshLambertMaterial,
  Shape,
  SphereGeometry,
} from "three";
import { box, type Part, part } from "../../arsenal/parts";
import { lit } from "./env";
import { bone } from "./monuments";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { fuse, type Smooth } from "./superfort";

const STONE = 0xe9e5da;
const STONE_DARK = 0xcfc9bb;
const GOLD = 0xd9a02c;

function arched(half: number, foot: number, spring: number, deep: number) {
  const shape = new Shape();
  shape.moveTo(-half, foot);
  shape.lineTo(half, foot);
  shape.lineTo(half, spring);
  shape.absarc(0, spring, half, 0, Math.PI, false);
  shape.lineTo(-half, foot);
  return new ExtrudeGeometry(shape, {
    depth: deep,
    bevelEnabled: false,
    curveSegments: 20,
  });
}

function geometry() {
  const smooth: Smooth[] = [];
  const hard: Part[] = [];
  for (let k = 0; k < 4; k++) {
    const ry = (k * Math.PI) / 2;
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const put = (g: Smooth[0], hex: number) =>
      smooth.push([g.rotateY(ry), hex]);
    put(arched(3.9, 0, 31.4, 2.6).translate(0, 0, 4.1), STONE);
    put(arched(4.15, 31, 31.4, 0.5).translate(0, 0, 6.3), GOLD);
    put(arched(3.72, 1.2, 31.2, 0.42).translate(0, 0, 6.45), STONE);
    put(arched(1.0, 0, 3.4, 0.2).translate(0, 0, 6.75), 0x1b1a18);
    const plate = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      hex: number,
      rz = 0
    ) =>
      hard.push(
        box(w, h, d, hex, {
          x: x * c + z * s,
          y,
          z: z * c - x * s,
          ry,
          rz: k % 2 ? 0 : rz,
        })
      );
    for (let row = 0; row < 5; row++) {
      const y = 7.6 + row * 5.1;
      plate(0, y - 0.35, 6.95, 6.9, 0.28, 0.3, STONE_DARK);
      for (let i = 0; i < 11; i++) {
        const r = (n: number) => noise(row * 37 + i * 5.3 + k * 91 + n * 1.7);
        const x = -2.9 + i * 0.58;
        const tall = 1.7 + 1.5 * r(1);
        plate(
          x,
          y + 0.4 + tall / 2,
          6.98,
          0.44,
          tall,
          0.34 * r(2) + 0.12,
          STONE,
          0.12 * (r(3) - 0.5)
        );
        const p = [
          x * c + 7.06 * s,
          y + 0.62 + tall,
          7.06 * c - x * s,
        ] as const;
        smooth.push([
          new SphereGeometry(0.24, 8, 6).translate(p[0], p[1], p[2]),
          STONE,
        ]);
      }
    }
    plate(0, 33.0, 6.95, 0.3, 2.6, 0.2, STONE_DARK);
    plate(0, 33.4, 6.95, 1.5, 0.3, 0.2, STONE_DARK);
    plate(0, 0.35, 5.4, 9.2, 0.7, 4.6, 0x8d8a83);
  }
  hard.push(
    part(new CylinderGeometry(3.5, 3.5, 34, 28), 0x9a968c, { y: 17 }),
    part(new CylinderGeometry(3.15, 3.2, 11, 32), STONE, { y: 39.5 }),
    part(new CylinderGeometry(3.35, 3.35, 0.7, 32), GOLD, { y: 37.6 }),
    part(new CylinderGeometry(3.3, 3.3, 1.9, 32), GOLD, { y: 43.6 }),
    part(new CylinderGeometry(2.6, 3.1, 0.7, 32), GOLD, { y: 45.1 }),
    part(new CylinderGeometry(13, 13.6, 0.5, 40), 0xb9b4a6, { y: 0.1 })
  );
  smooth.push(
    [new SphereGeometry(3.6, 36, 24).translate(0, 48.4, 0), GOLD],
    [
      bone(
        [
          [0, 51.7, 0, 1.05],
          [0, 53, 0.05, 0.95],
          [0, 54.6, 0.05, 0.72],
          [0, 56, 0.02, 0.66],
          [0, 57, 0, 0.46],
          [0, 57.4, 0, 0.24],
        ],
        14,
        3
      ),
      GOLD,
    ],
    [
      new SphereGeometry(0.46, 14, 10).scale(0.9, 1.15, 1).translate(0, 58, 0),
      GOLD,
    ]
  );
  for (const side of [-1, 1])
    smooth.push(
      [
        bone(
          [
            [side * 0.4, 56.7, 0, 0.26],
            [side * 1.1, 56.4, 0.35, 0.21],
            [side * 1.7, 56.9, 0.75, 0.15],
            [side * 1.95, 57.1, 0.9, 0.06],
          ],
          8,
          3
        ),
        GOLD,
      ],
      [
        bone(
          [
            [side * 0.5, 56.6, -0.2, 0.2],
            [side * 1.3, 55.6, 0.2, 0.3],
            [side * 1.75, 55, 0.55, 0.2],
          ],
          7,
          3
        ),
        GOLD,
      ]
    );
  return fuse(smooth, hard);
}

export function belfry(stage: CineStage) {
  const mesh = new Mesh(
    geometry(),
    lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "belfry",
      color: /* glsl */ `
{
  vec4 grime = textureLod(tNoise, vCine * vec3(60.0, 22.0, 60.0), 0.0);
  float gilt = step(vColor.b * 3.0, vColor.r);
  diffuseColor.rgb *= mix(0.86 + 0.2 * grime.b, 0.55, gilt);
}`,
      light: /* glsl */ `
{
  float gilt = step(vColor.b * 3.0, vColor.r);
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  vec3 seen = bounce.y > 0.0 ? cineSky(bounce) : mix(uHorizon, uGround, 0.8) * 0.5;
  seen += uSunColor * (pow(max(dot(bounce, uSunDir), 0.0), 40.0) * 1.6 + pow(max(dot(bounce, uSunDir), 0.0), 300.0) * 5.0);
  outgoingLight += seen * vec3(1.0, 0.7, 0.26) * 0.62 * gilt;
}`,
    })
  );
  mesh.scale.setScalar(0.001);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  stage.scene.add(mesh);
  return mesh;
}
