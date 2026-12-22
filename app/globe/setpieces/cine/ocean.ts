import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshLambertMaterial,
  Vector2,
  Vector4,
} from "three";
import { lit } from "./env";
import type { CineStage } from "./stage";
import { type Mirror, MIRROR_GLSL } from "./mirror";
import { RIPPLE_GLSL, WASH_GLSL, type Wash } from "./wash";

const GRAVITY = 0.00981;
const LENGTHS = [0.152, 0.094, 0.061, 0.037, 0.0235, 0.0142, 0.0088];
const TURNS = [0.1, -0.32, 0.46, -0.62, 0.78, -0.2, 1.05];
const SHARE = [0.5, 0.42, 0.3, 0.2, 0.13, 0.08, 0.05];
const N = LENGTHS.length;

export interface SeaLook {
  deep: number;
  crest: number;
  height: number;
  wind: number;
  foam: number;
  surf?: string;
}

const WAVE_GLSL = /* glsl */ `
uniform vec4 uWave[${N}];
uniform vec2 uBeat[${N}];
uniform float uGather;
vec3 seaSwell(vec2 p, float gap, out vec3 slope) {
  vec3 move = vec3(0.0);
  slope = vec3(0.0);
  for (int i = 0; i < ${N}; i++) {
    vec4 w = uWave[i];
    float keep = smoothstep(0.42, 0.16, gap * w.z / 6.2832);
    if (keep <= 0.0) continue;
    float a = w.w * keep;
    float phase = w.z * dot(w.xy, p) - uBeat[i].x + uBeat[i].y;
    float s = sin(phase);
    float c = cos(phase);
    move += vec3(w.x * a * uGather * c, a * s, w.y * a * uGather * c);
    slope.xy += w.xy * w.z * a * c;
    slope.z += w.z * a * uGather * s;
  }
  return move;
}
`;

function grid(rings: number, sides: number, inner: number, outer: number) {
  const position = new Float32Array((rings * sides + 1) * 3);
  const index: number[] = [];
  for (let i = 0; i < rings; i++) {
    const r = inner * (outer / inner) ** (i / (rings - 1));
    for (let j = 0; j < sides; j++) {
      const a = ((j + (i % 2) * 0.5) / sides) * Math.PI * 2;
      const k = (i * sides + j) * 3;
      position[k] = Math.cos(a) * r;
      position[k + 2] = Math.sin(a) * r;
      const next = (j + 1) % sides;
      const a0 = i * sides + j;
      const a1 = i * sides + next;
      if (i === 0) index.push(rings * sides, a1, a0);
      if (i === rings - 1) continue;
      const b0 = a0 + sides;
      const b1 = a1 + sides;
      if (i % 2) index.push(a0, a1, b1, a0, b1, b0);
      else index.push(a0, a1, b0, a1, b1, b0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute(
    "normal",
    new BufferAttribute(
      new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3
    )
  );
  geometry.setIndex(index);
  return geometry;
}

export class Ocean {
  readonly mesh: Mesh;
  readonly uniforms;
  private readonly waves: {
    dx: number;
    dz: number;
    k: number;
    a: number;
    w: number;
    p: number;
  }[];
  private clock = 0;

  constructor(
    private readonly stage: CineStage,
    wash: Wash,
    mirror: Mirror,
    look: SeaLook
  ) {
    const wind = (look.wind * Math.PI) / 180;
    const total = SHARE.reduce((sum, v) => sum + v * v, 0);
    const unit = look.height / 1000 / 4 / Math.sqrt(total / 2);
    this.waves = LENGTHS.map((length, i) => {
      const k = (2 * Math.PI) / length;
      const turn = wind + TURNS[i]!;
      return {
        dx: Math.sin(turn),
        dz: -Math.cos(turn),
        k,
        a: Math.min(SHARE[i]! * unit, 0.055 * length),
        w: Math.sqrt(GRAVITY * k),
        p: i * 2.4,
      };
    });
    this.uniforms = {
      uWave: {
        value: this.waves.map((v) => new Vector4(v.dx, v.dz, v.k, v.a)),
      },
      uBeat: { value: this.waves.map((v) => new Vector2(0, v.p)) },
      uGather: { value: 0.72 },
      uCenter: { value: new Vector2() },
      uSeaDeep: { value: new Color(look.deep) },
      uSeaCrest: { value: new Color(look.crest) },
      uCaps: { value: look.foam },
      uTall: { value: (look.height / 1000) * 0.5 },
      uSurf: { value: 0 },
      uSilt: { value: 1 },
    };
    const surf = look.surf;
    const material = lit(
      stage.env,
      new MeshLambertMaterial({ color: 0xffffff }),
      {
        key: surf ? "ocean-surf" : "ocean",
        uniforms: { ...this.uniforms, ...wash.uniforms, ...mirror.uniforms },
        vertexHead: `varying vec2 vFlat;\nuniform vec2 uCenter;\n${surf ? `precision highp sampler3D;\nuniform sampler3D tNoise;\n${surf}` : ""}\n${WAVE_GLSL}`,
        vertex: /* glsl */ `
{
  float reach = length(position.xz);
  vFlat = position.xz + uCenter;
  vec3 ignore;
  transformed.xz = vFlat;
${
  surf
    ? `  vec4 shoal = surfAt(vFlat, reach * 0.026);
  transformed += seaSwell(vFlat, reach * 0.026 + 0.0004, ignore) * shoal.z;
  transformed.y += shoal.x;`
    : `  transformed += seaSwell(vFlat, reach * 0.026 + 0.0004, ignore);`
}
  transformed.y -= reach * reach / 12742.0;
}`,
        fragmentHead: `varying vec2 vFlat;\nuniform vec3 uSeaDeep;\nuniform vec3 uSeaCrest;\nuniform float uCaps;\nuniform float uTall;\n${WAVE_GLSL}\n${WASH_GLSL}\n${RIPPLE_GLSL}\n${MIRROR_GLSL}\n${surf ?? ""}`,
        light: /* glsl */ `
{
  vec3 toEye = cameraPosition - vCine;
  float away = length(toEye);
  toEye /= away;
  float foot = max(length(dFdx(vFlat)), length(dFdy(vFlat)));
  vec3 slope;
  float gust = textureLod(tNoise, vec3(vFlat * 0.31 + uTime * 0.0012, 0.4), 0.0).b;
  vec4 stray = textureLod(tNoise, vec3(vFlat * 0.93, 0.6), 0.0);
  vec4 group = textureLod(tNoise, vec3(vFlat * 1.9 - uTime * 0.004, 0.1), 0.0);
  float loose = smoothstep(0.12, 0.45, away);
  float aloft = smoothstep(0.22, 1.0, cameraPosition.y);
  vec3 move = seaSwell(vFlat + (stray.ba - 0.5) * 0.045 * loose, foot * 0.5, slope);
  slope *= mix(1.0, 0.12 + 0.75 * group.b, loose) * (1.0 - 0.82 * aloft);
  ${surf ? "vec4 shoal = surfAt(vFlat, 0.0); slope *= shoal.z; move.y = move.y * shoal.z + shoal.x;" : ""}
  float s1 = smoothstep(0.03, 0.008, foot);
  float s2 = smoothstep(0.006, 0.0015, foot);
  float s3 = smoothstep(0.0014, 0.0003, foot);
  mat2 ta = mat2(0.8, 0.6, -0.6, 0.8);
  mat2 tb = mat2(0.42, -0.91, 0.91, 0.42);
  vec4 broad = textureLod(tNoise, vec3(tb * vFlat * 0.83, 0.2 + uTime * 0.004), 0.0);
  vec2 bent = vFlat + (broad.ba - 0.5) * 0.09;
  float mid = sqrt(max(length(dFdx(vFlat)) * length(dFdy(vFlat)), 1e-14));
  vec4 r0 = textureLod(tNoise, vec3(tb * bent * 5.3 - uTime * 0.013, uTime * 0.03 + rippleSlice(vFlat, 5.3)), rippleLod(5.3, mid));
  vec4 r1 = mix(r0, textureLod(tNoise, vec3(ta * bent * 12.7 + uTime * 0.021, uTime * 0.045 + rippleSlice(vFlat, 12.7)), rippleLod(12.7, mid)), 0.55);
  vec4 r2 = textureLod(tNoise, vec3(tb * bent * 43.0 - uTime * 0.07, uTime * 0.11 + rippleSlice(vFlat, 43.0)), rippleLod(43.0, mid));
  vec4 r3 = textureLod(tNoise, vec3(ta * vFlat * 171.0 + uTime * 0.21, uTime * 0.24 + rippleSlice(vFlat, 171.0)), rippleLod(171.0, mid));
  vec4 r4 = textureLod(tNoise, vec3(tb * vFlat * 610.0 - uTime * 0.5, uTime * 0.4 + rippleSlice(vFlat, 610.0)), rippleLod(610.0, mid));
  vec2 lane = vec2(dot(vFlat, uWave[0].xy), dot(vFlat, vec2(-uWave[0].y, uWave[0].x)));
  vec4 swell = textureLod(tNoise, vec3(lane * vec2(2.3, 0.85) + vec2(-uTime * 0.034, 0.0), uTime * 0.006 + rippleSlice(vFlat, 2.9)), 0.0);
  vec4 chop = textureLod(tNoise, vec3(lane.yx * vec2(2.4, 6.1) + vec2(0.0, -uTime * 0.066), 0.3 + uTime * 0.012 + rippleSlice(vFlat, 3.7)), rippleLod(6.1, foot));
  slope.xy += ((swell.b - 0.5) * 0.13 + (chop.b - 0.5) * 0.2) * loose * (1.0 - 0.45 * aloft) * uWave[0].xy + ((swell.a - 0.5) * 0.05 + (chop.a - 0.5) * 0.08) * loose * vec2(-uWave[0].y, uWave[0].x);
  vec2 heave;
  float churn = washFoam(vFlat, heave);
  vec2 lean = slope.xy + (r1.ba - 0.5) * 0.16 * s1 * (0.4 + gust) + (r2.ba - 0.5) * 0.24 * s2 * (0.3 + gust * 1.2) * rippleKeep(43.0, foot) + (r3.ba - 0.5) * 0.3 * (0.4 + gust) * rippleKeep(171.0, foot) + (r4.ba - 0.5) * 0.26 * rippleKeep(610.0, foot) + heave;
  vec3 wn = normalize(vec3(-lean.x, 1.0 - slope.z * 0.6, -lean.y));
  vec3 bounce = reflect(-toEye, wn);
  float rough = 1.0 - s1 * 0.75;
  bounce.y = abs(bounce.y) + 0.12 + 0.12 * rough;
  bounce = normalize(bounce);
  float facing = max(dot(toEye, wn), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  fres = min(fres, mix(0.46, 0.7, s1));
  fres = mix(fres, 0.3 * smoothstep(0.35, 0.02, toEye.y) + 0.04, 0.45 * smoothstep(0.0004, 0.01, foot));
  vec3 mirror = mirrored(cineSky(bounce), vCine, lean * 0.6);
  float gl = max(dot(bounce, uSunDir), 0.0);
  mirror += uSunColor * (pow(gl, 34.0) * 0.32 * rough + pow(gl, 160.0) * 1.1 + pow(gl, 900.0) * 7.0 * s2) * cineSun;
  mirror += uBurstLight * pow(max(dot(bounce, normalize(uBurstPos - vCine)), 0.0), 40.0) * 0.5;
  vec3 ambient = uZenith * 0.62 + uHorizon * 0.42;
  float high = clamp(move.y / uTall * 0.5 * (1.0 - 0.88 * aloft) + 0.5, 0.0, 1.2);
  float through = pow(max(dot(-toEye, uSunDir), 0.0), 3.0) * 0.8 + 0.2;
  vec3 body = uSeaDeep * (ambient + uSunColor * 0.1 * cineSun) * (0.8 + 0.4 * gust);
  body += uSeaCrest * high * high * (1.0 - facing * 0.55) * (ambient * 0.32 + uSunColor * 0.16 * through * cineSun);
  ${surf ? "body = mix(body, vec3(0.2, 0.185, 0.125) * (ambient * 0.75 + uSunColor * 0.13 * cineSun), shoal.w * 0.7);" : ""}
  float torn = r1.r * 0.42 + r2.r * 0.4 + r3.r * 0.2 + r4.r * 0.1 - 0.6;
  float peak = slope.z + (gust - 0.5) * 0.22;
  float caps = uCaps * smoothstep(0.2, 0.46, peak + torn * 0.42 * max(s1, 0.35));
  float veil = uCaps * 0.22 * smoothstep(0.62, 0.84, r1.g * 0.55 + r2.g * 0.5) * smoothstep(-0.05, 0.25, peak) * s1;
  ${surf ? "churn = max(churn, clamp(smoothstep(0.08, 0.75, shoal.y + (torn + 0.12) * 0.75 * step(0.01, shoal.y)), 0.0, 1.0));" : ""}
  float foam = clamp(max(max(caps, veil), churn), 0.0, 1.0);
  vec3 white = vec3(0.84, 0.88, 0.89) * (ambient * 0.72 + uSunColor * 0.27 * max(dot(wn, uSunDir), 0.0) * cineSun);
  outgoingLight = mix(body + mirror * fres, white, foam * 0.93);
  vec3 bd = uBurstPos - vCine;
  outgoingLight += mix(uSeaDeep, vec3(0.8), foam) * uBurstLight * 0.4 / max(dot(bd, bd), 0.004);
}`,
      }
    );
    this.mesh = new Mesh(
      grid(stage.mobile ? 150 : 210, stage.mobile ? 168 : 256, 0.0012, 140),
      material
    );
    this.mesh.frustumCulled = false;
  }

  update(t: number) {
    this.clock = t;
    this.waves.forEach((wave, i) => {
      this.uniforms.uBeat.value[i]!.x = (wave.w * t) % (Math.PI * 2);
    });
    const eye = this.stage.camera.position;
    this.uniforms.uCenter.value.set(eye.x, eye.z);
  }

  height(x: number, z: number, span = 0) {
    let y = 0;
    for (const { dx, dz, k, a, w, p } of this.waves) {
      const soft = span > 0 ? 1 / (1 + (span * k * 0.35) ** 2) : 1;
      y += a * soft * Math.sin(k * (dx * x + dz * z) - w * this.clock + p);
    }
    return y;
  }

  ride(
    x: number,
    z: number,
    yaw: number,
    length: number,
    beam: number
  ): { y: number; pitch: number; roll: number } {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const h = length * 0.36;
    const b = beam * 0.5;
    const fore = this.height(x + s * h, z + c * h, length * 0.5);
    const aft = this.height(x - s * h, z - c * h, length * 0.5);
    const left = this.height(x + c * b, z - s * b, length * 0.4);
    const right = this.height(x - c * b, z + s * b, length * 0.4);
    return {
      y: (fore + aft + left + right) / 4,
      pitch: Math.atan2(fore - aft, 2 * h),
      roll: Math.atan2(left - right, 2 * b) * 0.35,
    };
  }
}
