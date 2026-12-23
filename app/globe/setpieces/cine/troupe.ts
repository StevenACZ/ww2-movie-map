import {
  type BufferGeometry,
  Color,
  DataTexture,
  Euler,
  FloatType,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  Vector3,
} from "three";
import { type Inject, lit, litDepth } from "./env";
import { noise, ramp } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";

export type V3 = [x: number, y: number, z: number];

const BONES = 15;
const TEXELS = BONES * 3;

const WAIST = new Vector3(0, 1.0, 0);
const NECK = new Vector3(0, 1.49, -0.01);
const HIPS = [new Vector3(-0.095, 0.93, 0), new Vector3(0.095, 0.93, 0)];
const KNEES = [new Vector3(-0.095, 0.5, 0), new Vector3(0.095, 0.5, 0)];
const ANKLES = [
  new Vector3(-0.095, 0.09, -0.008),
  new Vector3(0.095, 0.09, -0.008),
];
const SHOULDERS = [new Vector3(-0.188, 1.385, 0), new Vector3(0.188, 1.385, 0)];
const ELBOWS = [new Vector3(-0.191, 1.13, 0), new Vector3(0.191, 1.13, 0)];
const WRISTS = [
  new Vector3(-0.191, 0.868, 0.002),
  new Vector3(0.191, 0.868, 0.002),
];
const THIGH = 0.43;
const SHIN = 0.41;
const UPPER = 0.255;
const FORE = 0.262;

export interface Foot {
  at: V3;
  pitch?: number;
  yaw?: number;
  knee?: V3;
}

export interface Hand {
  at: V3;
  point?: V3;
  palm?: V3;
  elbow?: V3;
  loose?: boolean;
}

export interface Held {
  at: V3;
  ahead: V3;
  up?: V3;
  chest?: boolean;
  grips?: boolean;
}

export interface Pose {
  root: V3;
  turn: V3;
  bend: V3;
  head: V3;
  feet: [right: Foot, left: Foot];
  hands: [right: Hand, left: Hand];
  chest?: boolean;
  held?: Held;
}

const VERTEX = /* glsl */ `
attribute vec3 aBone;
uniform highp sampler2D tPose;
varying vec3 vBody;
void boned(float bone, vec4 p, vec3 n, float share, inout vec3 q, inout vec3 m) {
  int k = int(bone + 0.5) * 3;
  vec4 a = texelFetch(tPose, ivec2(k, gl_InstanceID), 0);
  vec4 b = texelFetch(tPose, ivec2(k + 1, gl_InstanceID), 0);
  vec4 c = texelFetch(tPose, ivec2(k + 2, gl_InstanceID), 0);
  q += vec3(dot(a, p), dot(b, p), dot(c, p)) * share;
  m += vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)) * share;
}
void posed(inout vec3 p, inout vec3 n) {
  vec3 q = vec3(0.0);
  vec3 m = vec3(0.0);
  boned(aBone.x, vec4(p, 1.0), n, 1.0 - aBone.z, q, m);
  if (aBone.z > 0.0) boned(aBone.y, vec4(p, 1.0), n, aBone.z, q, m);
  p = q;
  n = normalize(m);
}
`;

const COLOUR = /* glsl */ `
{
  vec4 fold = textureLod(tNoise, vec3(vBody.x * 1.7, vBody.y * 0.6, vBody.z * 1.7), 0.0);
  vec4 weave = textureLod(tNoise, vBody * 4.7, 0.0);
  vec4 grime = textureLod(tNoise, vBody * vec3(0.9, 0.7, 0.9) + vec3(0.0, 0.3, 0.0), 0.0);
  float near = smoothstep(0.02, 0.004, length(fwidth(vBody)));
  diffuseColor.rgb *= mix(1.0, 0.66 + 0.4 * fold.r + 0.22 * weave.b, near);
  float soot = uSoot * smoothstep(0.62, 0.0, vBody.y) * (0.45 + 0.75 * grime.b);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.095, 0.088, 0.08), clamp(soot, 0.0, 0.85));
}`;

const m4 = new Matrix4();
const q4 = new Quaternion();
const euler = new Euler();
const X = new Vector3();
const Y = new Vector3();
const Z = new Vector3();
const from = new Vector3();
const to = new Vector3();
const mid = new Vector3();
const end = new Vector3();
const pole = new Vector3();
const aux = new Vector3();
const tint = new Color();
const scale = new Vector3();
const place = new Vector3();

function about(q: Quaternion, at: Vector3, rest: Vector3, out: Matrix4) {
  out.makeRotationFromQuaternion(q);
  aux.copy(rest).applyMatrix4(out);
  return out.setPosition(at.x - aux.x, at.y - aux.y, at.z - aux.z);
}

function framed(at: Vector3, rest: Vector3, out: Matrix4) {
  out.makeBasis(X, Y, Z);
  aux.copy(rest).applyMatrix4(out);
  return out.setPosition(at.x - aux.x, at.y - aux.y, at.z - aux.z);
}

function bendAt(a: number, b: number) {
  aux.subVectors(to, from);
  const far = Math.max(
    Math.abs(a - b) + 0.02,
    Math.min(aux.length(), (a + b) * 0.998)
  );
  aux.normalize();
  end.copy(from).addScaledVector(aux, far);
  pole.addScaledVector(aux, -pole.dot(aux));
  if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1);
  pole.normalize();
  const along = (a * a + far * far - b * b) / (2 * far);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  mid.copy(from).addScaledVector(aux, along).addScaledVector(pole, out);
}

export const UP = new Vector3(0, 1, 0);

export class Troupe {
  readonly mesh: InstancedMesh;
  readonly uniforms;
  readonly chest = new Matrix4();
  readonly skull = new Matrix4();
  private readonly data: Float32Array;
  private readonly texture: DataTexture;
  private readonly bones = Array.from({ length: BONES }, () => new Matrix4());
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number,
    { soot = 0.75, props = null as Props | null } = {}
  ) {
    this.props = props;
    this.data = new Float32Array(TEXELS * count * 4);
    this.texture = new DataTexture(
      this.data,
      TEXELS,
      count,
      RGBAFormat,
      FloatType
    );
    this.texture.minFilter = this.texture.magFilter = NearestFilter;
    this.texture.needsUpdate = true;
    stage.keep(this.texture);
    this.uniforms = {
      tPose: { value: this.texture },
      uSoot: { value: soot },
      ...LAMPS,
    };
    const inject: Inject = {
      key: "troupe",
      uniforms: this.uniforms,
      vertexHead: VERTEX,
      normal: "vec3 still_ = position; posed(still_, objectNormal);",
      vertex:
        "vBody = position; vec3 over_ = vec3(0.0, 1.0, 0.0); posed(transformed, over_);",
      fragmentHead: `varying vec3 vBody;\nuniform float uSoot;\n${LAMP_HEAD}`,
      color: COLOUR,
      light: LAMP_GLSL,
    };
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), inject),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "troupe",
      uniforms: this.uniforms,
      vertexHead: VERTEX,
      vertex: inject.vertex,
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, tint.set(0xffffff));
    stage.scene.add(this.mesh);
  }

  private readonly props: Props | null;

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pose: Pose,
    size = 1,
    tone = 1
  ) {
    if (this.used >= this.count) return;
    const i = this.used++;
    const b = this.bones;
    q4.setFromEuler(euler.set(pose.turn[0], pose.turn[1], pose.turn[2], "YXZ"));
    place.set(...pose.root);
    about(q4, place, WAIST, b[0]!);
    from.copy(WAIST).applyMatrix4(b[0]!);
    m4.makeRotationFromEuler(
      euler.set(pose.bend[0], pose.bend[1], pose.bend[2], "YXZ")
    );
    b[1]!.copy(b[0]!).setPosition(0, 0, 0).multiply(m4);
    aux.copy(WAIST).applyMatrix4(b[1]!);
    b[1]!.setPosition(from.x - aux.x, from.y - aux.y, from.z - aux.z);
    from.copy(NECK).applyMatrix4(b[1]!);
    m4.makeRotationFromEuler(
      euler.set(pose.head[0], pose.head[1], pose.head[2], "YXZ")
    );
    b[2]!.copy(b[1]!).setPosition(0, 0, 0).multiply(m4);
    aux.copy(NECK).applyMatrix4(b[2]!);
    b[2]!.setPosition(from.x - aux.x, from.y - aux.y, from.z - aux.z);

    const held = pose.held;
    if (held) this.carry(held, pose);
    for (const s of [0, 1] as const) {
      const foot = pose.feet[s];
      from.copy(HIPS[s]!).applyMatrix4(b[0]!);
      to.set(...foot.at);
      if (foot.knee) pole.set(...foot.knee);
      else {
        pole.set(s ? 0.12 : -0.12, 0, 1).transformDirection(b[0]!);
        pole.y += 0.25;
      }
      bendAt(THIGH, SHIN);
      Y.subVectors(from, mid).normalize();
      Z.copy(pole).addScaledVector(Y, -pole.dot(Y)).normalize();
      X.crossVectors(Y, Z);
      framed(from, HIPS[s]!, b[9 + s * 3]!);
      Y.subVectors(mid, end).normalize();
      Z.crossVectors(X, Y);
      framed(mid, KNEES[s]!, b[10 + s * 3]!);
      q4.setFromEuler(
        euler.set(foot.pitch ?? 0, foot.yaw ?? pose.turn[1], 0, "YXZ")
      );
      about(q4, end, ANKLES[s]!, b[11 + s * 3]!);

      const hand = pose.hands[s];
      from.copy(SHOULDERS[s]!).applyMatrix4(b[1]!);
      to.set(...hand.at);
      const local = pose.chest && !hand.loose;
      if (local) to.applyMatrix4(b[1]!);
      if (hand.elbow) {
        pole.set(...hand.elbow);
        if (local) pole.transformDirection(b[1]!);
      } else pole.set(s ? 0.55 : -0.55, -0.6, -0.6).transformDirection(b[1]!);
      bendAt(UPPER, FORE);
      Y.subVectors(from, mid).normalize();
      Z.copy(pole).addScaledVector(Y, -pole.dot(Y)).negate().normalize();
      X.crossVectors(Y, Z);
      framed(from, SHOULDERS[s]!, b[3 + s * 3]!);
      Y.subVectors(mid, end).normalize();
      Z.crossVectors(X, Y);
      framed(mid, ELBOWS[s]!, b[4 + s * 3]!);
      if (hand.point) {
        Y.set(...hand.point).negate();
        if (local) Y.transformDirection(b[1]!);
        Y.normalize();
      }
      if (hand.palm) {
        X.set(...hand.palm).multiplyScalar(s ? -1 : 1);
        if (local) X.transformDirection(b[1]!);
      }
      X.addScaledVector(Y, -X.dot(Y)).normalize();
      Z.crossVectors(X, Y);
      framed(end, WRISTS[s]!, b[5 + s * 3]!);
    }
    const d = this.data;
    let o = i * TEXELS * 4;
    for (const bone of b) {
      const e = bone.elements;
      for (let r = 0; r < 3; r++) {
        d[o++] = e[r]!;
        d[o++] = e[r + 4]!;
        d[o++] = e[r + 8]!;
        d[o++] = e[r + 12]!;
      }
    }
    m4.compose(
      place.set(x, y, z),
      q4.setFromAxisAngle(UP, yaw),
      scale.setScalar(0.001 * size)
    );
    this.mesh.setMatrixAt(i, m4);
    this.mesh.setColorAt(i, tint.setRGB(tone, tone, tone));
    this.chest.multiplyMatrices(m4, b[1]!);
    this.skull.multiplyMatrices(m4, b[2]!);
    if (held && this.props) {
      X.crossVectors(heldUp, heldAhead).normalize();
      Y.crossVectors(heldAhead, X);
      grip.makeBasis(X, Y, heldAhead).setPosition(heldAt);
      this.props.put(grip.premultiply(m4));
    }
  }

  private carry(held: Held, pose: Pose) {
    const chest = this.bones[1]!;
    heldAt.set(...held.at);
    heldAhead.set(...held.ahead);
    heldUp.set(...(held.up ?? [0, 1, 0]));
    if (held.chest) {
      heldAt.applyMatrix4(chest);
      heldAhead.transformDirection(chest);
      heldUp.transformDirection(chest);
    }
    heldAhead.normalize();
    if (held.grips === false) return;
    X.crossVectors(heldUp, heldAhead).normalize();
    Y.crossVectors(heldAhead, X);
    const [right, left] = pose.hands;
    aux
      .copy(heldAhead)
      .multiplyScalar(0.72)
      .addScaledVector(X, 0.36)
      .addScaledVector(Y, 0.5)
      .normalize();
    right.point = [aux.x, aux.y, aux.z];
    right.palm = [X.x, X.y, X.z];
    mid
      .copy(heldAt)
      .addScaledVector(aux, -0.085)
      .addScaledVector(X, -0.024)
      .addScaledVector(Y, -0.02);
    right.at = [mid.x, mid.y, mid.z];
    aux
      .copy(heldAhead)
      .multiplyScalar(0.5)
      .addScaledVector(X, -0.62)
      .addScaledVector(Y, 0.42)
      .normalize();
    left.point = [aux.x, aux.y, aux.z];
    left.palm = [Y.x, Y.y, Y.z];
    mid
      .copy(heldAt)
      .addScaledVector(heldAhead, 0.33)
      .addScaledVector(aux, -0.085)
      .addScaledVector(Y, -0.045);
    left.at = [mid.x, mid.y, mid.z];
    right.loose = left.loose = true;
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.texture.needsUpdate = this.used > 0;
  }
}

const heldAt = new Vector3();
const heldAhead = new Vector3();
const heldUp = new Vector3();
const grip = new Matrix4();

export class Props {
  readonly mesh: InstancedMesh;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number
  ) {
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        key: "props",
        uniforms: { ...LAMPS },
        fragmentHead: LAMP_HEAD,
        light: LAMP_GLSL,
      }),
      count
    );
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(matrix: Matrix4) {
    if (this.used < this.count) this.mesh.setMatrixAt(this.used++, matrix);
  }

  set(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, size = 1) {
    this.put(
      m4.compose(
        place.set(x, y, z),
        q4.setFromEuler(euler.set(-pitch, yaw, roll, "YXZ")),
        scale.setScalar(0.001 * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export interface Trail {
  spot(s: number): [x: number, z: number];
  height(x: number, z: number): number;
}

export interface Gait {
  stride: number;
  duty: number;
  hold: number;
  lift: number;
  sink: number;
  lean: number;
  bob: number;
  tilt?: number;
}

export const DASH: Gait = {
  stride: 1.9,
  duty: 0.42,
  hold: 0.86,
  lift: 0.24,
  sink: 0.02,
  lean: 0.34,
  bob: 0.035,
};

export const SLOG: Gait = {
  stride: 1.18,
  duty: 0.58,
  hold: 0.8,
  lift: 0.2,
  sink: 0.13,
  lean: 0.42,
  bob: 0.03,
};

export const WALK: Gait = {
  stride: 1.36,
  duty: 0.6,
  hold: 0.94,
  lift: 0.09,
  sink: 0,
  lean: 0.05,
  bob: 0.018,
};

export interface Step {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose: Pose;
  plants: [x: number, z: number, held: number][];
}

export function pace(
  gait: Gait,
  trail: Trail,
  s: number,
  seed = 0,
  size = 1
): Step {
  const [x, z] = trail.spot(s);
  const [ax, az] = trail.spot(s + 0.25);
  const [bx, bz] = trail.spot(s - 0.25);
  const yaw = Math.atan2(ax - bx, az - bz);
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const unit = 1000 / size;
  const here = trail.height(x, z);
  const ahead = trail.height(x + sin * 0.0004, z + cos * 0.0004);
  const slope = (ahead - here) / 0.0004;
  const y = here;
  const plants: Step["plants"] = [];
  const feet = [0, 1].map((k): Foot => {
    const side = k ? 0.1 : -0.1;
    const p = s / gait.stride + k * 0.5 + seed;
    const n = Math.floor(p);
    const f = p - n;
    const plant = (i: number): V3 => {
      const at = (i - k * 0.5 - seed + gait.duty / 2) * gait.stride;
      const [px, pz] = trail.spot(at);
      const wx = px + cos * side * 0.001;
      const wz = pz - sin * side * 0.001;
      return [wx, trail.height(wx, wz), wz];
    };
    const a = plant(n);
    const local = ([wx, wy, wz]: V3): V3 => {
      const dx = (wx - x) * unit;
      const dz = (wz - z) * unit;
      return [dx * cos - dz * sin, (wy - y) * unit, dx * sin + dz * cos];
    };
    if (f < gait.duty) {
      const u = f / gait.duty;
      const sink = gait.sink * ramp(0, 0.5, u);
      const roll = 0.85 * Math.max(0, (u - 0.45) / 0.55) ** 1.6;
      const toe = 0.22 * Math.max(0, 1 - u / 0.2);
      const at = local(a);
      plants.push([a[0], a[2], u]);
      const slip = gait.sink * 0.55 * u;
      return {
        at: [
          at[0],
          at[1] + 0.09 - sink + 0.1 * Math.sin(roll) + 0.02 * toe,
          at[2] - slip + 0.055 * (1 - Math.cos(roll)) + 0.05 * Math.sin(roll),
        ],
        pitch: roll - toe - Math.atan(slope) * (1 - 0.4 * u),
        yaw: k ? 0.1 : -0.1,
      };
    }
    const u = (f - gait.duty) / (1 - gait.duty);
    const e = u * u * (3 - 2 * u);
    const p0 = local(a);
    const p1 = local(plant(n + 1));
    const off = 0.85;
    const lift = Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.9;
    const sunk = gait.sink * (1 - ramp(0, 0.35, u));
    return {
      at: [
        p0[0] + (p1[0] - p0[0]) * e,
        p0[1] +
          (p1[1] - p0[1]) * ramp(0, 0.7, u) +
          0.09 -
          sunk +
          gait.lift * lift +
          0.1 * Math.sin(off) * (1 - ramp(0, 0.4, u)),
        p0[2] -
          gait.sink * 0.55 * (1 - e) +
          (p1[2] - p0[2]) * e +
          0.06 * (1 - ramp(0, 0.4, u)),
      ],
      pitch:
        off * (1 - ramp(0.15, 0.75, u)) -
        0.22 * ramp(0.7, 1, u) -
        Math.atan(slope) * u,
      yaw: k ? 0.08 : -0.08,
    };
  }) as [Foot, Foot];
  const beat = Math.PI * 2 * (s / gait.stride + seed);
  const swing = Math.sin(beat + (0.5 - gait.duty / 2) * Math.PI * 2);
  const low = Math.min(feet[0].at[1], feet[1].at[1]);
  const lean = gait.lean + Math.max(0, slope) * 0.42;
  const high = 1.0 * gait.hold + 0.5 * Math.min(0.1, low - 0.09);
  return {
    x,
    y,
    z,
    yaw,
    plants,
    pose: {
      root: [
        0.02 * Math.sin(beat),
        high +
          Math.max(-0.1, slope * 0.05) +
          gait.bob * Math.cos(beat * 2 + 0.6),
        -0.1 * lean,
      ],
      turn: [lean * 0.35, 0.09 * swing, 0.03 * Math.sin(beat)],
      bend: [lean * 0.75, -0.16 * swing, 0],
      head: [-lean * 0.8, 0.05 * Math.sin(s * 0.7 + seed * 9), 0],
      feet,
      hands: [
        {
          at: [-0.22, 0.98, 0.04 + 0.24 * swing],
          elbow: [-0.3, 0, -1],
        },
        {
          at: [0.22, 0.98, 0.04 - 0.24 * swing],
          elbow: [0.3, 0, -1],
        },
      ],
      chest: true,
    },
  };
}

export function portArms(step: Step, t = 0, seed = 0): Step {
  step.pose.held = {
    at: [-0.135, 1.13, 0.2],
    ahead: [0.78, 0.62 + 0.05 * Math.sin(t * 5 + seed), 0.3],
    up: [-0.5, 0.75, 0.45],
    chest: true,
  };
  return step;
}

export function standing(t: number, seed = 0, wide = 0.12): Pose {
  const breath = Math.sin(t * 1.5 + seed * 2.7);
  const shift = Math.sin(t * 0.47 + seed * 1.9);
  return {
    root: [0.02 * shift, 0.985 + 0.004 * breath, 0],
    turn: [0.02, 0.05 * shift, 0],
    bend: [0.03 + 0.012 * breath, 0.05 * shift, -0.02 * shift],
    head: [0.02, 0.3 * Math.sin(t * 0.33 + seed * 3.7), 0],
    feet: [
      { at: [-wide, 0.09, -0.04], yaw: -0.25 },
      { at: [wide, 0.09, 0.07], yaw: 0.2 },
    ],
    hands: [
      { at: [-0.26, 0.86, 0.05], elbow: [-0.4, 0, -1] },
      { at: [0.26, 0.86, 0.05], elbow: [0.4, 0, -1] },
    ],
    chest: true,
  };
}

export function prone(t: number, seed = 0, aimed = 1): Pose {
  const breath = Math.sin(t * 1.7 + seed * 2.1);
  const r = noise(seed * 3.1);
  return {
    root: [0, 0.16, -0.25],
    turn: [1.5, 0, 0],
    bend: [-0.42 * aimed + 0.01 * breath, 0.05 * (r - 0.5), 0],
    head: [-0.75 * aimed - 0.1, 0.2 * Math.sin(t * 0.7 + seed), 0],
    feet: [
      {
        at: [-0.24 - 0.1 * r, 0.1, -1.06 + 0.12 * r],
        pitch: 1.35,
        knee: [-1, 0.1, 0.1],
      },
      { at: [0.22 + 0.1 * r, 0.1, -1.08], pitch: 1.35, knee: [1, 0.1, 0.1] },
    ],
    hands: [
      { at: [-0.2, 0.2, 0.42], elbow: [-1, -0.4, 0], loose: true },
      { at: [0.16, 0.2, 0.5], elbow: [1, -0.4, 0], loose: true },
    ],
    held: { at: [-0.1, 0.26, 0.36], ahead: [0.12, 0.05, 1] },
  };
}

export function crouched(t: number, seed = 0): Pose {
  const breath = Math.sin(t * 1.9 + seed * 2.1);
  return {
    root: [0, 0.5, -0.12],
    turn: [0.35, 0, 0],
    bend: [0.35 + 0.015 * breath, 0.08, 0],
    head: [-0.5, 0.45 * Math.sin(t * 0.6 + seed * 3), 0],
    feet: [
      { at: [-0.14, 0.13, -0.34], pitch: 0.75 },
      { at: [0.15, 0.09, 0.24], pitch: 0 },
    ],
    hands: [{ at: [-0.2, 0.9, 0.3] }, { at: [0.2, 0.9, 0.3] }],
    chest: true,
    held: { at: [-0.12, 1.12, 0.24], ahead: [0.35, 0.3, 0.9], chest: true },
  };
}
