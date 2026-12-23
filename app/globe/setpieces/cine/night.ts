import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
} from "three";
import { lit } from "./env";
import { noise } from "./shots";
import { LAMP_GLSL, LAMP_HEAD, LAMPS } from "./snow";
import type { CineStage } from "./stage";

export const EDGE = { x: 0.0245, every: 0.045 };

export class Airfield {
  readonly mesh: Mesh;
  readonly uniforms = {
    uFocus: { value: new Vector2() },
    uGlow: { value: 1 },
    ...LAMPS,
  };

  constructor(stage: CineStage) {
    const geometry = new PlaneGeometry(2, 2, 90, 90).rotateX(-Math.PI / 2);
    const at = geometry.getAttribute("position") as BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i);
      const z = at.getZ(i);
      const far = Math.max(Math.abs(x), Math.abs(z), 1e-6);
      const reach = (0.02 * far + 30 * far ** 6) / far;
      at.setXYZ(i, x * reach, 0, z * reach);
    }
    this.mesh = new Mesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ color: 0xffffff }), {
        key: "airfield",
        uniforms: this.uniforms,
        vertexHead: "uniform vec2 uFocus;",
        vertex: "transformed.xz += uFocus;",
        fragmentHead: `uniform float uGlow;\nfloat gRun;\n${LAMP_HEAD}`,
        color: /* glsl */ `
{
  vec2 p = vCine.xz;
  float near = length(fwidth(p));
  vec4 a = textureLod(tNoise, vec3(p * 1.7, 0.3), 0.0);
  vec4 b = textureLod(tNoise, vec3(p * 37.0, 0.6), 0.0);
  vec4 c = textureLod(tNoise, vec3(p * 410.0, 0.2), 0.0);
  float k = smoothstep(0.0012, 0.0001, near);
  vec3 grass = mix(vec3(0.075, 0.085, 0.04), vec3(0.17, 0.155, 0.085), a.b * 0.5 + b.r * 0.5);
  grass *= 0.75 + 0.55 * mix(0.5, c.r, k);
  float rough = (b.r - 0.5) * 0.0011;
  gRun = smoothstep(0.0234, 0.0231, abs(p.x) + rough);
  vec2 joint = abs(fract(p / vec2(0.0046, 0.0046)) - 0.5);
  float line = max(smoothstep(0.485, 0.497, joint.x), smoothstep(0.485, 0.497, joint.y)) * smoothstep(0.0006, 0.0001, near);
  float rubber = smoothstep(0.0032, 0.0008, abs(abs(p.x) - 0.0036)) * (0.6 + 0.4 * b.b);
  vec3 slab = vec3(0.235, 0.23, 0.215) * (0.78 + 0.4 * b.b) * (0.9 + 0.2 * mix(0.5, c.b, k));
  slab *= (1.0 - 0.5 * line) * (1.0 - 0.32 * rubber);
  diffuseColor.rgb = mix(grass, slab, gRun);
}`,
        emissive: /* glsl */ `
{
  vec2 p = vCine.xz;
  float near = length(fwidth(p));
  vec2 q = vec2(abs(p.x) - ${EDGE.x}, mod(p.y + ${EDGE.every / 2}, ${EDGE.every}) - ${EDGE.every / 2});
  float d2 = dot(q, q) + 0.0000014;
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.68, 0.34) * uGlow * 0.0000042 / d2 * smoothstep(0.012, 0.002, length(q)) * smoothstep(0.02, 0.004, near);
}`,
        light: `
{
  vec3 v = normalize(cameraPosition - vCine);
  float graze = pow(1.0 - max(v.y, 0.0), 5.0);
  float wet = 0.13 * gRun * (0.6 + 0.8 * textureLod(tNoise, vec3(vCine.xz * 9.0, 0.4), 0.0).r);
  outgoingLight += cineSky(vec3(-v.x, max(v.y, 0.02), -v.z)) * graze * wet;
}
${LAMP_GLSL}`,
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

const starVertex = /* glsl */ `
attribute vec2 aStar;
uniform float uClock;
uniform float uShow;
varying float vGlow;
void main() {
  vec3 p = cameraPosition + position * 90.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = 1.3 + 1.5 * aStar.x;
  float twinkle = 0.86 + 0.14 * sin(uClock * (2.0 + aStar.y * 5.0) + aStar.y * 60.0);
  vGlow = uShow * (0.12 + 0.88 * aStar.x) * twinkle * smoothstep(0.02, 0.3, position.y);
}
`;

const starFragment = /* glsl */ `
varying float vGlow;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  gl_FragColor = vec4(vec3(0.8, 0.88, 1.0) * vGlow * smoothstep(1.0, 0.1, dot(q, q)), 1.0);
}
`;

export class Stars {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms = { uClock: { value: 0 }, uShow: { value: 1 } };

  constructor(stage: CineStage, count = 900) {
    const spot = new Float32Array(count * 3);
    const star = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const y = noise(i * 1.71 + 3) ** 0.8;
      const a = noise(i * 2.93 + 7) * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      spot.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
      star.set([noise(i * 5.17 + 1) ** 7, noise(i * 3.3)], i * 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(spot, 3));
    geometry.setAttribute("aStar", new BufferAttribute(star, 2));
    this.points = new Points(
      geometry,
      new ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = -900;
    stage.scene.add(this.points);
  }

  update(t: number, show: number) {
    this.uniforms.uClock.value = t;
    this.uniforms.uShow.value = show;
    this.points.visible = show > 0;
  }
}
