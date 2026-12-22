import {
  Color,
  DepthTexture,
  DirectionalLight,
  FloatType,
  GLSL3,
  HalfFloatType,
  HemisphereLight,
  LessEqualDepth,
  LinearFilter,
  Matrix4,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  type WebGL3DRenderTarget,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { applyMood, createEnv, ENV_GLSL, type Mood } from "./env";
import { bakeNoise, Screen, screenGeometry, screenMaterial } from "./screen";
import { Volume } from "./volume";

export interface Quality {
  dpr: number;
  volume: number;
  steps: number;
  light: number;
  samples: number;
  shadow: number;
  density: number;
}

export const QUALITY: readonly Quality[] = [
  {
    dpr: 1.5,
    volume: 0.5,
    steps: 84,
    light: 5,
    samples: 4,
    shadow: 2048,
    density: 1,
  },
  {
    dpr: 1.25,
    volume: 0.42,
    steps: 62,
    light: 4,
    samples: 4,
    shadow: 2048,
    density: 0.7,
  },
  {
    dpr: 1,
    volume: 0.36,
    steps: 46,
    light: 3,
    samples: 4,
    shadow: 1024,
    density: 0.45,
  },
  {
    dpr: 0.8,
    volume: 0.32,
    steps: 34,
    light: 2,
    samples: 0,
    shadow: 1024,
    density: 0.3,
  },
];

const BLOOM_LEVELS = 5;

export function createLens() {
  return {
    tDepth: { value: null as Texture | null },
    uView: { value: new Vector2(1, 1) },
    uClip: { value: new Vector2(0.02, 160) },
  };
}

export type Lens = ReturnType<typeof createLens>;

const skyVertex = /* glsl */ `
out vec3 vFar;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
void main() {
  vec4 far = uInvProj * vec4(position.xy, 1.0, 1.0);
  vFar = mat3(uCamWorld) * (far.xyz / far.w);
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const skyFragment = /* glsl */ `
in vec3 vFar;
out vec4 outColor;
${ENV_GLSL}
void main() {
  vec3 d = normalize(vFar);
  float mu = max(dot(d, uSunDir), 0.0);
  vec3 c = cineSky(d) + uSunColor * smoothstep(0.99994, 0.99998, mu) * 14.0;
  vec3 b = normalize(uBurstPos - cameraPosition);
  c += uBurstLight * 0.012 * pow(max(dot(d, b), 0.0), 7.0) / (0.5 + 0.2 * length(uBurstPos - cameraPosition));
  outColor = vec4(c, 1.0);
}
`;

const composeFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tScene;
uniform sampler2D tVolume;
uniform vec2 uTexel;
uniform float uHasVolume;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uEye;
uniform vec3 uBurstPos;
uniform float uShock;
uniform float uRim;
uniform vec2 uBurstUv;
void main() {
  vec2 uv = vUv;
  float gain = 1.0;
  if (uRim > 0.0) {
    vec4 far = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 rd = normalize(mat3(uCamWorld) * (far.xyz / far.w));
    vec3 oc = uEye - uBurstPos;
    float along = dot(oc, rd);
    float miss = length(oc - rd * along);
    float rim = smoothstep(uShock * 0.9, uShock * 0.992, miss) * smoothstep(uShock * 1.006, uShock * 0.996, miss) * step(along, 0.0);
    uv -= normalize(vUv - uBurstUv + 1e-5) * rim * uRim * 0.014;
    gain += rim * uRim * 0.16;
  }
  vec3 color = texture(tScene, uv).rgb * gain;
  if (uHasVolume > 0.5) {
    vec4 v = texture(tVolume, uv) * 0.36;
    v += texture(tVolume, uv + uTexel * vec2(1.0, 0.35)) * 0.16;
    v += texture(tVolume, uv + uTexel * vec2(-1.0, -0.35)) * 0.16;
    v += texture(tVolume, uv + uTexel * vec2(-0.35, 1.0)) * 0.16;
    v += texture(tVolume, uv + uTexel * vec2(0.35, -1.0)) * 0.16;
    color = color * v.a + v.rgb;
  }
  outColor = vec4(min(color, vec3(900.0)), 1.0);
}
`;

const downFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uFirst;
vec3 tap(vec2 o) {
  vec3 c = texture(tMap, vUv + o * uTexel).rgb;
  return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.06) : c;
}
void main() {
  vec3 c = tap(vec2(0.0)) * 0.5;
  c += (tap(vec2(1.0)) + tap(vec2(-1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0))) * 0.125;
  outColor = vec4(c, 1.0);
}
`;

const upFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tMap;
uniform sampler2D tSame;
uniform vec2 uTexel;
void main() {
  vec3 c = texture(tMap, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture(tMap, vUv + uTexel * vec2(1.0, 0.0)).rgb;
  c += texture(tMap, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture(tMap, vUv + uTexel * vec2(0.0, 1.0)).rgb;
  c += (texture(tMap, vUv + uTexel * 0.5).rgb + texture(tMap, vUv - uTexel * 0.5).rgb) * 2.0;
  outColor = vec4(c / 8.0 + texture(tSame, vUv).rgb, 1.0);
}
`;

const finalFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform sampler2D tMap;
uniform sampler2D tBloom;
uniform float uExposure;
uniform float uBloom;
uniform float uFlash;
uniform vec3 uFlashColor;
uniform float uFade;
uniform float uSaturation;
uniform float uContrast;
uniform vec3 uTint;
uniform float uVignette;
uniform float uSeed;
uniform float uAspect;
vec3 contrast(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 c) {
  c = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104) * c;
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  c = contrast(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = l + (pow(max(c * uTint, 0.0), vec3(uContrast)) - l) * uSaturation;
  return mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116) * c;
}
void main() {
  vec3 c = texture(tMap, vUv).rgb + texture(tBloom, vUv).rgb * uBloom;
  c = clamp(agx(c * uExposure), 0.0, 1.0);
  vec2 v = (vUv - 0.5) * vec2(min(uAspect, 1.4), 1.0);
  c *= 1.0 - uVignette * smoothstep(0.18, 0.92, dot(v, v) * 1.7);
  c = mix(c, uFlashColor, uFlash);
  float n = fract(sin(dot(gl_FragCoord.xy + uSeed * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * 0.022 * (1.0 - uFlash);
  outColor = vec4(c, uFade);
}
`;

export class CineStage {
  readonly scene = new Scene();
  readonly after = new Scene();
  readonly camera = new PerspectiveCamera(34, 1, 0.02, 160);
  readonly env = createEnv();
  readonly lens = createLens();
  readonly sun = new DirectionalLight(0xffffff, 1);
  readonly ambient = new HemisphereLight(0xffffff, 0xffffff, 1);
  readonly volume = new Volume(this.env);
  readonly tint = new Color(1, 1, 1);
  readonly flashColor = new Color(1, 0.975, 0.93);
  exposure = 1;
  bloom = 0.03;
  flash = 0;
  rim = 0;
  saturation = 1.26;
  contrast = 1.32;
  vignette = 0.2;
  level: number;
  private readonly screen: Screen;
  private readonly noise: WebGL3DRenderTarget;
  readonly sky: Mesh;
  readonly size = new Vector2();
  before: (() => void) | null = null;
  private readonly skyUniforms;
  private readonly composeUniforms;
  private readonly downUniforms;
  private readonly upUniforms;
  private readonly finalUniforms;
  private readonly composeMaterial: ShaderMaterial;
  private readonly downMaterial: ShaderMaterial;
  private readonly upMaterial: ShaderMaterial;
  private readonly finalMaterial: ShaderMaterial;
  private main: WebGLRenderTarget | null = null;
  private cloud: WebGLRenderTarget | null = null;
  private mixed: WebGLRenderTarget | null = null;
  private downs: WebGLRenderTarget[] = [];
  private ups: WebGLRenderTarget[] = [];
  private width = 0;
  private height = 0;
  private built = -1;
  private readonly inverse = new Matrix4();
  private readonly probe = new Vector3();
  private readonly owned: { dispose(): void }[] = [];
  private slow = 0;
  private sampled = 0;

  constructor(
    readonly renderer: WebGLRenderer,
    private readonly container: HTMLElement,
    readonly mobile: boolean
  ) {
    this.level = mobile ? 2 : 0;
    this.screen = new Screen(renderer);
    this.noise = bakeNoise(renderer, this.screen);
    this.env.tNoise.value = this.noise.texture;
    this.skyUniforms = {
      ...this.env,
      uInvProj: { value: this.inverse },
      uCamWorld: { value: this.camera.matrixWorld },
    };
    this.sky = new Mesh(
      screenGeometry(),
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: this.skyUniforms,
        depthWrite: false,
        depthFunc: LessEqualDepth,
      })
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1000;
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.autoUpdate = false;
    this.scene.add(this.sky, this.sun, this.sun.target, this.ambient);
    this.composeUniforms = {
      tScene: { value: null as Texture | null },
      tVolume: { value: null as Texture | null },
      uTexel: { value: new Vector2() },
      uHasVolume: { value: 0 },
      uInvProj: { value: this.inverse },
      uCamWorld: { value: this.camera.matrixWorld },
      uEye: { value: this.camera.position },
      uBurstPos: this.env.uBurstPos,
      uShock: this.env.uShock,
      uRim: { value: 0 },
      uBurstUv: { value: new Vector2() },
    };
    this.downUniforms = {
      tMap: { value: null as Texture | null },
      uTexel: { value: new Vector2() },
      uFirst: { value: 0 },
    };
    this.upUniforms = {
      tMap: { value: null as Texture | null },
      tSame: { value: null as Texture | null },
      uTexel: { value: new Vector2() },
    };
    this.finalUniforms = {
      tMap: { value: null as Texture | null },
      tBloom: { value: null as Texture | null },
      uExposure: { value: 1 },
      uBloom: { value: 0 },
      uFlash: { value: 0 },
      uFlashColor: { value: this.flashColor },
      uFade: { value: 1 },
      uSaturation: { value: 1 },
      uContrast: { value: 1 },
      uTint: { value: this.tint },
      uVignette: { value: 0 },
      uSeed: { value: 0 },
      uAspect: { value: 1 },
    };
    this.composeMaterial = screenMaterial(
      composeFragment,
      this.composeUniforms
    );
    this.downMaterial = screenMaterial(downFragment, this.downUniforms);
    this.upMaterial = screenMaterial(upFragment, this.upUniforms);
    this.finalMaterial = screenMaterial(finalFragment, this.finalUniforms);
    this.finalMaterial.transparent = true;
    this.finalMaterial.blending = 1;
  }

  get quality(): Quality {
    return QUALITY[this.level]!;
  }

  mood(mood: Mood, reach = 4) {
    applyMood(this.env, mood);
    const env = this.env;
    this.sun.color.copy(env.uSunColor.value);
    this.sun.intensity = 1;
    this.ambient.color.copy(env.uZenith.value).lerp(env.uHorizon.value, 0.45);
    this.ambient.groundColor.copy(env.uGround.value);
    this.ambient.intensity = 1.5;
    this.shadow(0, 0, reach);
  }

  shadow(x: number, z: number, reach: number, y = 0) {
    const camera = this.sun.shadow.camera;
    this.sun.target.position.set(x, y, z);
    this.sun.position
      .copy(this.env.uSunDir.value)
      .multiplyScalar(reach * 3)
      .add(this.sun.target.position);
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.near = 0.01;
    camera.far = reach * 6;
    camera.updateProjectionMatrix();
    this.sun.shadow.mapSize.setScalar(this.quality.shadow);
    this.sun.shadow.needsUpdate = true;
  }

  frameTime(ms: number): boolean {
    if (ms <= 0 || ms > 250) return false;
    this.sampled++;
    if (ms > 21) this.slow++;
    if (this.sampled < 50) return false;
    const drop = this.slow > 28 && this.level < QUALITY.length - 1;
    this.sampled = 0;
    this.slow = 0;
    if (drop) this.level++;
    return drop;
  }

  async compile() {
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.after.children.length)
      await this.renderer.compileAsync(this.after, this.camera);
    for (const material of [
      this.volume.material,
      this.composeMaterial,
      this.downMaterial,
      this.upMaterial,
      this.finalMaterial,
    ])
      await this.screen.compile(material);
  }

  breathe() {
    return new Promise<void>((resolve) => setTimeout(resolve));
  }

  private allocate() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    if (
      width === this.width &&
      height === this.height &&
      this.built === this.level
    )
      return;
    this.release();
    this.width = width;
    this.height = height;
    this.built = this.level;
    const q = this.quality;
    const ratio = Math.min(
      q.dpr,
      Math.max(1, window.devicePixelRatio) * Math.min(1, q.dpr)
    );
    const w = Math.max(2, Math.round(width * ratio));
    const h = Math.max(2, Math.round(height * ratio));
    const half = {
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
    } as const;
    this.main = new WebGLRenderTarget(w, h, {
      ...half,
      depthBuffer: true,
      samples: q.samples,
      depthTexture: new DepthTexture(w, h, FloatType),
    });
    this.cloud = new WebGLRenderTarget(
      Math.max(2, Math.round(w * q.volume)),
      Math.max(2, Math.round(h * q.volume)),
      half
    );
    this.mixed = new WebGLRenderTarget(w, h, half);
    let bw = w;
    let bh = h;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
      this.downs.push(new WebGLRenderTarget(bw, bh, half));
      if (i < BLOOM_LEVELS - 1)
        this.ups.push(new WebGLRenderTarget(bw, bh, half));
    }
    this.volume.detail(q.steps, q.light);
    this.camera.aspect = width / height;
  }

  draw(fade = 1) {
    this.allocate();
    const renderer = this.renderer;
    const camera = this.camera;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.inverse.copy(camera.projectionMatrixInverse);
    const autoClear = renderer.autoClear;
    const shadows = renderer.shadowMap.enabled;
    const shadowType = renderer.shadowMap.type;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.autoClear = true;
    this.size.set(this.main!.width, this.main!.height);
    this.before?.();
    renderer.setRenderTarget(this.main);
    renderer.render(this.scene, camera);
    renderer.autoClear = false;
    const active = this.volume.active;
    if (active) {
      this.volume.view(
        this.inverse,
        camera.matrixWorld,
        camera.position,
        this.main!.depthTexture
      );
      this.screen.draw(this.volume.material, this.cloud);
    }
    const compose = this.composeUniforms;
    compose.tScene.value = this.main!.texture;
    compose.tVolume.value = this.cloud!.texture;
    compose.uTexel.value.set(1 / this.cloud!.width, 1 / this.cloud!.height);
    compose.uHasVolume.value = active ? 1 : 0;
    compose.uRim.value = this.rim;
    this.probe.copy(this.env.uBurstPos.value).project(camera);
    compose.uBurstUv.value.set(
      this.probe.x * 0.5 + 0.5,
      this.probe.y * 0.5 + 0.5
    );
    this.screen.draw(this.composeMaterial, this.mixed);
    if (this.after.children.length) {
      this.lens.tDepth.value = this.main!.depthTexture;
      this.lens.uView.value.set(this.main!.width, this.main!.height);
      this.lens.uClip.value.set(camera.near, camera.far);
      renderer.setRenderTarget(this.mixed);
      renderer.render(this.after, camera);
    }
    let source = this.mixed!;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      this.downUniforms.tMap.value = source.texture;
      this.downUniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.downUniforms.uFirst.value = i === 0 ? 1 : 0;
      this.screen.draw(this.downMaterial, this.downs[i]!);
      source = this.downs[i]!;
    }
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      this.upUniforms.tMap.value = source.texture;
      this.upUniforms.tSame.value = this.downs[i]!.texture;
      this.upUniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      this.screen.draw(this.upMaterial, this.ups[i]!);
      source = this.ups[i]!;
    }
    const last = this.finalUniforms;
    last.tMap.value = this.mixed!.texture;
    last.tBloom.value = source.texture;
    last.uExposure.value = this.exposure;
    last.uBloom.value = this.bloom;
    last.uFlash.value = this.flash;
    last.uFade.value = fade;
    last.uSaturation.value = this.saturation;
    last.uContrast.value = this.contrast;
    last.uVignette.value = this.vignette;
    last.uSeed.value = this.env.uTime.value % 7;
    last.uAspect.value = this.width / this.height;
    this.screen.draw(this.finalMaterial, null);
    renderer.autoClear = autoClear;
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.type = shadowType;
  }

  private release() {
    this.main?.depthTexture?.dispose();
    for (const target of [
      this.main,
      this.cloud,
      this.mixed,
      ...this.downs,
      ...this.ups,
    ])
      target?.dispose();
    this.main = this.cloud = this.mixed = null;
    this.downs = [];
    this.ups = [];
    this.built = -1;
  }

  keep<T extends { dispose(): void }>(item: T): T {
    this.owned.push(item);
    return item;
  }

  dispose() {
    this.release();
    for (const root of [this.scene, this.after])
      root.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.geometry || object === this.sky) return;
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) material.dispose();
        mesh.customDepthMaterial?.dispose();
        (object as { dispose?: () => void }).dispose?.();
      });
    for (const item of this.owned) item.dispose();
    this.noise.dispose();
    this.screen.dispose();
    this.volume.dispose();
    this.sky.geometry.dispose();
    (this.sky.material as ShaderMaterial).dispose();
    this.composeMaterial.dispose();
    this.downMaterial.dispose();
    this.upMaterial.dispose();
    this.finalMaterial.dispose();
    this.sun.dispose();
    this.ambient.dispose();
  }
}
