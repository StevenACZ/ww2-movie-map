import {
  AddEquation,
  type BufferAttribute,
  CustomBlending,
  DoubleSide,
  GLSL3,
  InstancedBufferAttribute,
  type InstancedBufferGeometry,
  Mesh,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector4,
} from "three";
import { ENV_GLSL, lit } from "./env";
import type { CineStage } from "./stage";
import { ribbon } from "./streaks";

const many = (count: number) =>
  Array.from({ length: count }, () => new Vector4(0, 0, 1, 0));

const HEAD = /* glsl */ `
uniform vec2 uFocus;
uniform float uBase;
uniform float uTall;
uniform vec2 uDrift;
float relief(vec2 p, float fine) {
  vec2 q = p + uDrift * uTime;
  vec4 a = textureLod(tNoise, vec3(q * 0.11, 0.25), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * 0.47, 0.6 + uTime * 0.002), 0.0);
  float h = a.b * 0.62 + a.r * 0.35 + b.r * 0.42;
  if (fine > 0.0) {
    vec4 c = textureLod(tNoise, vec3(q * 2.1, 0.4 + uTime * 0.004), 0.0);
    vec4 d = textureLod(tNoise, vec3(q * 9.0, 0.8 + uTime * 0.01), 0.0);
    h += (c.r * 0.15 + d.r * 0.035) * fine;
  }
  return (h - 0.75) * uTall;
}`;

export class Overcast {
  readonly mesh: Mesh;
  readonly uniforms = {
    uFocus: { value: new Vector2() },
    uBase: { value: 0 },
    uTall: { value: 0.16 },
    uDrift: { value: new Vector2(0.004, 0.002) },
    uPools: { value: many(12) },
    uFires: { value: many(5) },
    uRed: { value: many(6) },
    uGreen: { value: many(4) },
  };

  constructor(stage: CineStage) {
    const geometry = new PlaneGeometry(2, 2, 200, 200).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      const far = Math.max(Math.abs(x), Math.abs(z), 1e-6);
      const reach = (0.5 * far + 45 * far ** 5) / far;
      at.setXYZ(i, x * reach, 0, z * reach);
    }
    this.mesh = new Mesh(
      geometry,
      lit(
        stage.env,
        new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide }),
        {
          key: "overcast",
          uniforms: this.uniforms,
          vertexHead: `precision highp sampler3D;\nuniform sampler3D tNoise;${HEAD}`,
          vertex: /* glsl */ `
transformed.xz += uFocus;
transformed.y = uBase + relief(transformed.xz, 0.0);`,
          fragmentHead: `${HEAD}
uniform vec4 uPools[12];
uniform vec4 uFires[5];
uniform vec4 uRed[6];
uniform vec4 uGreen[4];
float gThin;`,
          color: "diffuseColor.rgb = vec3(0.78, 0.8, 0.84);",
          emissive: /* glsl */ `
{
  vec2 p = vCine.xz;
  float near = length(fwidth(p));
  float fine = smoothstep(0.12, 0.01, near);
  float e = max(near * 0.7, 0.006);
  float h = relief(p, fine);
  vec2 slope = vec2(relief(p + vec2(e, 0.0), fine) - h, relief(p + vec2(0.0, e), fine) - h) / e;
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
  float below = step(cameraPosition.y, uBase - uTall);
  normal = normalize((viewMatrix * vec4(mix(up, -up, below), 0.0)).xyz);
  gThin = mix(clamp(0.62 - h / uTall * 1.15, 0.12, 1.5), 0.75 + h / uTall * 0.7, below);
  vec2 warp = p + slope * 0.05;
  vec3 through = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    if (uPools[i].w <= 0.0) continue;
    vec2 d = (warp - uPools[i].xy) / uPools[i].z;
    float r = dot(d, d);
    through += vec3(0.74, 0.86, 1.0) * uPools[i].w * (exp(-r * 2.2) + 0.16 * exp(-r * 0.22));
  }
  for (int i = 0; i < 5; i++) {
    if (uFires[i].w <= 0.0) continue;
    vec2 d = (warp - uFires[i].xy) / uFires[i].z;
    vec4 wide = textureLod(tNoise, vec3(p * 0.23, float(i) * 0.29), 0.0);
    vec4 city = textureLod(tNoise, vec3(p * 0.62, uTime * 0.012 + float(i) * 0.37), 0.0);
    float edge = dot(d, d) * (0.55 + 1.3 * wide.b);
    float patch_ = smoothstep(0.24, 1.0, city.r * 0.5 + wide.r * 0.34 + city.b * 0.3);
    float flick = 0.86 + 0.24 * textureLod(tNoise, vec3(p * 0.6, uTime * 0.16 + float(i) * 0.37), 0.0).r;
    through += mix(vec3(0.62, 0.17, 0.05), vec3(1.0, 0.46, 0.17), patch_) * uFires[i].w * exp(-edge) * (0.34 + 0.95 * patch_) * flick;
  }
  totalEmissiveRadiance += through * gThin;
  for (int i = 0; i < 6; i++) {
    if (uRed[i].w <= 0.0) continue;
    vec3 to = uRed[i].xyz - vCine;
    float d2 = dot(to, to) + 0.0006;
    totalEmissiveRadiance += vec3(1.0, 0.1, 0.05) * uRed[i].w * (0.15 + 0.85 * max(dot(up, to / sqrt(d2)), 0.0)) / d2;
  }
  for (int i = 0; i < 4; i++) {
    if (uGreen[i].w <= 0.0) continue;
    vec3 to = uGreen[i].xyz - vCine;
    float d2 = dot(to, to) + 0.0006;
    totalEmissiveRadiance += vec3(0.16, 1.0, 0.3) * uGreen[i].w * (0.15 + 0.85 * max(dot(up, to / sqrt(d2)), 0.0)) / d2;
  }
}`,
        }
      )
    );
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  clear() {
    const { uPools, uFires, uRed, uGreen } = this.uniforms;
    for (const list of [uPools, uFires, uRed, uGreen])
      for (const spot of list.value) spot.w = 0;
  }

  update(x: number, z: number) {
    this.uniforms.uFocus.value.set(
      Math.round(x / 0.02) * 0.02,
      Math.round(z / 0.02) * 0.02
    );
  }
}

const vertex = /* glsl */ `
in vec2 corner;
in vec4 aFoot;
in vec4 aTip;
in vec4 aTone;
out vec2 vAt;
out vec4 vTone;
out vec3 vWorld;
void main() {
  vec3 a = aFoot.xyz;
  vec3 b = aTip.xyz;
  vec3 mid = mix(a, b, corner.y);
  vec3 side = normalize(cross(b - a, cameraPosition - mid));
  mid += side * corner.x * mix(aFoot.w, aTip.w, corner.y);
  vAt = corner;
  vTone = aTone;
  vWorld = mid;
  gl_Position = projectionMatrix * viewMatrix * vec4(mid, 1.0);
}
`;

const fragment = /* glsl */ `
in vec2 vAt;
in vec4 vTone;
in vec3 vWorld;
out vec4 outColor;
uniform sampler2D tDepth;
uniform vec2 uView;
uniform vec2 uClip;
${ENV_GLSL}
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  if (scene < linear(gl_FragCoord.z)) discard;
  float x2 = vAt.x * vAt.x;
  float n = textureLod(tNoise, vWorld * vec3(2.3, 1.1, 2.3) + uTime * 0.02, 0.0).r;
  float body = (exp(-x2 * 4.0) - 0.018) * mix(1.0, 0.42, vAt.y) * smoothstep(0.0, 0.02, vAt.y);
  vec3 c = vTone.rgb * body * vTone.a * (0.7 + 0.6 * n);
  outColor = vec4(max(cineAerial(c, vWorld, cameraPosition) - cineAerial(vec3(0.0), vWorld, cameraPosition), 0.0), 0.0);
}
`;

type Spot = readonly [x: number, y: number, z: number];

export class Beams {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly data: Float32Array[];
  private used = 0;

  constructor(
    stage: CineStage,
    readonly capacity = 16
  ) {
    const geometry = ribbon(12);
    this.data = ["aFoot", "aTip", "aTone"].map((name) => {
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
        vertexShader: vertex,
        fragmentShader: fragment,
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
    this.mesh.renderOrder = 4;
    stage.after.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    foot: Spot,
    tip: Spot,
    [from, to]: readonly [number, number],
    power: number,
    tint: Spot = [0.72, 0.85, 1]
  ) {
    if (this.used >= this.capacity || power <= 0) return;
    const o = this.used++ * 4;
    this.data[0]!.set([...foot, from], o);
    this.data[1]!.set([...tip, to], o);
    this.data[2]!.set([...tint, power], o);
  }

  end() {
    const geometry = this.mesh.geometry;
    geometry.instanceCount = this.used;
    this.mesh.visible = this.used > 0;
    for (const name of ["aFoot", "aTip", "aTone"])
      (geometry.getAttribute(name) as InstancedBufferAttribute).needsUpdate =
        true;
  }
}
