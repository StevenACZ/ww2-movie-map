import {
  BufferAttribute,
  BufferGeometry,
  GLSL3,
  type IUniform,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  WebGL3DRenderTarget,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

export const SCREEN_VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

export function screenGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  return geometry;
}

export function screenMaterial(
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
  defines: Record<string, string | number> = {}
) {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });
}

export class Screen {
  private readonly geometry = screenGeometry();
  private readonly mesh = new Mesh(this.geometry);
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(private readonly renderer: WebGLRenderer) {
    this.mesh.frustumCulled = false;
  }

  draw(
    material: ShaderMaterial,
    target: WebGLRenderTarget | WebGL3DRenderTarget | null,
    layer?: number
  ) {
    this.mesh.material = material;
    this.renderer.setRenderTarget(target, layer);
    this.renderer.render(this.mesh, this.camera);
  }

  compile(material: ShaderMaterial) {
    this.mesh.material = material;
    return this.renderer.compileAsync(this.mesh, this.camera);
  }

  dispose() {
    this.geometry.dispose();
  }
}

const noiseFragment = /* glsl */ `
in vec2 vUv;
out vec4 outColor;
uniform float uZ;
vec3 hash3(vec3 p, float n) {
  uvec3 v = uvec3(mod(p + n * 4.0, n)) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}
float worley(vec3 p, float n) {
  p *= n;
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d = 1.0;
  for (int x = -1; x <= 1; x++)
    for (int y = -1; y <= 1; y++)
      for (int z = -1; z <= 1; z++) {
        vec3 o = vec3(float(x), float(y), float(z));
        vec3 r = o + hash3(i + o, n) - f;
        d = min(d, dot(r, r));
      }
  return 1.0 - sqrt(d);
}
float grad(vec3 i, vec3 f, vec3 o, float n) {
  return dot(hash3(i + o, n) * 2.0 - 1.0, f - o);
}
float perlin(vec3 p, float n) {
  p *= n;
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(grad(i, f, e.xxx, n), grad(i, f, e.yxx, n), u.x), mix(grad(i, f, e.xyx, n), grad(i, f, e.yyx, n), u.x), u.y),
    mix(mix(grad(i, f, e.xxy, n), grad(i, f, e.yxy, n), u.x), mix(grad(i, f, e.xyy, n), grad(i, f, e.yyy, n), u.x), u.y),
    u.z);
}
float fbm(vec3 p, float n) {
  return clamp(0.5 + 0.85 * (perlin(p, n) + 0.5 * perlin(p, n * 2.0) + 0.25 * perlin(p, n * 4.0)), 0.0, 1.0);
}
void main() {
  vec3 p = vec3(vUv, uZ);
  float billow = worley(p, 4.0) * 0.625 + worley(p, 8.0) * 0.25 + worley(p, 16.0) * 0.125;
  float fine = worley(p, 8.0) * 0.6 + worley(p, 16.0) * 0.4;
  outColor = vec4(billow, fine, fbm(p, 4.0), fbm(p + 0.37, 5.0));
}
`;

export function bakeNoise(renderer: WebGLRenderer, screen: Screen, size = 80) {
  const target = new WebGL3DRenderTarget(size, size, size, {
    format: RGBAFormat,
    type: UnsignedByteType,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    depthBuffer: false,
  });
  target.texture.wrapR = RepeatWrapping;
  const uniforms = { uZ: { value: 0 } };
  const material = screenMaterial(noiseFragment, uniforms);
  const previous = renderer.getRenderTarget();
  for (let z = 0; z < size; z++) {
    if (z === size - 1) target.texture.generateMipmaps = true;
    uniforms.uZ.value = (z + 0.5) / size;
    screen.draw(material, target, z);
  }
  renderer.setRenderTarget(previous);
  material.dispose();
  return target;
}
