import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { noise } from "./shots";
import type { CineStage } from "./stage";

export class Rain {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly uniforms = {
    uT: { value: 0 },
    uBox: { value: 0.03 },
    uAmount: { value: 1 },
    uLit: { value: new Color(0.2, 0.22, 0.26) },
    uSlant: { value: new Vector3(0.3, 0, 0.16) },
    uSkip: { value: new Vector3(0, -10, 0) },
  };

  constructor(stage: CineStage, count = 5200) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      "corner",
      new BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2)
    );
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(12), 3)
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = noise(i * 1.618);
    geometry.setAttribute("aSeed", new InstancedBufferAttribute(seed, 4));
    geometry.instanceCount = count;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: /* glsl */ `
in vec2 corner;
in vec4 aSeed;
uniform float uT;
uniform float uBox;
uniform vec3 uSlant;
uniform vec3 uSkip;
out float vFade;
void main() {
  vec3 cell = aSeed.xyz;
  float speed = 0.0085 + 0.002 * aSeed.w;
  cell.y -= uT * speed / uBox;
  cell.xz += uSlant.xz * uT * speed / uBox;
  vec3 base = cameraPosition / uBox;
  vec3 p = (fract(cell - base) + base - 0.5) * uBox;
  vec3 fall = normalize(vec3(uSlant.x, -1.0, uSlant.z));
  vec3 view = normalize(p - cameraPosition);
  vec3 side = normalize(cross(fall, view));
  float d = length(p - cameraPosition);
  float wide = max(0.0000011, d * 0.00042);
  vec3 q = p + side * corner.x * wide - fall * corner.y * speed * 0.052;
  vFade = smoothstep(0.0003, 0.0016, d) * smoothstep(uBox * 0.5, uBox * 0.3, d) * min(1.0, 0.0000022 / wide + 0.35);
  if (uSkip.y > -1.0 && all(lessThan(abs(p - uSkip), vec3(0.0026, 0.0021, 0.0026)))) vFade = 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
}`,
        fragmentShader: /* glsl */ `
in float vFade;
out vec4 outColor;
uniform vec3 uLit;
uniform float uAmount;
void main() {
  outColor = vec4(uLit * vFade * uAmount, 1.0);
}`,
        uniforms: this.uniforms,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(t: number, amount: number, box: number, lit: number, skip?: Vector3) {
    this.mesh.visible = amount > 0.01;
    this.uniforms.uT.value = t;
    this.uniforms.uAmount.value = amount;
    this.uniforms.uBox.value = box;
    this.uniforms.uLit.value.setRGB(lit * 0.86, lit * 0.94, lit * 1.1);
    if (skip) this.uniforms.uSkip.value.copy(skip);
    else this.uniforms.uSkip.value.set(0, -10, 0);
  }
}

export interface Strike {
  at: number;
  x: number;
  z: number;
  top: number;
  foot: number;
  power?: number;
}

export function flicker(strike: Strike, t: number) {
  const age = t - strike.at;
  if (age < 0 || age > 1.4) return 0;
  const beat = (from: number, k: number) =>
    age < from ? 0 : Math.exp(-(age - from) / k);
  return (
    (strike.power ?? 1) *
    (beat(0, 0.13) + 0.6 * beat(0.42, 0.2)) *
    Math.min(1, age / 0.012 + 0.2)
  );
}

export class Bolts {
  private readonly meshes: Mesh<BufferGeometry, ShaderMaterial>[] = [];

  constructor(
    stage: CineStage,
    private readonly strikes: Strike[]
  ) {
    strikes.forEach((strike, k) => {
      const a: number[] = [];
      const b: number[] = [];
      const side: number[] = [];
      const width: number[] = [];
      const index: number[] = [];
      const walk = (
        from: [number, number, number],
        to: [number, number, number],
        steps: number,
        w: number,
        seed: number,
        depth: number
      ) => {
        let p = from;
        for (let i = 1; i <= steps; i++) {
          const u = i / steps;
          const sway = (c: number) =>
            [2.2, 5.1, 11.7].reduce((sum, rate, o) => {
              const at = u * rate + c * 31.7;
              const cell = Math.floor(at);
              const f = at - cell;
              const a = noise(seed + cell * 3.7 + c * 11.3);
              const b = noise(seed + (cell + 1) * 3.7 + c * 11.3);
              return sum + (a + (b - a) * f - 0.5) * 0.5 ** o;
            }, 0);
          const wander =
            0.34 *
            Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) *
            Math.min(1, 6 * u, 6 * (1 - u));
          const q: [number, number, number] = [0, 1, 2].map(
            (c) =>
              from[c]! +
              (to[c]! - from[c]!) * u +
              (c === 1 ? 0.12 : 1) * (i === steps ? 0 : 1) * sway(c) * wander
          ) as [number, number, number];
          const first = side.length;
          for (const s of [-1, 1]) {
            a.push(...p);
            b.push(...q);
            side.push(s);
            width.push(w);
            a.push(...q);
            b.push(q[0] * 2 - p[0], q[1] * 2 - p[1], q[2] * 2 - p[2]);
            side.push(s);
            width.push(w * 0.96);
          }
          index.push(
            first,
            first + 1,
            first + 2,
            first + 2,
            first + 1,
            first + 3
          );
          if (depth && u < 0.72 && noise(seed * 1.9 + i * 5.1) > 0.8)
            walk(
              q,
              [
                q[0] + (noise(seed + i) - 0.5) * strike.top * 0.42,
                q[1] -
                  (q[1] - strike.foot) * (0.25 + 0.5 * noise(seed + i * 2)),
                q[2] + (noise(seed + i * 3) - 0.5) * strike.top * 0.42,
              ],
              12,
              w * 0.4,
              seed + i * 17,
              depth - 1
            );
          p = q;
        }
      };
      walk(
        [strike.x + 0.3, strike.top, strike.z - 0.2],
        [strike.x, strike.foot, strike.z],
        44,
        1,
        k * 91.7 + 3,
        2
      );
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(a), 3)
      );
      geometry.setAttribute(
        "aNext",
        new BufferAttribute(new Float32Array(b), 3)
      );
      geometry.setAttribute(
        "aSide",
        new BufferAttribute(new Float32Array(side), 1)
      );
      geometry.setAttribute(
        "aWidth",
        new BufferAttribute(new Float32Array(width), 1)
      );
      geometry.setIndex(index);
      const mesh = new Mesh(
        geometry,
        new ShaderMaterial({
          glslVersion: GLSL3,
          uniforms: { uPower: { value: 0 } },
          vertexShader: /* glsl */ `
in vec3 aNext;
in float aSide;
in float aWidth;
out float vSide;
out float vWide;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(position, 1.0);
  vec4 q = projectionMatrix * viewMatrix * vec4(aNext, 1.0);
  vec2 d = normalize(q.xy / q.w - p.xy / p.w + 1e-6);
  p.xy += vec2(-d.y, d.x) * aSide * (0.25 + 0.75 * aWidth) * 0.012 * p.w;
  vSide = aSide;
  vWide = aWidth;
  gl_Position = p;
}`,
          fragmentShader: /* glsl */ `
in float vSide;
in float vWide;
out vec4 outColor;
uniform float uPower;
void main() {
  float core = exp(-vSide * vSide * 22.0);
  float halo = exp(-vSide * vSide * 3.0) * 0.12;
  outColor = vec4((vec3(0.86, 0.9, 1.0) * core * 26.0 + vec3(0.4, 0.45, 1.0) * halo * 6.0) * uPower * (0.25 + 0.75 * vWide), 1.0);
}`,
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          side: 2,
        })
      );
      mesh.frustumCulled = false;
      mesh.visible = false;
      stage.scene.add(mesh);
      this.meshes.push(mesh);
    });
  }

  update(t: number) {
    let best = 0;
    let which = -1;
    this.strikes.forEach((strike, i) => {
      const power = flicker(strike, t);
      const mesh = this.meshes[i]!;
      mesh.visible = power > 0.01;
      mesh.material.uniforms.uPower!.value = Math.min(1.2, power);
      if (power > best) {
        best = power;
        which = i;
      }
    });
    return { power: best, strike: this.strikes[which] };
  }
}

export class Stars {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly uniforms = { uGlow: { value: 1 } };

  constructor(stage: CineStage, count = 1500) {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute(
      "corner",
      new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)
    );
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(12), 3)
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const place = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const y = 0.03 + noise(i * 2.3) * 0.96;
      const a = noise(i * 5.9) * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      place.set(
        [Math.cos(a) * r, y, Math.sin(a) * r, noise(i * 7.1) ** 7 + 0.06],
        i * 4
      );
    }
    geometry.setAttribute("aPlace", new InstancedBufferAttribute(place, 4));
    geometry.instanceCount = count;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
in vec2 corner;
in vec4 aPlace;
out vec2 vAt;
out float vPower;
void main() {
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * aPlace.xyz, 1.0);
  float size = 0.0016 + 0.0022 * aPlace.w;
  p.xy += corner * vec2(size * projectionMatrix[0][0] / projectionMatrix[1][1], size) * p.w;
  p.z = p.w * 0.999999;
  vAt = corner;
  vPower = aPlace.w * smoothstep(0.02, 0.3, aPlace.y);
  gl_Position = p;
}`,
        fragmentShader: /* glsl */ `
in vec2 vAt;
in float vPower;
out vec4 outColor;
uniform float uGlow;
void main() {
  outColor = vec4(vec3(0.85, 0.92, 1.0) * exp(-dot(vAt, vAt) * 4.0) * vPower * uGlow, 1.0);
}`,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -900;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(glow: number) {
    this.mesh.visible = glow > 0.005;
    this.uniforms.uGlow.value = glow;
  }
}

export class Beam {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly uniforms = {
    uPower: { value: 1 },
    uT: { value: 0 },
    uWetAir: { value: 0 },
  };

  constructor(stage: CineStage, from: Vector3, to: Vector3, wide: number) {
    const length = from.distanceTo(to) * 1.03;
    const geometry = new ConeGeometry(1, 1, 40, 1, true)
      .translate(0, -0.5, 0)
      .rotateX(-Math.PI / 2);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        glslVersion: GLSL3,
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
out float vAlong;
out vec3 vAt;
out vec3 vNormalView;
out vec3 vView;
void main() {
  vAlong = position.z;
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vView = normalize(-p.xyz);
  gl_Position = projectionMatrix * p;
}`,
        fragmentShader: /* glsl */ `
in float vAlong;
in vec3 vAt;
in vec3 vNormalView;
in vec3 vView;
out vec4 outColor;
uniform float uPower;
uniform float uT;
uniform float uWetAir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  float edge = pow(abs(dot(normalize(vNormalView), normalize(vView))), 2.2);
  float along = 0.16 / (0.16 + vAlong) * smoothstep(1.0, 0.93, vAlong);
  vec2 cell = vec2((vAt.x - vAt.z) * 2600.0 + vAt.y * 700.0, vAt.y * 190.0 + uT * 1.7);
  cell.y += hash(vec2(floor(cell.x), 3.0)) * 7.0;
  float drop = step(0.72, hash(floor(cell))) * smoothstep(0.5, 0.1, abs(fract(cell.x) - 0.5));
  along *= 1.0 + uWetAir * (drop * 2.4 - 0.35);
  outColor = vec4(vec3(0.82, 0.92, 1.0) * edge * along * uPower, 1.0);
}`,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: 2,
      })
    );
    this.mesh.position.copy(from);
    this.mesh.lookAt(to);
    this.mesh.scale.set(wide * 1.6, wide * 1.6, length);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
  }

  update(t: number, power: number, wet: number) {
    this.mesh.visible = power > 0.002;
    this.uniforms.uPower.value = power;
    this.uniforms.uT.value = t;
    this.uniforms.uWetAir.value = wet;
  }
}
