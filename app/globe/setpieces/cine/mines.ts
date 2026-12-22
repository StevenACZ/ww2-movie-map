import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshLambertMaterial,
} from "three";
import { lit } from "./env";
import type { Fx, Window } from "./fx";
import { noise, ramp } from "./shots";
import type { CineStage } from "./stage";

const SMOKE = 0;
const SPRAY = 1;
const GLOW = 2;
const SPECK = 3;
const G = 0.00981;

export interface Blast {
  x: number;
  y: number;
  z: number;
  at: number;
  size: number;
  rich: number;
  fire?: number;
  window?: Window;
}

export function glare(age: number) {
  if (age < 0) return 0;
  return (
    ramp(0, 0.09, age) *
    (Math.exp(-age * 1.35) + 0.34 * Math.exp(-age / 3.4)) *
    (0.93 + 0.07 * Math.sin(age * 23))
  );
}

export function erupt(fx: Fx, blast: Blast) {
  const { x, y, z, at, size: s, rich, fire = 1 } = blast;
  const [from, to] = blast.window ?? [-1e9, 1e9];
  const root = Math.sqrt(s);
  let seed = at * 7.31 + x * 91.7 + z * 57.3;
  const next = () => {
    seed += 1.618;
    return noise(seed);
  };
  const both = () => next() * 2 - 1;
  const window = { from, to };
  for (const [late, wide, life] of [
    [0, 0.05, 0.5],
    [0.06, 0.085, 1.3],
    [0.4, 0.07, 3.4],
    [0.1, 0.34, 4.2],
  ] as const)
    fx.add({
      kind: GLOW,
      birth: at + late,
      life,
      x,
      y: y + (0.01 + late * 0.04) * s,
      z,
      vy: 0.02,
      drag: 0.6,
      size: wide * s,
      grow: 0.03 * s,
      heat: wide > 0.3 ? 0.6 : 0.78,
      cool: life * 0.9,
      alpha: wide > 0.3 ? 0.07 : 0.15,
      ...window,
    });
  const core = Math.round(210 * rich);
  for (let i = 0; i < core; i++) {
    const u = i / core;
    const a = next() * Math.PI * 2;
    const lean = 0.34 * next() ** 0.7;
    const push =
      (0.012 + 0.092 * u ** 1.2) * (0.8 + 0.35 * next()) * (1.12 - 1.5 * lean);
    const v = (root * push) / (1 + (push / 0.12) ** 4) ** 0.25;
    const r = 0.024 * s * Math.sqrt(next());
    fx.add({
      kind: SMOKE,
      birth: at + 0.3 * next() * (1 - u),
      life: 6 + 6 * next(),
      x: x + Math.cos(a) * r,
      y: y + 0.002 * s,
      z: z + Math.sin(a) * r,
      vx: Math.cos(a) * Math.sin(lean) * v,
      vz: Math.sin(a) * Math.sin(lean) * v,
      vy: Math.cos(lean) * v,
      drag: 0.42,
      fall: 0.34,
      drift: 0.8,
      size: (0.006 + 0.004 * next()) * s,
      grow: (0.013 + 0.012 * next()) * s,
      heat: 1,
      cool: (0.3 + 2.6 * (1 - u) ** 2 * next()) * root * fire,
      tone: 1.98 + 0.08 * next(),
      alpha: 0.97,
      ...window,
    });
  }
  const jets = Math.round(26 * Math.min(1, 0.3 + rich * 0.6));
  const along = Math.round(26 * Math.min(1, 0.1 + rich * 0.75));
  for (let j = 0; j < jets; j++) {
    const a = ((j + 0.7 * next()) / jets) * Math.PI * 2;
    const up = 0.82 + 0.62 * next() ** 0.8;
    const v = (0.046 + 0.026 * next()) * root;
    for (let k = 0; k < along; k++) {
      const u = (k + 1) / along;
      const speed = v * (0.3 + 0.7 * u) * (0.97 + 0.06 * next());
      const vy = Math.sin(up) * speed;
      fx.add({
        kind: SPRAY,
        birth: at + 0.1 * next(),
        life: Math.min(10, (2 * vy) / G + 0.6),
        x: x + Math.cos(a) * 0.02 * s + both() * 0.003 * s,
        y,
        z: z + Math.sin(a) * 0.02 * s + both() * 0.003 * s,
        vx: Math.cos(a) * Math.cos(up) * speed,
        vz: Math.sin(a) * Math.cos(up) * speed,
        vy,
        drag: 0.05,
        fall: 1,
        drift: 0.25,
        size: (0.0052 - 0.0028 * u) * s,
        grow: (0.017 - 0.008 * u) * s,
        heat: 0.8 * (1 - u),
        cool: 0.5 * fire,
        tone: 2.02 + 0.07 * next(),
        alpha: 0.96,
        ...window,
      });
    }
  }
  for (let i = 0; i < 190 * rich ** 1.6; i++) {
    const a = next() * Math.PI * 2;
    const up = 0.6 + 0.92 * next();
    const v = (0.022 + 0.05 * next()) * root;
    const vy = Math.sin(up) * v;
    fx.add({
      kind: SPECK,
      birth: at + 0.08 * next(),
      life: (2 * vy) / G + 0.25,
      x: x + Math.cos(a) * 0.022 * s,
      y,
      z: z + Math.sin(a) * 0.022 * s,
      vx: Math.cos(a) * Math.cos(up) * v,
      vz: Math.sin(a) * Math.cos(up) * v,
      vy,
      drag: 0.03,
      fall: 1,
      drift: 0,
      size: (0.0003 + 0.0011 * next() ** 3) * s,
      grow: 0,
      heat: next() > 0.72 ? 1 : 0,
      cool: 2.6,
      ...window,
    });
  }
  const ring = Math.round(54 * rich);
  for (let i = 0; i < ring; i++) {
    const a = ((i + next()) / ring) * Math.PI * 2;
    const v = (0.01 + 0.046 * next()) * root;
    fx.add({
      kind: SMOKE,
      birth: at + 0.12 + 0.5 * next(),
      life: 10 + 6 * next(),
      x: x + Math.cos(a) * 0.036 * s,
      y: y + 0.002 * s,
      z: z + Math.sin(a) * 0.036 * s,
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: 0.002 + 0.016 * next() ** 2,
      drag: 0.75,
      drift: 0.7,
      size: 0.006 * s,
      grow: (0.012 + 0.022 * next()) * s,
      tone: 2.12 + 0.12 * next(),
      alpha: 0.62,
      ...window,
    });
  }
  for (let i = 0; i < 46 * rich; i++) {
    const a = next() * Math.PI * 2;
    const r = 0.035 * s * Math.sqrt(next());
    fx.add({
      kind: SMOKE,
      birth: at + 1.6 + 5 * next(),
      life: 22 + 10 * next(),
      x: x + Math.cos(a) * r,
      y: y + (0.01 + 0.06 * next()) * s,
      z: z + Math.sin(a) * r,
      vy: 0.012 * next(),
      drag: 0.3,
      rise: 0.0032,
      drift: 1,
      size: 0.018 * s,
      grow: (0.045 + 0.03 * next()) * s,
      heat: next() > 0.66 ? 0.42 : 0,
      cool: 4,
      tone: 2.16 + 0.12 * next(),
      alpha: 0.74,
      ...window,
    });
  }
}

const RINGS = 30;
const AROUND = 72;

export class Heave {
  readonly mesh: Mesh;
  private readonly uniforms = { uLift: { value: 0 }, uCrack: { value: 0 } };

  constructor(
    stage: CineStage,
    x: number,
    z: number,
    floor: (x: number, z: number) => number,
    reach = 0.085
  ) {
    const position: number[] = [];
    const place: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= RINGS; j++)
      for (let i = 0; i <= AROUND; i++) {
        const u = j / RINGS;
        const a = (i / AROUND) * Math.PI * 2;
        const px = x + Math.cos(a) * u * reach;
        const pz = z + Math.sin(a) * u * reach;
        position.push(px, floor(px, pz) - 0.0012 * u ** 6, pz);
        place.push(Math.cos(a) * u, Math.sin(a) * u);
      }
    for (let j = 0; j < RINGS; j++)
      for (let i = 0; i < AROUND; i++) {
        const a = j * (AROUND + 1) + i;
        const b = a + AROUND + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(position), 3)
    );
    geometry.setAttribute(
      "aDisc",
      new BufferAttribute(new Float32Array(place), 2)
    );
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.mesh = new Mesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ color: 0x3f3122 }), {
        key: "heave",
        uniforms: this.uniforms,
        vertexHead:
          "attribute vec2 aDisc; varying vec2 vDisc; uniform float uLift;",
        normal: `
float discR = min(length(aDisc), 1.0);
objectNormal = normalize(vec3(aDisc * (1.0 - discR * discR) * uLift * 47.0, 1.0).xzy);`,
        vertex: `
vDisc = aDisc;
float lifted = 1.0 - min(dot(aDisc, aDisc), 1.0);
transformed.y += uLift * lifted * lifted * (0.82 + 0.36 * fract(sin(dot(floor(aDisc * 9.0), vec2(12.98, 78.23))) * 437.5));`,
        fragmentHead: "varying vec2 vDisc; uniform float uCrack;",
        color: `
vec4 rock = textureLod(tNoise, vec3(vDisc * 1.3, 0.37), 0.0);
diffuseColor.rgb *= 0.55 + 0.9 * rock.b;`,
        light: `
{
  float turn = atan(vDisc.y, vDisc.x);
  float reach = length(vDisc);
  vec4 v1 = textureLod(tNoise, vec3(vDisc * 1.1, 0.61), 0.0);
  float ray = abs(fract(turn * 1.7507 + (v1.r - 0.5) * 1.5 + (rock.b - 0.5) * 0.5) - 0.5);
  float side = abs(fract(turn * 3.0239 + reach * 0.8 + (v1.g - 0.5) * 2.1) - 0.5);
  float wide = 0.05 * (1.0 - reach * 0.75);
  float seam = smoothstep(wide / max(reach, 0.16), 0.0, ray) * smoothstep(0.04, 0.2, reach + 0.12);
  seam = max(seam, 0.7 * smoothstep(wide * 1.2 / max(reach, 0.3), 0.0, side) * smoothstep(0.3, 0.5, reach) * smoothstep(0.42, 0.58, v1.b));
  float middle = smoothstep(1.0, 0.15, length(vDisc));
  outgoingLight += vec3(1.0, 0.36, 0.07) * (seam * 16.0 + 1.3) * uCrack * middle;
}`,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(age: number) {
    this.mesh.visible = age > 0 && age < 1.3;
    this.uniforms.uLift.value =
      0.034 * ramp(0, 0.75, age) ** 1.4 * (1 - ramp(0.8, 1.3, age));
    this.uniforms.uCrack.value = ramp(0.1, 0.6, age);
  }
}
