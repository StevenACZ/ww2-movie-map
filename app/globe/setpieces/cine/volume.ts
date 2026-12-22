import {
  Color,
  Matrix4,
  type ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { ENV_GLSL, type Env } from "./env";
import { screenMaterial } from "./screen";

const volumeFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
${ENV_GLSL}
uniform sampler2D tDepth;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uEye;
uniform vec2 uTube;
uniform vec4 uSkirt;
uniform float uRoll;
uniform float uRise;
uniform float uHeat;
uniform float uBall;
uniform vec3 uCapTint;
uniform vec3 uDustTint;
uniform int uSteps;
uniform int uLight;
uniform float uFar;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float hg(float mu, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * mu, 1.5);
}

vec3 ember(float t) {
  vec3 c = mix(vec3(0.32, 0.03, 0.008), vec3(1.0, 0.3, 0.05), smoothstep(0.0, 0.42, t));
  c = mix(c, vec3(1.0, 0.72, 0.34), smoothstep(0.38, 0.75, t));
  return mix(c, vec3(1.0, 0.94, 0.86), smoothstep(0.72, 1.0, t));
}

float mushroom(vec3 p, bool fine, out float heat, out float dust) {
  heat = 0.0;
  dust = 0.0;
  float H = uCap.y;
  float R = uCap.w;
  float k = clamp(p.y / H, 0.0, 1.3);
  vec2 lean = uCap.xz * k * sqrt(k);
  vec3 q = vec3(p.x - lean.x, p.y, p.z - lean.y);
  float rho = length(q.xz);
  vec2 dir = q.xz / max(rho, 1e-4);
  vec2 tube = vec2(rho - uTube.x, (q.y - H) * 1.1);
  float dTube = length(tube) - uTube.y;
  float dDome = length(vec3(q.x, (q.y - H - R * 0.1) * 1.3, q.z)) - R * 0.82;
  float dCap = mix(smin(dTube, dDome, R * 0.3), length(vec3(q.x, q.y - H, q.z)) - R, uBall);
  float spin = uRoll * smoothstep(0.0, 0.95, rho / uTube.x) * smoothstep(3.4, 0.7, length(tube) / uTube.y);
  float cs = cos(spin);
  float sn = sin(spin);
  vec2 turned = vec2(tube.x * cs - tube.y * sn, tube.x * sn + tube.y * cs);
  vec3 rolled = vec3(dir * (uTube.x + turned.x), turned.y).xzy;
  if (dCap < R * 0.5) {
    vec4 n = textureLod(tNoise, rolled * (0.62 / R) + 0.13, 0.0);
    float puff = 0.6 - n.r + (n.b - 0.5) * 0.55;
    if (fine) {
      vec4 m = textureLod(tNoise, rolled * (1.9 / R) + n.a * 0.12, 0.0);
      puff += (0.56 - m.r) * 0.36 * (1.0 - 0.85 * uBall);
      if (R > 0.7) puff += (0.56 - textureLod(tNoise, rolled * (5.3 / R), 0.0).g) * 0.085;
    }
    dCap += R * 0.62 * puff * (1.0 - 0.88 * uBall);
    heat = uHeat * mix(smoothstep(0.76, 0.42, n.r + dTube / uTube.y * 0.2), 1.0, uBall * uBall * 0.75) * (0.86 + 0.28 * n.b);
  }
  float rs = uStem.x * (1.0 + 1.5 * exp(-q.y / max(uStem.x * 1.7, 0.05)));
  rs = mix(rs, uStem.y, smoothstep(H - R * 1.4, H - R * 0.1, q.y));
  float dStem = max(rho - rs, q.y - uStem.z);
  if (dStem < rs) {
    vec3 u = vec3(q.x, q.y * 0.7 - uRise, q.z) / max(uStem.x * 5.2, 0.34);
    vec4 n = textureLod(tNoise, u, 0.0);
    float puff = 0.58 - n.r + (n.b - 0.5) * 0.7;
    if (fine) puff += (0.56 - textureLod(tNoise, u * 3.1 + 0.4, 0.0).r) * 0.4;
    dStem += rs * 1.15 * puff;
  }
  dStem += (1.0 - uStem.w) * 4.0;
  float d = smin(dCap, dStem, R * 0.12);
  dust = smoothstep(-R * 0.1, R * 0.12, dCap - dStem);
  return d;
}

float skirt(vec3 p) {
  if (uSkirt.z <= 0.0) return 0.0;
  float rho = length(p.xz);
  if (rho > uSkirt.x * 1.3 || p.y > uSkirt.y * 2.4) return 0.0;
  float smoke = uSkirt.w;
  vec4 a = textureLod(tNoise, vec3(p.x + 0.7, p.y * 0.5, p.z) * 0.17, 0.0);
  vec4 n = textureLod(tNoise, vec3(p.x, p.y * 1.2 - uRise * 0.4, p.z) * 0.62, 0.0);
  vec4 m = textureLod(tNoise, vec3(p.x, p.y * 1.3 - uRise * 0.7, p.z) * 1.9, 0.0);
  float edge = uSkirt.x * (1.0 + (a.b - 0.5) * (0.12 + 1.5 * smoke) + (n.b - 0.5) * (0.06 + 0.5 * smoke));
  float ring = rho / max(edge, 0.01);
  float wall = smoothstep(0.5, 0.92, ring);
  float top = uSkirt.y * mix(0.3 + 0.8 * wall, 1.7 - 1.35 * smoothstep(0.1, 1.0, ring), smoke) * (0.3 + n.b * 0.9 + (m.r - 0.5) * 0.9);
  float body = smoothstep(top, top * 0.35, p.y) * smoothstep(1.03, mix(0.94, 0.72, smoke), ring);
  return body * smoothstep(0.3, 0.72, n.r * 0.5 + n.b * 0.42 + m.r * 0.22) * uSkirt.z;
}

float solid(vec3 p, bool cloud) {
  float s = 0.0;
  if (uCap.y > 0.0) {
    float a;
    float b;
    s = smoothstep(0.0, uCap.w * 0.12, -mushroom(p, false, a, b)) * 12.0 + skirt(p);
  }
  if (cloud) s += cineCover(p, 0.0) * 7.0;
  return s;
}

void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 far = uInvProj * vec4(ndc, 1.0, 1.0);
  vec3 rd = normalize(mat3(uCamWorld) * (far.xyz / far.w));
  float z = texture(tDepth, vUv).r;
  vec4 hit = uInvProj * vec4(ndc, z * 2.0 - 1.0, 1.0);
  float tScene = z >= 0.999999 ? 1e4 : length(hit.xyz / hit.w);
  vec3 ro = uEye;
  vec3 halo = vec3(0.0);
  if (uHeat > 0.01 && uCap.y > 0.0) {
    vec3 oc = uCap.xyz - ro;
    float along = dot(oc, rd);
    float miss = length(oc - rd * along) / uCap.w;
    float open = step(0.0, along) * smoothstep(-uCap.w, uCap.w * 0.5, tScene - along);
    float warm = uHeat * uHeat * uBall;
    halo = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.8, 0.58), smoothstep(0.5, 1.1, uHeat)) * open * warm
      * (1.5 * exp(-max(miss - 0.82, 0.0) * 7.5) + 0.32 * exp(-max(miss - 0.9, 0.0) * 1.7) + 0.05 / (1.0 + miss * miss * 0.35));
  }
  float m0 = 1e5;
  float m1 = -1e5;
  if (uCap.y > 0.0) {
    float lean = length(uCap.xz);
    float R = max(uCap.w * 1.45 + lean, uSkirt.x * 1.3);
    float a = max(dot(rd.xz, rd.xz), 1e-6);
    float b = dot(ro.xz, rd.xz);
    float c = dot(ro.xz, ro.xz) - R * R;
    float h = b * b - a * c;
    if (h > 0.0) {
      h = sqrt(h);
      m0 = max((-b - h) / a, 0.0);
      m1 = min((-b + h) / a, tScene);
      float top = uCap.y + uCap.w * 1.35;
      float y0 = (0.0 - ro.y) / rd.y;
      float y1 = (top - ro.y) / rd.y;
      m0 = max(m0, min(y0, y1));
      m1 = min(m1, max(y0, y1));
    }
  }
  float s0 = 1e5;
  float s1 = -1e5;
  if (uCover > 0.0 && abs(rd.y) > 1e-4) {
    float a = (uSlab.x - ro.y) / rd.y;
    float b = (uSlab.y - ro.y) / rd.y;
    s0 = max(min(a, b), 0.0);
    s1 = min(min(max(a, b), tScene), uFar);
  }
  if (m1 <= m0) m0 = 1e5;
  if (s1 <= s0) s0 = 1e5;
  float haste = uSteps < 60 && m1 > m0 ? (m1 - m0) / (float(uSteps) * 0.5) : 0.0;
  float pace = m1 > m0 && s1 > s0 ? max(min(s1, m1) - s0, 0.0) / (float(uSteps) * 0.45) : 0.0;
  float t = min(m0, s0);
  float end = max(m1, s1);
  if (t >= end) {
    outColor = vec4(halo, 1.0);
    return;
  }
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float mu = dot(rd, uSunDir);
  float phase = mix(hg(mu, 0.62), hg(mu, -0.18), 0.42);
  float R = uCap.w;
  float fineStep = max(R * 0.036, 0.012);
  float T = 1.0;
  vec3 sum = vec3(0.0);
  float depth = 0.0;
  float weight = 0.0;
  t += jitter * fineStep;
  for (int i = 0; i < 128; i++) {
    if (i >= uSteps || t >= end || T < 0.012) break;
    bool inM = t >= m0 && t < m1;
    bool inS = t >= s0 && t < s1;
    if (!inM && !inS) {
      t = min(t < m0 ? m0 : 1e5, t < s0 ? s0 : 1e5) + jitter * fineStep;
      continue;
    }
    vec3 p = ro + rd * t;
    float stride = 1e3;
    float dens = 0.0;
    float heat = 0.0;
    float dust = 0.0;
    float inside = 0.0;
    if (inM) {
      float d = mushroom(p, true, heat, dust);
      float body = smoothstep(0.0, R * mix(0.075, 0.34, uBall), -d);
      dens = body * mix(16.0, 11.0, dust);
      inside = clamp(-d / (R * 0.3), 0.0, 1.0);
      float low = skirt(p);
      stride = d > 0.0 ? max(d * 0.55, fineStep) : fineStep;
      if (p.y < uSkirt.y * 2.4) stride = min(stride, max(fineStep, max(uSkirt.y * 0.2, low > 0.0 ? 0.0 : haste)));
      dust = mix(dust, 1.0, clamp(low / (dens + low + 1e-3), 0.0, 1.0));
      dens += low;
      heat *= body;
    }
    if (inS) {
      float c = cineCover(p, 0.0);
      if (c > 0.0) {
        float e = textureLod(tNoise, p * 0.52, 0.0).g;
        c = clamp(c - (1.0 - c) * (0.72 - e) * 1.5, 0.0, 1.0);
      }
      float cloud = c * 9.0;
      dust = mix(dust, 0.0, cloud / (cloud + dens + 1e-3));
      dens += cloud;
      stride = min(stride, max(pace, max(0.05, t * 0.012) * (c > 0.0 ? 1.0 : 1.9)));
    }
    if (dens > 0.02) {
      float tau = 0.0;
      float ls = 0.0;
      float unit = inM ? max(R * 0.085, 0.03) : 0.09;
      for (int j = 0; j < 6; j++) {
        if (j >= uLight) break;
        float dl = unit * (1.0 + float(j) * 1.15);
        ls += dl;
        tau += solid(p + uSunDir * (ls - dl * 0.5), inS) * dl;
      }
      float sun = exp(-tau) + 0.3 * exp(-tau * 0.24) + 0.07 * exp(-tau * 0.05);
      float up = inM ? clamp(0.5 + 0.5 * (p.y - uCap.y) / max(R, 0.1), 0.0, 1.0) : clamp((p.y - uSlab.x) / (uSlab.y - uSlab.x), 0.0, 1.0);
      vec3 around = mix(uGround * 0.55, uZenith * 0.7 + uHorizon * 0.42, 0.25 + 0.75 * up) * mix(1.0, 0.42, inside);
      vec3 albedo = mix(uCapTint, uDustTint, dust);
      albedo *= 1.0 - dust * 0.38 * smoothstep(1.4, 0.0, p.y / max(uCap.y * 0.4, 0.4));
      if (inS && !inM) albedo = vec3(0.96);
      vec3 toBurst = uBurstPos - p;
      vec3 glow = uBurstLight * 0.3 / (dot(toBurst, toBurst) + 0.06 + R * R * 2.6 * (1.0 - uBall));
      vec3 light = (uSunColor * 0.3 * phase * sun + around + glow) * albedo;
      float cool = 1.0 - smoothstep(0.55, 1.05, uHeat);
      float limb = mix(1.0, 0.3 + 0.7 * smoothstep(0.0, 0.8, inside), uBall);
      light += ember(clamp(heat * (0.94 - 0.22 * cool), 0.0, 1.0)) * heat * heat * limb * mix(4.2, mix(30.0, 5.0, cool), uBall);
      float a = 1.0 - exp(-dens * stride);
      sum += T * a * light;
      depth += T * a * t;
      weight += T * a;
      T *= 1.0 - a;
    }
    t += stride;
  }
  if (weight > 0.001) {
    vec3 mean = sum / weight;
    vec3 aired = cineAerial(mean, ro + rd * (depth / weight), ro);
    float fade = 1.0 - smoothstep(uFar * 0.55, uFar, depth / weight);
    sum = aired * weight * fade;
    T = mix(1.0, T, fade);
  }
  outColor = vec4(sum + halo * mix(0.35, 1.0, T), T);
}
`;

export class Volume {
  readonly tube = new Vector2(0.1, 0.1);
  readonly skirt = new Vector4(0, 0.1, 0, 0);
  readonly capTint = new Color(0.9, 0.87, 0.84);
  readonly dustTint = new Color(0.44, 0.38, 0.33);
  readonly material: ShaderMaterial;
  private readonly uniforms;

  constructor(private readonly env: Env) {
    this.uniforms = {
      tDepth: { value: null as Texture | null },
      uInvProj: { value: new Matrix4() },
      uCamWorld: { value: new Matrix4() },
      uEye: { value: new Vector3() },
      uTube: { value: this.tube },
      uSkirt: { value: this.skirt },
      uRoll: { value: 0 },
      uRise: { value: 0 },
      uHeat: { value: 0 },
      uBall: { value: 1 },
      uCapTint: { value: this.capTint },
      uDustTint: { value: this.dustTint },
      uSteps: { value: 72 },
      uLight: { value: 5 },
      uFar: { value: 42 },
    };
    this.material = screenMaterial(volumeFragment, {
      ...env,
      ...this.uniforms,
    });
  }

  get active() {
    return this.env.uCap.value.y > 0 || this.env.uCover.value > 0;
  }

  set roll(value: number) {
    this.uniforms.uRoll.value = value;
  }

  set rise(value: number) {
    this.uniforms.uRise.value = value;
  }

  set heat(value: number) {
    this.uniforms.uHeat.value = value;
  }

  set ball(value: number) {
    this.uniforms.uBall.value = value;
  }

  detail(steps: number, light: number) {
    this.uniforms.uSteps.value = steps;
    this.uniforms.uLight.value = light;
  }

  view(inverse: Matrix4, world: Matrix4, eye: Vector3, depth: Texture | null) {
    this.uniforms.uInvProj.value.copy(inverse);
    this.uniforms.uCamWorld.value.copy(world);
    this.uniforms.uEye.value.copy(eye);
    this.uniforms.tDepth.value = depth;
  }

  dispose() {
    this.material.dispose();
  }
}
