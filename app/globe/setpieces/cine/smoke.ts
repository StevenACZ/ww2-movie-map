import {
  Color,
  DoubleSide,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  Mesh,
  ShaderMaterial,
} from "three";
import { ENV_GLSL, type Env } from "./env";
import type { Lens } from "./stage";
import { noise } from "./shots";

export interface Plume {
  x: number;
  y: number;
  z: number;
  height: number;
  width: number;
  lean?: [number, number];
  density?: number;
  fire?: number;
  from?: number;
}

const vertex = /* glsl */ `
in vec2 corner;
in vec3 aBase;
in vec4 aShape;
in vec4 aMore;
uniform float uClock;
out vec2 vLocal;
out vec4 vMore;
out vec3 vWorld;
out float vGrow;
out float vWide;
out vec2 vMeters;
void main() {
  float age = uClock - aMore.w;
  float grow = 1.0 - exp(-max(age, 0.0) / 14.0);
  float h = aShape.x * grow;
  vec3 axis = vec3(aShape.z, 1.0, aShape.w);
  vec3 mid = aBase + vec3(aShape.z * corner.y * corner.y, corner.y, aShape.w * corner.y * corner.y) * h;
  vec3 view = normalize(cameraPosition - mid);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), vec3(view.x, 0.0, view.z)));
  float w = aShape.y * (0.32 + 1.15 * pow(corner.y, 0.75));
  vWorld = mid + side * corner.x * w * 1.35;
  vWorld.y -= 0.004;
  vLocal = corner;
  vMore = aMore;
  vGrow = grow;
  vWide = aShape.y / max(h, 0.001);
  vMeters = vec2(corner.x * w * 1.35, corner.y * h) / aShape.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const fragment = /* glsl */ `
in vec2 vLocal;
in vec4 vMore;
in vec3 vWorld;
in float vGrow;
in float vWide;
in vec2 vMeters;
out vec4 outColor;
${ENV_GLSL}
uniform sampler2D tDepth;
uniform vec2 uView;
uniform vec2 uClip;
uniform vec3 uSoot;
uniform float uClock;
uniform float uAmount;
float linear(float z) {
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  float x = vLocal.x * 1.35;
  float y = vLocal.y;
  float seed = vMore.z;
  vec3 u = vec3(vMeters.x * 0.3, vMeters.y * 0.2 - uClock * 0.05, seed + uClock * 0.008);
  vec4 n = textureLod(tNoise, u, 0.0);
  vec4 m = textureLod(tNoise, u * 2.7 + n.a * 0.18, 0.0);
  float body = 1.0 - x * x;
  float puff = n.r * 0.72 + m.r * 0.42 - 0.62;
  float d = body * 0.9 + puff * 1.7 - 0.42;
  float alpha = smoothstep(0.0, 0.55, d) * smoothstep(1.0, 0.45, y) * smoothstep(0.0, 0.03, y) * vMore.x * uAmount;
  float scene = linear(texture(tDepth, gl_FragCoord.xy / uView).r);
  float own = linear(gl_FragCoord.z);
  alpha *= smoothstep(0.0, max(0.02, own * 0.01), scene - own);
  if (alpha < 0.004) discard;
  vec3 right = normalize(dFdx(vWorld));
  float side = clamp(x * dot(right, uSunDir) * 1.2 + 0.45 + uSunDir.y * 0.25 + (m.r - 0.55) * 1.2, 0.0, 1.3);
  vec3 lightIn = uSunColor * 0.3 * side * cineSunMask(vWorld) + uZenith * 0.5 + uHorizon * 0.35;
  vec3 color = uSoot * lightIn * (0.65 + 0.7 * m.r);
  float base = exp(-y * 9.0) * vMore.y;
  color += vec3(1.0, 0.28, 0.06) * base * (0.3 + m.r * 1.3) * 1.5;
  vec3 toBurst = uBurstPos - vWorld;
  color += uSoot * uBurstLight * 0.2 / (dot(toBurst, toBurst) + 0.05);
  color = cineAerial(color, vWorld, cameraPosition);
  outColor = vec4(color, alpha);
}
`;

export class Plumes {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly uniforms;

  constructor(env: Env, lens: Lens, list: Plume[], soot = 0x4a453f) {
    const geometry = new InstancedBufferGeometry();
    const rows = 10;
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
    const base = new Float32Array(list.length * 3);
    const shape = new Float32Array(list.length * 4);
    const more = new Float32Array(list.length * 4);
    list.forEach((plume, i) => {
      base.set([plume.x, plume.y, plume.z], i * 3);
      shape.set(
        [plume.height, plume.width, plume.lean?.[0] ?? 0, plume.lean?.[1] ?? 0],
        i * 4
      );
      more.set(
        [
          plume.density ?? 0.8,
          plume.fire ?? 0,
          noise(i * 3.7) * 9,
          plume.from ?? -100,
        ],
        i * 4
      );
    });
    geometry.setAttribute("aBase", new InstancedBufferAttribute(base, 3));
    geometry.setAttribute("aShape", new InstancedBufferAttribute(shape, 4));
    geometry.setAttribute("aMore", new InstancedBufferAttribute(more, 4));
    geometry.instanceCount = list.length;
    this.uniforms = {
      uSoot: { value: new Color(soot) },
      uClock: { value: 0 },
      uAmount: { value: 1 },
    };
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { ...env, ...lens, ...this.uniforms },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
      })
    );
    this.mesh.frustumCulled = false;
  }

  update(clock: number, amount: number) {
    this.uniforms.uClock.value = clock;
    this.uniforms.uAmount.value = amount;
    this.mesh.visible = amount > 0.002;
  }
}
