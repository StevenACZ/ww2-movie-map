import {
  type BufferGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from "three";
import { aim } from "./aircraft";
import { type Inject, lit, litDepth } from "./env";
import type { CineStage } from "./stage";

const WALK: Inject = {
  key: "stroll",
  fragmentHead: "varying vec3 vBody;",
  color: /* glsl */ `
{
  vec4 fold = textureLod(tNoise, vec3(vBody.x * 0.9, vBody.y * 0.34, vBody.z * 0.9), 0.0);
  vec4 weave = textureLod(tNoise, vBody * 2.7, 0.0);
  float near = smoothstep(0.02, 0.004, length(fwidth(vBody)));
  diffuseColor.rgb *= mix(1.0, 0.62 + 0.5 * fold.r + 0.24 * weave.b, near);
}`,
  emissive: /* glsl */ `
{
  float top = inverseTransformDirection(normal, viewMatrix).y;
  float grip = textureLod(tNoise, vBody * 1.6, 0.0).b;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.76, 0.82), uFrost * smoothstep(0.42, 0.95, top + (grip - 0.5) * 0.7) * (0.15 + 0.85 * smoothstep(1.2, 1.42, vBody.y)));
}`,
  vertexHead: /* glsl */ `
varying vec3 vBody;
attribute float aLimb;
attribute vec3 aGait;
vec2 swung(vec2 p, vec2 pivot, float a) {
  vec2 d = p - pivot;
  float c = cos(a);
  float s = sin(a);
  return pivot + vec2(d.x * c + d.y * s, d.y * c - d.x * s);
}
vec2 stride(vec2 p, float rest, bool free) {
  float ph = aGait.x + (aLimb == 2.0 || aLimb == 3.0 ? 3.14159265 : 0.0);
  if (aLimb > 0.5 && aLimb < 2.5) {
    float bend = aGait.y * 1.5 * max(cos(ph - 0.35), 0.0);
    if (rest < 0.48) p = swung(p, free ? vec2(0.0) : vec2(0.48, 0.0), bend);
    p = swung(p, free ? vec2(0.0) : vec2(0.92, 0.0), -aGait.y * sin(ph));
  } else if (aLimb > 2.5) {
    p = swung(p, free ? vec2(0.0) : vec2(1.4, 0.0), -aGait.y * 0.7 * sin(ph));
  }
  float up = smoothstep(0.8, 1.6, rest) * aGait.z;
  p = swung(p, free ? vec2(0.0) : vec2(0.92, 0.0), -up);
  if (!free) p.x += 0.05 * aGait.y * (cos(2.0 * aGait.x) - 1.0);
  return p;
}`,
  normal: `objectNormal.yz = stride(objectNormal.yz, position.y, true);`,
  vertex: `vBody = position;
transformed.yz = stride(transformed.yz, position.y, false);`,
};

const position = new Vector3();
const scale = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();

export class Crowd {
  readonly mesh: InstancedMesh;
  readonly uniforms = { uFrost: { value: 0 } };
  private readonly gait: InstancedBufferAttribute;
  private used = 0;

  constructor(
    stage: CineStage,
    geometry: BufferGeometry,
    readonly count: number
  ) {
    this.gait = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.gait.setUsage(35048);
    geometry.setAttribute("aGait", this.gait);
    this.mesh = new InstancedMesh(
      geometry,
      lit(stage.env, new MeshLambertMaterial({ vertexColors: true }), {
        ...WALK,
        uniforms: this.uniforms,
        fragmentHead: `${WALK.fragmentHead}\nuniform float uFrost;`,
      }),
      count
    );
    this.mesh.customDepthMaterial = litDepth(stage.env, {
      key: "stroll",
      vertexHead: WALK.vertexHead,
      vertex: WALK.vertex,
    });
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    stage.scene.add(this.mesh);
  }

  begin() {
    this.used = 0;
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    {
      walked = 0,
      swing = 0,
      stoop = 0,
      size = 1,
      pitch = 0,
      roll = 0,
    }: {
      walked?: number;
      swing?: number;
      stoop?: number;
      size?: number;
      pitch?: number;
      roll?: number;
    } = {}
  ) {
    if (this.used >= this.count) return;
    rotation.copy(aim(yaw, pitch, roll));
    const cycle = 3.68 * Math.sin(Math.max(swing, 0.05)) * 0.001 * size;
    this.gait.setXYZ(
      this.used,
      ((walked / cycle) * Math.PI * 2) % (Math.PI * 2),
      swing,
      stoop
    );
    this.mesh.setMatrixAt(
      this.used++,
      matrix.compose(
        position.set(x, y, z),
        rotation,
        scale.setScalar(0.001 * size)
      )
    );
  }

  end() {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.gait.needsUpdate = true;
  }
}
