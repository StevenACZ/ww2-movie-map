import {
  AddEquation,
  BufferAttribute,
  CustomBlending,
  DoubleSide,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
} from "three";
import { ENV_GLSL } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";

type Spot = readonly [x: number, y: number, z: number];

const LENS_GLSL = /* glsl */ `
uniform sampler2D tDepth;
uniform vec2 uClip;
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}`;

export function ribbon(rows: number) {
  const geometry = new InstancedBufferGeometry();
  const corner: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) corner.push(-1, j / rows, 1, j / rows);
  for (let j = 0; j < rows; j++) {
    const a = j * 2;
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  geometry.setAttribute(
    "corner",
    new BufferAttribute(new Float32Array(corner), 2)
  );
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array((rows + 1) * 6), 3)
  );
  geometry.setIndex(index);
  return geometry;
}

const streakVertex = /* glsl */ `
in vec2 corner;
in vec4 aTail;
in vec4 aHead;
in vec4 aTint;
uniform vec2 uView;
uniform vec2 uClip;
out vec2 vAt;
out vec4 vTint;
out vec3 vWorld;
void main() {
  vec3 a = (viewMatrix * vec4(aTail.xyz, 1.0)).xyz;
  vec3 b = (viewMatrix * vec4(aHead.xyz, 1.0)).xyz;
  float wall = -uClip.x * 1.5;
  vAt = corner;
  vTint = aTint;
  if (a.z > wall && b.z > wall) {
    vWorld = vec3(0.0);
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  if (a.z > wall) a = mix(b, a, (wall - b.z) / (a.z - b.z));
  else if (b.z > wall) b = mix(a, b, (wall - a.z) / (b.z - a.z));
  vec2 flat2 = b.xy / -b.z - a.xy / -a.z;
  float span = length(flat2);
  vec2 dir = span > 1e-6 ? flat2 / span : vec2(1.0, 0.0);
  vec3 mid = mix(a, b, corner.y);
  float px = -mid.z * 2.0 / (projectionMatrix[1][1] * uView.y);
  float wide = max(aTail.w, px * 1.3);
  vTint.a *= clamp(aTail.w / wide, 0.0, 1.0) * 0.75 + 0.25;
  mid.xy += vec2(-dir.y, dir.x) * corner.x * wide + dir * (corner.y * 2.0 - 1.0) * wide;
  vWorld = (inverse(viewMatrix) * vec4(mid, 1.0)).xyz;
  gl_Position = projectionMatrix * vec4(mid, 1.0);
}
`;

const streakFragment = /* glsl */ `
in vec2 vAt;
in vec4 vTint;
in vec3 vWorld;
out vec4 outColor;
uniform vec2 uView;
${LENS_GLSL}
${ENV_GLSL}
void main() {
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  if (scene < linear(gl_FragCoord.z)) discard;
  float x2 = vAt.x * vAt.x;
  float body = exp(-x2 * 4.5) - 0.011;
  float along = pow(vAt.y, 1.6) * smoothstep(1.0, 0.94, vAt.y);
  float core = exp(-x2 * 22.0) * along;
  vec3 c = vTint.rgb * body * along + vec3(1.0, 0.9, 0.74) * core * 0.7;
  c *= max(vTint.a, 0.0);
  outColor = vec4(max(cineAerial(c, vWorld, cameraPosition) - cineAerial(vec3(0.0), vWorld, cameraPosition), 0.0), 0.0);
}
`;

export class Streaks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly data: Float32Array[];
  private used = 0;

  constructor(
    stage: CineStage,
    readonly capacity = 400
  ) {
    const geometry = ribbon(1);
    this.data = ["aTail", "aHead", "aTint"].map((name) => {
      const data = new Float32Array(capacity * 4);
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(data, 4).setUsage(35048)
      );
      return data;
    });
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: streakVertex,
        fragmentShader: streakFragment,
        uniforms: { ...stage.env, ...stage.lens },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    stage.after.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    tail: Spot,
    head: Spot,
    wide: number,
    [r, g, b]: Spot = [1, 0.5, 0.16],
    power = 6
  ) {
    if (this.used >= this.capacity) return;
    const o = this.used++ * 4;
    this.data[0]!.set([...tail, wide], o);
    this.data[1]!.set([...head, 0], o);
    this.data[2]!.set([r, g, b, power], o);
  }

  end() {
    const geometry = this.mesh.geometry;
    geometry.instanceCount = this.used;
    this.mesh.visible = this.used > 0;
    for (const name of ["aTail", "aHead", "aTint"]) {
      const attribute = geometry.getAttribute(name) as InstancedBufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.used * 4);
      attribute.needsUpdate = this.used > 0;
    }
  }
}

export interface Tracer {
  at: number;
  from: Spot;
  to: Spot;
  speed: number;
  wide?: number;
  tint?: Spot;
  drag?: Spot;
}

export function tracers(streaks: Streaks, list: readonly Tracer[], t: number) {
  for (const { at, from, to, speed, wide = 0.00009, tint, drag } of list) {
    const age = t - at;
    if (age < 0) continue;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const long = Math.hypot(dx, dy, dz);
    const run = age * speed;
    if (run - speed * 0.045 > long) continue;
    const a = Math.max(0, run - speed * 0.045) / long;
    const b = Math.min(1, run / long);
    const s = drag ? age : 0;
    const [ox, oy, oz] = drag ?? [0, 0, 0];
    streaks.put(
      [
        from[0] + dx * a + ox * s,
        from[1] + dy * a + oy * s,
        from[2] + dz * a + oz * s,
      ],
      [
        from[0] + dx * b + ox * s,
        from[1] + dy * b + oy * s,
        from[2] + dz * b + oz * s,
      ],
      wide,
      tint
    );
  }
}

const trailVertex = /* glsl */ `
in vec2 corner;
in vec4 aFrom;
in vec4 aAim;
uniform vec2 uMotor;
uniform vec3 uBreeze;
out vec3 vWorld;
out vec4 vSmoke;
void main() {
  float age = aFrom.w;
  float burn = min(age, uMotor.y);
  float reach = 0.5 * uMotor.x * burn * burn;
  float s = reach * corner.y;
  float since = age - sqrt(2.0 * s / uMotor.x);
  float puff = 1.0 - exp(-since * 1.1);
  vec3 mid = aFrom.xyz + aAim.xyz * s + uBreeze * since * puff;
  mid.y += 0.0005 * puff * sin(s * 420.0 + aAim.w * 40.0);
  mid.x += 0.0004 * puff * sin(s * 310.0 + aAim.w * 70.0);
  vec3 view = normalize(cameraPosition - mid);
  vec3 side = cross(aAim.xyz, view);
  side /= max(length(side), 0.05);
  float wide = 0.00022 + 0.0019 * puff;
  vWorld = mid + side * corner.x * wide;
  vSmoke = vec4(corner.x, s, since, aAim.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const trailFragment = /* glsl */ `
in vec3 vWorld;
in vec4 vSmoke;
out vec4 outColor;
uniform vec2 uView;
uniform vec3 uTone;
${LENS_GLSL}
${ENV_GLSL}
void main() {
  float own = linear(gl_FragCoord.z);
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  float soft = smoothstep(0.0, 0.0012, scene - own);
  float since = vSmoke.z;
  vec3 u = vec3(vSmoke.y * 21.0 + vSmoke.w * 7.0, vSmoke.x * 0.16 + vSmoke.w * 3.0, since * 0.07 + vSmoke.w);
  vec4 n = textureLod(tNoise, u, 0.0);
  vec4 m = textureLod(tNoise, u * vec3(3.1, 2.4, 1.6), 0.0);
  float body = 1.0 - vSmoke.x * vSmoke.x;
  float dens = smoothstep(0.05, 0.75, body * 1.05 + (n.r * 0.7 + m.r * 0.45 - 0.62) * 1.5 - 0.12);
  float a = dens * soft * smoothstep(0.0, 0.03, since) * exp(-since * 0.42) * 0.62;
  if (a < 0.004) discard;
  vec3 light = uSunColor * 0.2 * (0.5 + 0.5 * m.r) + uZenith * 0.5 + uHorizon * 0.42;
  vec3 c = uTone * light * (0.72 + 0.5 * m.r);
  c += vec3(1.0, 0.36, 0.09) * 1.8 * exp(-since * 13.0);
  c = cineAerial(c, vWorld, cameraPosition);
  outColor = vec4(c * a, a);
}
`;

export class Trails {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly from: Float32Array;
  private readonly aim: Float32Array;
  private used = 0;

  constructor(
    stage: CineStage,
    readonly capacity: number,
    thrust: number,
    burnout: number,
    breeze: Spot = [0.0006, 0.0005, -0.0004]
  ) {
    const geometry = ribbon(26);
    this.from = new Float32Array(capacity * 4);
    this.aim = new Float32Array(capacity * 4);
    geometry.setAttribute(
      "aFrom",
      new InstancedBufferAttribute(this.from, 4).setUsage(35048)
    );
    geometry.setAttribute(
      "aAim",
      new InstancedBufferAttribute(this.aim, 4).setUsage(35048)
    );
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: {
          ...stage.env,
          ...stage.lens,
          uMotor: { value: [thrust, burnout] },
          uBreeze: { value: breeze },
          uTone: { value: [0.78, 0.76, 0.74] },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    stage.after.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(from: Spot, aim: Spot, age: number) {
    if (this.used >= this.capacity || age <= 0.02) return;
    const o = this.used * 4;
    const long = Math.hypot(...aim);
    this.from.set([...from, age], o);
    this.aim.set(
      [aim[0] / long, aim[1] / long, aim[2] / long, noise(this.used * 1.7)],
      o
    );
    this.used++;
  }

  end() {
    const geometry = this.mesh.geometry;
    geometry.instanceCount = this.used;
    this.mesh.visible = this.used > 0;
    for (const name of ["aFrom", "aAim"])
      geometry.getAttribute(name).needsUpdate = this.used > 0;
  }
}
