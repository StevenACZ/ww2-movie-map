import {
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";

export const FX = {
  smoke: 0,
  flash: 1,
  column: 2,
  ring: 3,
  tracer: 4,
  torpedo: 5,
  flak: 6,
  foam: 7,
  dust: 8,
} as const;

/** Half width of a ship's wake at its end, in lengths of the ship. */
export const WAKE_WIDTH = 0.2;
const PUFFS = 160;
const STRIPS = 72;

const puffVertex = /* glsl */ `
attribute vec4 aFrom;
attribute vec4 aAlong;
attribute vec4 aLife;
uniform float uTime;
uniform vec3 uCam;
varying vec2 vUv;
varying vec3 vInfo;
void main() {
  float age = (uTime - aLife.x) / aLife.y;
  float kind = aLife.z;
  vUv = position.xy;
  vInfo = vec3(age, kind, aLife.w);
  if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 up = normalize(aFrom.xyz);
  float size = aFrom.w;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = aFrom.xyz;
  if (kind == 0.0 || kind == 6.0 || kind == 8.0) {
    float grow = kind == 0.0 ? 0.45 + 1.25 * sqrt(age) : 0.5 + 0.8 * sqrt(age);
    float spin = aLife.w * 6.28;
    vec2 q = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
    p += aAlong.xyz * age * aLife.y + (right * q.x + top * q.y) * size * grow;
    p += normalize(uCam - aFrom.xyz) * size * 0.6;
  } else if (kind == 1.0) {
    p += (right * position.x + top * position.y) * size * (0.6 + 0.7 * age);
    p += normalize(uCam - aFrom.xyz) * size * 0.8;
  } else if (kind == 2.0) {
    float rise = sin(min(1.0, age * 1.25) * 2.2);
    p += right * position.x * size * (0.34 + 0.3 * age) + top * (position.y * 0.5 + 0.45) * size * max(0.05, rise) * 1.5;
    p += normalize(uCam - aFrom.xyz) * size * 0.3;
  } else if (kind == 3.0 || kind == 7.0) {
    vec3 a = normalize(cross(up, vec3(0.0, 1.0, 0.01)));
    vec3 b = cross(up, a);
    float grow = kind == 3.0 ? 0.25 + 1.1 * sqrt(age) : 0.55 + 0.45 * sqrt(age);
    p += (a * position.x + b * position.y) * size * grow;
  } else if (kind == 4.0) {
    vec3 dir = normalize(aAlong.xyz);
    vec3 side = normalize(cross(dir, normalize(uCam - aFrom.xyz)));
    p += aAlong.xyz * age * aLife.y + dir * position.y * size + side * position.x * size * 0.085;
  } else {
    float run = min(1.0, age / aAlong.w);
    float along = (position.y * 0.5 + 0.5) * run;
    vec3 side = normalize(cross(aAlong.xyz, up));
    p = normalize(aFrom.xyz + aAlong.xyz * along) * length(aFrom.xyz) + side * position.x * size;
    vUv.y = (position.y * 0.5 + 0.5);
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const puffFragment = /* glsl */ `
varying vec2 vUv;
varying vec3 vInfo;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1)) + vInfo.z * 17.0) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  float age = vInfo.x;
  float kind = vInfo.y;
  float r = length(vUv);
  vec3 color = vec3(1.0);
  float a = 0.0;
  float glow = 0.0;
  if (kind == 4.0) {
    a = (1.0 - abs(vUv.x)) * smoothstep(-1.0, 0.7, vUv.y) * (1.0 - age * 0.5);
    color = vec3(1.0, 0.84, 0.5);
    glow = 0.85;
  } else if (kind == 5.0) {
    float tail = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.75, 1.0, age));
    a = (1.0 - vUv.x * vUv.x) * mix(0.28, 0.75, vUv.y * vUv.y) * tail;
    color = vec3(0.86, 0.93, 0.92);
  } else {
    if (r > 1.0) discard;
    float n = noise(vUv * 2.6 + vInfo.z * 9.0);
    if (kind == 0.0) {
      a = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.7) * 0.62 * (1.0 - age) * smoothstep(0.0, 0.08, age);
      color = mix(vec3(0.10, 0.095, 0.09), vec3(0.34, 0.33, 0.31), age + n * 0.3);
      float fire = (1.0 - smoothstep(0.0, 0.22, age)) * smoothstep(0.9, 0.1, r);
      color = mix(color, vec3(1.0, 0.52, 0.16), fire);
    } else if (kind == 1.0) {
      a = pow(1.0 - r, 1.6) * (1.0 - age);
      color = mix(vec3(1.0, 0.93, 0.72), vec3(1.0, 0.5, 0.15), smoothstep(0.0, 0.7, r + age * 0.6));
      glow = 0.9;
    } else if (kind == 2.0) {
      a = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.8) * (1.0 - smoothstep(0.45, 1.0, age)) * 0.9;
      color = vec3(0.86, 0.92, 0.92) - n * 0.12;
    } else if (kind == 3.0) {
      a = smoothstep(0.62, 0.86, r) * smoothstep(1.0, 0.88, r) * (1.0 - age) * 0.7;
      color = vec3(0.84, 0.92, 0.92);
    } else if (kind == 6.0) {
      a = smoothstep(1.0, 0.25, r + (n - 0.5) * 0.7) * (1.0 - age) * 0.8;
      float spark = 1.0 - smoothstep(0.0, 0.1, age);
      color = mix(vec3(0.11, 0.105, 0.1), vec3(1.0, 0.72, 0.35), spark);
      glow = spark * 0.7;
    } else if (kind == 8.0) {
      a = smoothstep(1.0, 0.1, r + (n - 0.5) * 0.6) * (1.0 - age) * 0.3;
      color = vec3(0.6, 0.55, 0.44);
    } else {
      a = smoothstep(1.0, 0.3, r + (n - 0.5) * 0.9) * (1.0 - age) * 0.42;
      color = vec3(0.8, 0.9, 0.9);
    }
  }
  gl_FragColor = vec4(color * a, a * (1.0 - glow));
}
`;

const wakeVertex = /* glsl */ `
attribute vec4 aAt;
attribute vec4 aDir;
attribute vec4 aShape;
varying vec2 vUv;
varying vec4 vWake;
void main() {
  vec3 up = normalize(aAt.xyz);
  vec3 side = cross(aDir.xyz, up);
  float s = position.y * aDir.w;
  float k = aShape.x;
  float a = clamp(k * s, -2.4, 2.4);
  vec2 c = abs(k * s) < 0.001 ? vec2(-s, 0.5 * k * s * s) : vec2(-sin(a), 1.0 - cos(a)) / k;
  vec2 across = vec2(sin(a), cos(a));
  float w = aShape.y * (aShape.z > 0.5 ? 1.0 : 0.22 + 0.9 * position.y);
  vec3 p = aAt.xyz + aDir.xyz * (c.x + across.x * position.x * w) + side * (c.y + across.y * position.x * w);
  p = normalize(p) * length(aAt.xyz);
  vUv = vec2(position.x, position.y);
  vWake = vec4(aAt.w, aShape.z, aShape.w, aDir.w / max(aShape.y, 1e-6));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const wakeFragment = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec4 vWake;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  float x = abs(vUv.x);
  float y = vUv.y;
  float a;
  vec3 color = vec3(0.84, 0.92, 0.92);
  if (vWake.y > 0.5) {
    float lines = vWake.y > 1.5 ? smoothstep(0.3, 0.0, abs(x - 0.55)) : smoothstep(0.14, 0.0, abs(x - 0.92));
    a = lines * smoothstep(0.0, 0.08, y) * (1.0 - y) * (1.0 - y) * 0.55;
  } else {
    float stern = 1.0 / (vWake.w * ${WAKE_WIDTH});
    float n = noise(vec2(vUv.x * 4.0 + vWake.z * 9.0, y * vWake.w * 1.6 - uTime * 1.4));
    float arms = smoothstep(0.45, 0.86, x) * smoothstep(1.0, 0.86, x) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.2, 0.85, y));
    float aft = clamp((y - stern) / (1.0 - stern), 0.0, 1.0);
    float wash = smoothstep(0.42, 0.05, x) * smoothstep(stern - 0.1, stern, y) * (1.0 - aft) * (1.0 - aft);
    a = arms * (0.25 + 0.5 * n) + wash * (0.5 + 0.7 * n);
  }
  a *= vWake.x;
  if (a < 0.004) discard;
  gl_FragColor = vec4(color, min(a, 0.9));
}
`;

function instanced(
  positions: number[],
  index: number[],
  attributes: string[],
  capacity: number
) {
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  const buffers = attributes.map((name) => {
    const a = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    a.setUsage(DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  return {
    g,
    buffers: buffers as [
      InstancedBufferAttribute,
      InstancedBufferAttribute,
      InstancedBufferAttribute,
    ],
  };
}

type Strip = ReturnType<typeof instanced> & {
  mesh: Mesh<BufferGeometry, ShaderMaterial>;
  count: number;
};

/** Smoke, splashes, gunfire, and wakes: three draws, animated on the GPU. */
export class EffectLayer {
  readonly group = new Group();
  private readonly puffs = instanced(
    [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
    [0, 1, 2, 0, 2, 3],
    ["aFrom", "aAlong", "aLife"],
    PUFFS
  );
  /** Ship wakes, hidden by the coast, and the trails of planes over it. */
  private readonly strips: Strip[];
  private readonly puffMaterial = new ShaderMaterial({
    vertexShader: puffVertex,
    fragmentShader: puffFragment,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: { uTime: { value: 0 }, uCam: { value: new Vector3() } },
  });
  private readonly wakeMaterial = new ShaderMaterial({
    vertexShader: wakeVertex,
    fragmentShader: wakeFragment,
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: { uTime: { value: 0 } },
  });
  private readonly puffMesh: Mesh<BufferGeometry, ShaderMaterial>;
  private cursor = 0;
  private lastEnd = -1;
  private origin = 0;
  private time = 0;
  private from = PUFFS;
  private to = 0;

  constructor() {
    const positions: number[] = [];
    const index: number[] = [];
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      positions.push(-1, i / steps, 0, 1, i / steps, 0);
      if (i < steps)
        index.push(
          i * 2,
          i * 2 + 1,
          i * 2 + 2,
          i * 2 + 1,
          i * 2 + 3,
          i * 2 + 2
        );
    }
    this.strips = [0.5, 4].map((order) => {
      const strip = instanced(
        positions,
        index,
        ["aAt", "aDir", "aShape"],
        STRIPS
      );
      const mesh = new Mesh(strip.g, this.wakeMaterial);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
      return { ...strip, mesh, count: 0 };
    });
    this.puffs.buffers[2].array.fill(-1);
    this.puffMesh = new Mesh(this.puffs.g, this.puffMaterial);
    this.puffMesh.frustumCulled = false;
    this.puffMesh.renderOrder = 6;
    this.group.add(this.puffMesh);
  }

  begin(time: number, camera: Vector3) {
    if (!this.origin) this.origin = time;
    this.time = time - this.origin;
    for (const strip of this.strips) strip.count = 0;
    this.puffMaterial.uniforms.uTime!.value = this.time;
    this.puffMaterial.uniforms.uCam!.value.copy(camera);
    this.wakeMaterial.uniforms.uTime!.value = this.time % 1000;
  }

  /** `along` is the drift per second, or the whole run of a torpedo. */
  emit(
    kind: number,
    at: Vector3,
    radius: number,
    size: number,
    life: number,
    along?: Vector3,
    delay = 0,
    run = 1
  ) {
    const i = this.cursor++ % PUFFS;
    const [from, dir, times] = this.puffs.buffers;
    from.setXYZW(i, at.x * radius, at.y * radius, at.z * radius, size);
    dir.setXYZW(i, along?.x ?? 0, along?.y ?? 0, along?.z ?? 0, run);
    times.setXYZW(i, this.time + delay, life, kind, (this.cursor * 0.618) % 1);
    this.from = Math.min(this.from, i);
    this.to = Math.max(this.to, i + 1);
    this.lastEnd = Math.max(this.lastEnd, this.time + delay + life);
  }

  /** `kind` 0 is a ship, 1 the vapour of a turn, 2 the trail of a bomber. */
  wake(
    at: Vector3,
    radius: number,
    forward: Vector3,
    length: number,
    width: number,
    bend: number,
    opacity: number,
    kind = 0,
    seed = 0
  ) {
    const strip = this.strips[kind ? 1 : 0]!;
    if (strip.count >= STRIPS || opacity < 0.02) return;
    const i = strip.count++;
    const [where, dir, shape] = strip.buffers;
    where.setXYZW(i, at.x * radius, at.y * radius, at.z * radius, opacity);
    dir.setXYZW(i, forward.x, forward.y, forward.z, length);
    shape.setXYZW(i, bend, width, kind, seed);
  }

  end() {
    for (const { g, mesh, buffers, count } of this.strips) {
      g.instanceCount = count;
      mesh.visible = count > 0;
      if (!count) continue;
      for (const b of buffers) {
        b.clearUpdateRanges();
        b.addUpdateRange(0, count * 4);
        b.needsUpdate = true;
      }
    }
    this.puffMesh.visible = this.lastEnd > this.time;
    if (this.to > this.from) {
      for (const b of this.puffs.buffers) {
        b.clearUpdateRanges();
        b.addUpdateRange(this.from * 4, (this.to - this.from) * 4);
        b.needsUpdate = true;
      }
      this.from = PUFFS;
      this.to = 0;
    }
    this.puffs.g.instanceCount = Math.min(this.cursor, PUFFS);
  }

  clear() {
    this.puffs.buffers[2].array.fill(-1);
    this.puffs.buffers[2].clearUpdateRanges();
    this.puffs.buffers[2].needsUpdate = true;
    this.lastEnd = -1;
  }

  dispose() {
    this.puffs.g.dispose();
    for (const { g } of this.strips) g.dispose();
    this.puffMaterial.dispose();
    this.wakeMaterial.dispose();
  }
}
