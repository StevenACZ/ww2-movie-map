import {
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  DynamicDrawUsage,
  Group,
  type InstancedBufferAttribute,
  InstancedMesh,
  ShaderMaterial,
  Vector3,
} from "three";
import type { MapModel } from "./arsenal/map";

type Arsenal = typeof import("./arsenal/map");

const CAPACITY = 48;
const FLATS = 224;
const CELL = 64;
const CELLS = 10;
const SHADE = 0x050605;

const unpack = /* glsl */ `
vec3 unpack(float c) {
  return vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0;
}
vec3 place(vec3 p) {
  return mat3(instanceMatrix) * p + instanceMatrix[3].xyz;
}
`;

const craftVertex = /* glsl */ `
attribute vec4 paint;
${unpack}
uniform vec3 uLight;
uniform vec3 uCam;
varying vec4 vPaint;
varying vec2 vLight;
varying float vDepth;
varying vec3 vState;
void main() {
  vec3 p = position;
  p.y -= instanceMatrix[1].w;
  vDepth = p.y;
  float tint = instanceMatrix[3].w;
  vec3 world = place(p);
  vec3 n = normalize(mat3(instanceMatrix) * normal);
  vec3 h = normalize(uLight + normalize(uCam - world));
  vLight = vec2(max(dot(n, uLight), 0.0), pow(max(dot(n, h), 0.0), 26.0));
  vPaint = vec4(pow(paint.rgb * (tint < 0.0 ? vec3(1.0) : unpack(tint)), vec3(2.2)), paint.a);
  vState = vec3(instanceMatrix[0].w, instanceMatrix[2].w, tint < 0.0 ? 1.0 : 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const craftFragment = /* glsl */ `
varying vec4 vPaint;
varying vec2 vLight;
varying float vDepth;
varying vec3 vState;
void main() {
  float alpha = vPaint.a * vState.x;
  vec3 color = vPaint.rgb * (0.34 + 0.86 * vLight.x) + vLight.y * 0.13;
  color = mix(color, vec3(0.012, 0.01, 0.009), vState.y * 0.72);
  if (vState.z > 0.5 && vDepth < 0.0) {
    float deep = clamp(-vDepth * 9.0, 0.0, 1.0);
    color = mix(color, vec3(0.05, 0.15, 0.17), 0.4 + 0.5 * deep);
    alpha *= 0.8 * (1.0 - deep);
  }
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(pow(color, vec3(0.4545)), alpha);
}
`;

const flatVertex = /* glsl */ `
${unpack}
varying vec2 vUv;
varying vec4 vColor;
varying float vReach;
void main() {
  float cell = instanceMatrix[0].w;
  vUv = (position.xz + 0.5 + vec2(mod(cell, ${CELLS}.0), floor(cell / ${CELLS}.0))) / ${CELLS}.0;
  vColor = vec4(unpack(instanceMatrix[2].w), instanceMatrix[1].w);
  vReach = instanceMatrix[3].w / ${CELLS}.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(place(position), 1.0);
}
`;

const flatFragment = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec4 vColor;
varying float vReach;
void main() {
  float a = texture2D(uAtlas, vUv).a;
  if (vReach > 0.0) {
    vec2 s = vec2(vReach, 0.0);
    vec2 d = vec2(vReach * 0.71, -vReach * 0.71);
    a = max(a, max(max(texture2D(uAtlas, vUv + s.xy).a, texture2D(uAtlas, vUv - s.xy).a), max(texture2D(uAtlas, vUv + s.yx).a, texture2D(uAtlas, vUv - s.yx).a)));
    a = max(a, max(max(texture2D(uAtlas, vUv + d.xx).a, texture2D(uAtlas, vUv - d.xx).a), max(texture2D(uAtlas, vUv + d.xy).a, texture2D(uAtlas, vUv - d.xy).a)));
  }
  if (a * vColor.a < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb, a * vColor.a);
}
`;

interface Slot {
  mesh: InstancedMesh;
  count: number;
  metres: number;
  cell: number;
}

export interface Pose {
  /** Unit vector on the globe. */
  at: Vector3;
  forward: Vector3;
  radius: number;
  size: number;
  opacity: number;
  roll: number;
  pitch: number;
  /** How far the hull is under water, in lengths of the model. */
  sink: number;
  burn: number;
  /** Lean towards the top of the screen, so sides show from above. */
  tilt: number;
  tint: number;
  sea: boolean;
  /** Colour of the thin edge that tells the side, and its width. */
  rim: number;
  edge: number;
}

function flush(a: InstancedBufferAttribute, count: number) {
  a.clearUpdateRanges();
  a.addUpdateRange(0, count * a.itemSize);
  a.needsUpdate = true;
}

/** Every plane, vessel, and soldier: one instanced draw per model in view. */
export class CraftLayer {
  readonly group = new Group();
  private readonly slots = new Map<MapModel, Slot>();
  private readonly material = new ShaderMaterial({
    vertexShader: craftVertex,
    fragmentShader: craftFragment,
    transparent: true,
    uniforms: {
      uLight: { value: new Vector3() },
      uCam: { value: new Vector3() },
    },
  });
  private readonly atlas: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  /** Shadows on the ground and coloured edges, all in one draw. */
  private readonly flat: InstancedMesh;
  private flats = 0;
  private readonly up = new Vector3();
  private readonly fwd = new Vector3();
  private readonly side = new Vector3();
  private readonly north = new Vector3();
  private readonly eye = new Vector3();
  private readonly sight = new Vector3();
  private readonly origin = new Vector3();
  private readonly tmp = new Vector3();

  constructor(private readonly arsenal: Arsenal) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = CELL * CELLS;
    this.atlas = canvas.getContext("2d")!;
    this.texture = new CanvasTexture(canvas);
    this.texture.flipY = false;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = this.texture.magFilter;
    const quad = new CircleGeometry(Math.SQRT1_2, 4)
      .rotateZ(Math.PI / 4)
      .rotateX(-Math.PI / 2);
    this.flat = new InstancedMesh(
      quad,
      new ShaderMaterial({
        vertexShader: flatVertex,
        fragmentShader: flatFragment,
        transparent: true,
        depthWrite: false,
        uniforms: { uAtlas: { value: this.texture } },
      }),
      FLATS
    );
    this.flat.instanceMatrix.setUsage(DynamicDrawUsage);
    this.flat.frustumCulled = false;
    this.flat.renderOrder = 4.5;
    this.group.add(this.flat);
    this.slot("infantry");
  }

  private slot(model: MapModel): Slot {
    const found = this.slots.get(model);
    if (found) return found;
    const { geometry, metres } = this.arsenal.buildMapModel(model);
    const mesh = new InstancedMesh(geometry, this.material, CAPACITY);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    const slot = { mesh, count: 0, metres, cell: this.slots.size };
    this.slots.set(model, slot);
    this.group.add(mesh);
    this.silhouette(geometry, slot.cell);
    return slot;
  }

  private silhouette(geometry: BufferGeometry, cell: number) {
    const c = this.atlas;
    const p = geometry.getAttribute("position");
    const x0 = (cell % CELLS) * CELL + CELL / 2;
    const y0 = Math.floor(cell / CELLS) * CELL + CELL / 2;
    const k = CELL * 0.8;
    c.beginPath();
    for (let i = 0; i < p.count; i += 3) {
      c.moveTo(x0 + p.getX(i) * k, y0 + p.getZ(i) * k);
      c.lineTo(x0 + p.getX(i + 1) * k, y0 + p.getZ(i + 1) * k);
      c.lineTo(x0 + p.getX(i + 2) * k, y0 + p.getZ(i + 2) * k);
      c.closePath();
    }
    c.lineWidth = 1;
    c.fill();
    c.stroke();
    this.texture.needsUpdate = true;
  }

  metres(model: MapModel): number {
    return this.slot(model).metres;
  }

  begin(light: Vector3, camera: Vector3, north: Vector3) {
    for (const slot of this.slots.values()) slot.count = 0;
    this.flats = 0;
    this.material.uniforms.uLight!.value.copy(light);
    this.material.uniforms.uCam!.value.copy(camera);
    this.north.copy(north);
    this.eye.copy(camera);
  }

  put(model: MapModel, o: Pose) {
    const slot = this.slot(model);
    const n = slot.count;
    if (n >= CAPACITY || o.opacity <= 0.004) return;
    slot.count = n + 1;
    const up = this.up.copy(o.at);
    if (o.tilt) {
      const t = this.tmp
        .copy(this.north)
        .addScaledVector(up, -this.north.dot(up));
      if (t.lengthSq() > 1e-6)
        up.addScaledVector(t.normalize(), o.tilt).normalize();
    }
    // Slid along the line of sight, a tilted hull still points down its wake.
    const sight = this.sight
      .copy(this.eye)
      .addScaledVector(o.at, -o.radius)
      .normalize();
    const fwd = this.fwd
      .copy(o.forward)
      .addScaledVector(
        sight,
        -o.forward.dot(up) / Math.max(0.3, sight.dot(up))
      );
    fwd.addScaledVector(up, -fwd.dot(up)).normalize();
    const side = this.side.crossVectors(fwd, up);
    if (o.roll) {
      const c = Math.cos(o.roll);
      const s = Math.sin(o.roll);
      this.tmp.copy(up);
      up.multiplyScalar(c).addScaledVector(side, s);
      side.multiplyScalar(c).addScaledVector(this.tmp, -s);
    }
    if (o.pitch) {
      const c = Math.cos(o.pitch);
      const s = Math.sin(o.pitch);
      this.tmp.copy(fwd);
      fwd.multiplyScalar(c).addScaledVector(up, s);
      up.multiplyScalar(c).addScaledVector(this.tmp, -s);
    }
    const s = o.size;
    const at = this.origin.copy(o.at);
    let { radius } = o;
    if (o.sea) {
      at.addScaledVector(sight, (radius - 1) / Math.max(0.3, sight.dot(o.at)));
      radius = 1;
    }
    this.write(slot.mesh, n, at, radius, s, s, o.opacity, o.sink, o.burn);
    (slot.mesh.instanceMatrix.array as Float32Array)[n * 16 + 15] = o.sea
      ? -1
      : o.tint;
    if (o.edge && this.flats < FLATS)
      this.write(
        this.flat,
        this.flats++,
        at,
        radius,
        s * 1.25,
        s,
        slot.cell,
        o.opacity * 0.85 * Math.max(0, 1 - o.sink * 9),
        o.rim,
        o.edge / (s * 1.25)
      );
  }

  /** Writes the axes at hand, with four values in the unused last row. */
  private write(
    mesh: InstancedMesh,
    n: number,
    at: Vector3,
    radius: number,
    s: number,
    high: number,
    a: number,
    b: number,
    c: number,
    d = 0
  ) {
    const { fwd, up, side } = this;
    const e = mesh.instanceMatrix.array as Float32Array;
    const i = n * 16;
    e[i] = fwd.x * s;
    e[i + 1] = fwd.y * s;
    e[i + 2] = fwd.z * s;
    e[i + 3] = a;
    e[i + 4] = up.x * high;
    e[i + 5] = up.y * high;
    e[i + 6] = up.z * high;
    e[i + 7] = b;
    e[i + 8] = side.x * s;
    e[i + 9] = side.y * s;
    e[i + 10] = side.z * s;
    e[i + 11] = c;
    e[i + 12] = at.x * radius;
    e[i + 13] = at.y * radius;
    e[i + 14] = at.z * radius;
    e[i + 15] = d;
  }

  shade(
    model: MapModel,
    at: Vector3,
    forward: Vector3,
    radius: number,
    size: number,
    opacity: number
  ) {
    if (this.flats >= FLATS || opacity <= 0.01) return;
    const up = this.up.copy(at);
    const fwd = this.fwd
      .copy(forward)
      .addScaledVector(up, -forward.dot(up))
      .normalize();
    this.side.crossVectors(fwd, up);
    const s = size * 1.25;
    const { cell } = this.slot(model);
    this.write(this.flat, this.flats++, at, radius, s, s, cell, opacity, SHADE);
  }

  end() {
    for (const { mesh, count } of this.slots.values()) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) flush(mesh.instanceMatrix, count);
    }
    this.flat.count = this.flats;
    this.flat.visible = this.flats > 0;
    if (this.flats) flush(this.flat.instanceMatrix, this.flats);
  }

  dispose() {
    for (const { mesh } of this.slots.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.flat.geometry.dispose();
    (this.flat.material as ShaderMaterial).dispose();
    this.flat.dispose();
    this.texture.dispose();
    this.material.dispose();
  }
}
