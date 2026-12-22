import {
  DataTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from "three";
import type { CineStage } from "./stage";

export const MIRROR_GLSL = /* glsl */ `
uniform sampler2D tMirror;
uniform mat4 uMirror;
uniform float uMirrorOn;
vec3 mirrored(vec3 sky, vec3 world, vec2 slope) {
  if (uMirrorOn < 0.5) return sky;
  vec4 at = uMirror * vec4(world.x, 0.0, world.z, 1.0);
  vec2 uv = at.xy / at.w;
  vec4 seen = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    float k = (float(i) - 2.0) * 0.5;
    seen += texture2D(tMirror, uv + slope * vec2(0.16, 0.42) + vec2(0.0, k * 0.012)) * (1.0 - abs(k) * 0.5);
  }
  seen /= 3.5;
  return sky * (1.0 - clamp(seen.a, 0.0, 1.0)) + seen.rgb;
}
`;

const SHARE = [0.5, 0.42, 0.34, 0];

export class Mirror {
  readonly uniforms;
  on = false;
  private readonly target: WebGLRenderTarget;
  private readonly open: DataTexture;
  private readonly twin = new PerspectiveCamera();
  private readonly look = new Vector3();
  private readonly plane = new Plane();
  private readonly clip = new Vector4();
  private readonly q = new Vector4();
  private readonly up = new Vector3(0, 1, 0);
  private readonly origin = new Vector3(0, -0.0002, 0);

  constructor(
    private readonly stage: CineStage,
    private readonly hidden: Object3D[]
  ) {
    this.target = stage.keep(
      new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      })
    );
    this.open = stage.keep(
      new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    );
    this.open.needsUpdate = true;
    this.uniforms = {
      tMirror: { value: this.target.texture },
      uMirror: { value: new Matrix4() },
      uMirrorOn: { value: 0 },
    };
    stage.before = this.render;
  }

  private render = () => {
    const { stage, twin } = this;
    const share = SHARE[stage.level]!;
    const active = this.on && share > 0 && stage.camera.position.y > 0;
    this.uniforms.uMirrorOn.value = active ? 1 : 0;
    if (!active) return;
    const { camera, scene, after, renderer, size, lens } = stage;
    const w = Math.max(4, Math.round(size.x * share));
    const h = Math.max(4, Math.round(size.y * share));
    if (this.target.width !== w || this.target.height !== h)
      this.target.setSize(w, h);
    const forward = camera.getWorldDirection(this.look);
    twin.position.copy(camera.position);
    twin.position.y = -camera.position.y;
    forward.y = -forward.y;
    twin.up.set(0, 1, 0);
    twin.lookAt(forward.add(twin.position));
    twin.near = camera.near;
    twin.far = camera.far;
    twin.projectionMatrix.copy(camera.projectionMatrix);
    const e = twin.projectionMatrix.elements;
    e[9] = -e[9]!;
    twin.updateMatrixWorld();
    this.uniforms.uMirror.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(twin.projectionMatrix)
      .multiply(twin.matrixWorldInverse);
    this.plane
      .setFromNormalAndCoplanarPoint(this.up, this.origin)
      .applyMatrix4(twin.matrixWorldInverse);
    const { normal, constant } = this.plane;
    this.clip.set(normal.x, normal.y, normal.z, constant);
    const q = this.q.set(
      (Math.sign(this.clip.x) + e[8]!) / e[0]!,
      (Math.sign(this.clip.y) + e[9]!) / e[5]!,
      -1,
      (1 + e[10]!) / e[14]!
    );
    this.clip.multiplyScalar(2 / this.clip.dot(q));
    e[2] = this.clip.x;
    e[6] = this.clip.y;
    e[10] = this.clip.z + 1;
    e[14] = this.clip.w;
    twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert();
    const seen = this.hidden.map((object) => object.visible);
    for (const object of this.hidden) object.visible = false;
    stage.sky.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, twin);
    if (after.children.length) {
      const depth = lens.tDepth.value;
      lens.tDepth.value = this.open;
      lens.uClip.value.set(camera.near, camera.far);
      const { autoClear } = renderer;
      renderer.autoClear = false;
      renderer.render(after, twin);
      renderer.autoClear = autoClear;
      lens.tDepth.value = depth;
    }
    stage.sky.visible = true;
    this.hidden.forEach((object, i) => {
      object.visible = seen[i]!;
    });
  };
}
