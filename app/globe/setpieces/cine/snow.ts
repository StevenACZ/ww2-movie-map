import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { ENV_GLSL, lit } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";

export const LAMPS = {
  uLamps: { value: Array.from({ length: 4 }, () => new Vector4(0, -9, 0, 0)) },
};

export const LAMP_HEAD = "uniform vec4 uLamps[4];";

export const LAMP_GLSL = /* glsl */ `
{
  vec3 up = inverseTransformDirection(normal, viewMatrix);
  for (int i = 0; i < 4; i++) {
    if (uLamps[i].w <= 0.0) continue;
    vec3 to = uLamps[i].xyz - vCine;
    float d2 = dot(to, to) + 0.000002;
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.5, 0.19) * uLamps[i].w * (0.15 + 0.85 * max(dot(up, to / sqrt(d2)), 0.0)) / d2;
  }
}`;

export const FROST_GLSL = /* glsl */ `
{
  float top = inverseTransformDirection(normal, viewMatrix).y;
  float grip = textureLod(tNoise, vCine * 71.0, 0.0).b;
  float drift = textureLod(tNoise, vCine * 9.0, 0.0).r;
  float hold = uFrost * smoothstep(0.34, 0.74, top + (grip - 0.5) * 0.55 + (drift - 0.6) * 0.3);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.78, 0.85), hold);
}`;

export class Yard {
  readonly pen: CanvasRenderingContext2D;

  constructor(
    readonly x: number,
    readonly z: number,
    readonly half: number,
    readonly size = 1024
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    this.pen = canvas.getContext("2d")!;
    const k = size / (2 * half);
    this.pen.fillStyle = "#000";
    this.pen.fillRect(0, 0, size, size);
    this.pen.setTransform(k, 0, 0, k, size / 2 - x * k, size / 2 - z * k);
    this.pen.lineCap = this.pen.lineJoin = "round";
    this.pen.globalCompositeOperation = "lighter";
  }

  ruts(points: [number, number][], width: number, colour: string, blur = 0) {
    const pen = this.pen;
    pen.filter = blur ? `blur(${blur}px)` : "none";
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    points.forEach(([x, z], i) => (i ? pen.lineTo(x, z) : pen.moveTo(x, z)));
    pen.stroke();
    pen.filter = "none";
  }

  spot(x: number, z: number, r: number, colour: string) {
    const pen = this.pen;
    const glow = pen.createRadialGradient(x, z, 0, x, z, r);
    glow.addColorStop(0, colour);
    glow.addColorStop(0.45, colour);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    pen.fillStyle = glow;
    pen.fillRect(x - r, z - r, r * 2, r * 2);
  }

  texture(stage: CineStage) {
    const texture = new CanvasTexture(this.pen.canvas);
    texture.flipY = false;
    texture.anisotropy = 8;
    stage.keep(texture);
    return texture;
  }
}

export class Snowfield {
  readonly mesh: Mesh;
  readonly uniforms;

  constructor(stage: CineStage, first: CanvasTexture) {
    const geometry = new PlaneGeometry(2, 2, 240, 240).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      const far = Math.max(Math.abs(x), Math.abs(z), 1e-6);
      const reach = (0.012 * far + 30 * far ** 6) / far;
      at.setXYZ(i, x * reach, 0, z * reach);
    }
    this.uniforms = {
      tYard: { value: first },
      uYard: { value: new Vector3(0, 0, 1) },
      uFocus: { value: new Vector2() },
      uRoll: { value: 0.004 },
      uGale: { value: new Vector2(1, 0.25).normalize() },
      uBare: { value: 0.18 },
      uBank: { value: new Vector4(0, 0, 0, 0) },
      uBankAt: { value: 0 },
      uThaw: { value: 0 },
      ...LAMPS,
    };
    const height = /* glsl */ `
uniform sampler2D tYard;
uniform vec3 uYard;
uniform vec2 uFocus;
uniform float uRoll;
uniform vec2 uGale;
uniform vec4 uBank;
uniform float uBankAt;
uniform float uBare;
uniform float uThaw;
vec4 yardAt(vec2 p) {
  vec2 uv = (p - uYard.xy) / (2.0 * uYard.z) + 0.5;
  vec2 edge = smoothstep(vec2(0.0), vec2(0.04), uv) * smoothstep(vec2(1.0), vec2(0.96), uv);
  return texture2D(tYard, uv) * edge.x * edge.y;
}
float roll(vec2 p) {
  float d = smoothstep(0.02, 0.5, length(p - uYard.xy));
  float h = uRoll * d * (sin(p.x * 3.1 + 1.0) * sin(p.y * 2.3) + 0.45 * sin(p.x * 7.7 - p.y * 5.1));
  if (uBank.w > 0.0) h -= uBank.w * smoothstep(0.0, uBank.z, dot(p, uBank.xy) - uBankAt);
  return h;
}`;
    const material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      {
        key: "snowfield",
        uniforms: this.uniforms,
        vertexHead: height,
        vertex: /* glsl */ `
transformed.xz += uFocus;
transformed.y += roll(transformed.xz) - 0.0009 * dot(yardAt(transformed.xz).rg, vec2(0.12, 0.5));`,
        fragmentHead: `${height}\nvec4 gYard;\nfloat gNear;\n${LAMP_HEAD}`,
        color: /* glsl */ `
{
  vec2 p = vCine.xz;
  gYard = yardAt(p);
  gNear = length(fwidth(p));
  vec4 n0 = textureLod(tNoise, vec3(p * 0.9, 0.2), 0.0);
  vec4 n1 = textureLod(tNoise, vec3(p * 11.0, 0.6), 0.0);
  vec4 n2 = textureLod(tNoise, vec3(p * 93.0, 0.4), 0.0);
  float k2 = smoothstep(0.004, 0.0008, gNear);
  vec3 snow = vec3(0.74, 0.77, 0.815) * (0.93 + 0.1 * n0.b + 0.05 * (n1.r - 0.5));
  vec3 earth = mix(vec3(0.1, 0.085, 0.07), vec3(0.24, 0.215, 0.19), n1.b * 0.6 + n2.b * 0.4);
  float bare = smoothstep(0.62, 0.86, n1.r * 0.55 + n0.r * 0.35 + 0.2 * n2.r * k2) * uBare;
  float dirt = clamp(gYard.g * 1.25 + bare + gYard.g * (n2.r - 0.6) * 1.6 * k2, 0.0, 1.0);
  vec3 land = mix(snow, snow * vec3(0.74, 0.73, 0.73), gYard.r * (0.75 + 0.5 * (n2.b - 0.5) * k2));
  land = mix(land, earth, dirt);
  if (uThaw > 0.0) {
    vec2 sett = p * 1000.0 / vec2(0.34, 0.22);
    sett.x += 0.5 * floor(mod(sett.y, 2.0));
    vec2 seam = abs(fract(sett) - 0.5);
    float lot = fract(sin(dot(floor(sett), vec2(12.9898, 78.233))) * 43758.5453);
    float show = smoothstep(0.00022, 0.00004, gNear);
    float gap = max(smoothstep(0.4, 0.48, seam.x), smoothstep(0.36, 0.47, seam.y));
    vec3 stone = vec3(0.2, 0.185, 0.165) * mix(1.0, (0.78 + 0.4 * lot) * (1.0 - 0.55 * gap), show);
    vec3 dust = vec3(0.31, 0.275, 0.23) * (0.85 + 0.3 * n2.b);
    vec3 street = mix(stone, dust, smoothstep(0.42, 0.7, n1.r * 0.7 + n2.r * 0.3) * 0.8);
    street = mix(street, vec3(0.62, 0.6, 0.57), smoothstep(0.72, 0.8, n2.g) * 0.35 * k2);
    land = mix(land, street, uThaw);
  }
  land *= 1.0 - 0.8 * gYard.b * (0.7 + 0.6 * n1.b);
  diffuseColor.rgb = land;
}`,
        emissive: /* glsl */ `
{
  vec2 p = vCine.xz;
  vec2 g = uGale;
  vec2 q = vec2(dot(p, g), dot(p, vec2(-g.y, g.x)));
  float k1 = smoothstep(0.012, 0.002, gNear);
  float k2 = smoothstep(0.0016, 0.0003, gNear);
  float k3 = smoothstep(0.0003, 0.00005, gNear);
  vec4 a = textureLod(tNoise, vec3(q * vec2(5.0, 19.0), 0.3), 0.0);
  vec4 b = textureLod(tNoise, vec3(q * vec2(31.0, 88.0), 0.7), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 330.0, 0.1), 0.0);
  float k4 = smoothstep(0.00006, 0.000012, gNear);
  vec4 d = textureLod(tNoise, vec3(p * 1870.0, 0.8), 0.0);
  float rough = 1.0 + 1.6 * gYard.g + 0.8 * gYard.r;
  vec2 tilt = (a.ba - 0.5) * 0.13 * k1 + (b.ba - 0.5) * 0.24 * k2 * rough * (1.0 - 0.45 * k3) + (c.ba - 0.5) * 0.36 * k3 * rough + (d.ba - 0.5) * 0.42 * k4 * rough;
  float e = max(gNear, 0.0006);
  vec4 px = yardAt(p + vec2(e, 0.0));
  vec4 pz = yardAt(p + vec2(0.0, e));
  tilt *= 1.0 - 0.75 * uThaw;
  tilt += clamp(vec2(dot(px.rg - gYard.rg, vec2(0.5, 1.0)), dot(pz.rg - gYard.rg, vec2(0.5, 1.0))) * 0.0007 / e, -0.7, 0.7);
  vec3 up = normalize(vec3(tilt.x, 1.0, tilt.y));
  normal = normalize((viewMatrix * vec4(up, 0.0)).xyz);
}`,
        light: /* glsl */ `
{
  vec3 v = normalize(cameraPosition - vCine);
  float graze = pow(1.0 - max(v.y, 0.0), 3.0);
  float back = pow(max(dot(-v, uSunDir), 0.0), 4.0);
  outgoingLight += uSunColor * diffuseColor.rgb * back * graze * 0.16 * cineSun * (1.0 - gYard.g) * (1.0 - uThaw);
  float spark = textureLod(tNoise, vec3(vCine.xz * 1900.0, dot(v, vec3(9.0))), 0.0).r;
  outgoingLight += uSunColor * smoothstep(0.86, 0.95, spark) * smoothstep(0.00006, 0.00001, gNear) * 0.25 * cineSun * (1.0 - gYard.g) * (1.0 - uThaw);
}
${LAMP_GLSL}`,
      }
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  place(yard: Yard, texture: CanvasTexture, roll = 0.004) {
    this.uniforms.tYard.value = texture;
    this.uniforms.uYard.value.set(yard.x, yard.z, yard.half);
    this.uniforms.uRoll.value = roll;
  }

  update(x: number, z: number) {
    const step = 0.0002;
    this.uniforms.uFocus.value.set(
      Math.round(x / step) * step,
      Math.round(z / step) * step
    );
  }
}

const flakeVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uClock;
uniform float uBox;
uniform vec3 uBlow;
uniform float uSize;
uniform vec2 uView;
uniform float uMany;
varying float vFade;
varying vec3 vAt;
void main() {
  vec3 drift = uBlow * uClock * (0.75 + 0.5 * aSeed.w);
  drift.xz += vec2(sin(uClock * 1.7 + aSeed.w * 40.0), cos(uClock * 1.3 + aSeed.w * 29.0)) * uBox * 0.02;
  vec3 p = mod(aSeed.xyz * uBox + drift - cameraPosition, uBox) - uBox * 0.5 + cameraPosition;
  vAt = p;
  vec4 view = viewMatrix * vec4(p, 1.0);
  float d = -view.z;
  gl_Position = projectionMatrix * view;
  float px = uSize * (0.6 + 0.9 * fract(aSeed.w * 7.7)) * uView.y * projectionMatrix[1][1] * 0.5 / max(d, 1e-6);
  gl_PointSize = clamp(px, 1.0, 26.0);
  vFade = smoothstep(uBox * 0.5, uBox * 0.32, d) * smoothstep(uBox * 0.004, uBox * 0.03, d) * min(px, 1.0) * step(aSeed.w, uMany);
  vFade *= mix(1.0, 0.35, smoothstep(6.0, 24.0, px));
  if (vFade <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const flakeFragment = /* glsl */ `
varying float vFade;
varying vec3 vAt;
uniform float uGlow;
${ENV_GLSL}
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float a = smoothstep(1.0, 0.2, dot(q, q)) * vFade * 0.85;
  if (a < 0.01) discard;
  vec3 c = (uSunColor * 0.26 + uZenith * 0.5 + uHorizon * 0.62) * uGlow;
  gl_FragColor = vec4(cineAerial(c, vAt, cameraPosition), a);
}
`;

export class Snowfall {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms;

  constructor(
    private readonly stage: CineStage,
    count: number
  ) {
    const geometry = new BufferGeometry();
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = noise(i * 1.713 + 3.1);
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(count * 3), 3)
    );
    geometry.setAttribute("aSeed", new BufferAttribute(seed, 4));
    this.uniforms = {
      uClock: { value: 0 },
      uBox: { value: 0.03 },
      uBlow: { value: new Vector3(0.003, -0.0013, 0.001) },
      uSize: { value: 0.000016 },
      uView: { value: stage.size },
      uMany: { value: 1 },
      uGlow: { value: 1 },
    };
    this.points = new Points(
      geometry,
      new ShaderMaterial({
        vertexShader: flakeVertex,
        fragmentShader: flakeFragment,
        uniforms: { ...stage.env, ...this.uniforms },
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
      })
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
    stage.scene.add(this.points);
  }

  set(many: number, box: number, blow: [number, number, number], size: number) {
    this.points.visible = many > 0;
    this.uniforms.uMany.value = many;
    this.uniforms.uBox.value = box;
    this.uniforms.uBlow.value.set(...blow);
    this.uniforms.uSize.value = size;
  }

  update(t: number) {
    this.uniforms.uClock.value = t;
    this.uniforms.uView.value = this.stage.size;
  }
}
