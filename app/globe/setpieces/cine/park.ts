import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  HalfFloatType,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Vector3,
  WebGLRenderTarget,
} from "three";
import { box, model, type Part } from "../../arsenal/parts";
import { promotionHall } from "./dome";
import { lit } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";
import { tree } from "./town";

const M = 0.001;
const WATER = 0;
const BANK = 3.4;

export class Park {
  readonly group = new Group();
  readonly lights: PointLight[] = [];
  private readonly lanterns: InstancedMesh;
  private readonly floats: number[][] = [];
  private readonly water: Mesh;
  private readonly target: WebGLRenderTarget;
  private readonly twin = new PerspectiveCamera();
  private readonly uniforms;
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly rotation = new Quaternion();
  private readonly scale = new Vector3(1, 1, 1);
  private readonly look = new Vector3();

  constructor(private readonly stage: CineStage) {
    const env = stage.env;
    const solid = lit(env, new MeshLambertMaterial({ vertexColors: true }), {
      key: "park",
      color: /* glsl */ `
{
  vec4 grain = textureLod(tNoise, vCine * 210.0, 0.0);
  diffuseColor.rgb *= 0.72 + 0.56 * grain.b;
}`,
    });
    const hall = new Mesh(promotionHall(true), solid);
    hall.position.set(33 * M, BANK * M, 0);
    const parts: Part[] = [
      box(0.5, BANK * M, 1.4, 0x6d6a62, {
        x: 0.25,
        y: (BANK / 2) * M,
        z: -0.3,
      }),
      box(0.5, BANK * M, 1.4, 0x5c5a53, {
        x: -0.25 - 78 * M,
        y: (BANK / 2) * M,
        z: -0.3,
      }),
    ];
    for (let i = 0; i < 9; i++)
      parts.push(
        box(3.2 * M, 0.38 * M, 26 * M, 0x7a766c, {
          x: (-0.3 - i * 0.42) * M,
          y: (BANK - 0.4 - i * 0.36) * M,
          z: 24 * M,
        })
      );
    for (let z = -400; z < 200; z += 3.2)
      parts.push(
        box(0.22 * M, 1.05 * M, 0.22 * M, 0x55534d, {
          x: 1.2 * M,
          y: (BANK + 0.5) * M,
          z: z * M,
        })
      );
    parts.push(
      box(0.14 * M, 0.14 * M, 0.62, 0x55534d, {
        x: 1.2 * M,
        y: (BANK + 1) * M,
        z: -0.1,
      })
    );
    const far = -250;
    parts.push(
      box(92 * M, 1.5 * M, 13 * M, 0x4f4e4a, {
        x: -39 * M,
        y: (BANK + 1.5) * M,
        z: far * M,
      })
    );
    for (const x of [-60, -39, -18])
      parts.push(
        box(3 * M, (BANK + 1) * M, 11 * M, 0x4a4945, {
          x: x * M,
          y: ((BANK + 1) / 2) * M,
          z: far * M,
        })
      );
    const base = new Mesh(model(parts), solid);
    const spots: number[][] = [];
    for (let i = 0; i < 90; i++) {
      const east = i % 3 !== 0;
      const z = -390 + noise(i * 3.1) * 520;
      const x = east ? 7 + noise(i * 7.7) * 70 : -84 - noise(i * 5.3) * 40;
      if (east && z > -48 && z < 46 && x < 62) continue;
      spots.push([x, z, 9 + noise(i * 2.3) * 8]);
    }
    const trees = new InstancedMesh(tree(2), solid, spots.length);
    spots.forEach(([x, z, s], i) => {
      this.position.set(x! * M, BANK * M, z! * M);
      this.rotation.setFromAxisAngle(new Vector3(0, 1, 0), i * 2.4);
      this.scale.setScalar(s! * M);
      trees.setMatrixAt(
        i,
        this.matrix.compose(this.position, this.rotation, this.scale)
      );
    });
    trees.frustumCulled = false;
    const count = 190;
    const paper = new BoxGeometry(1, 1.25, 1, 1, 4, 1).translate(0, 0.72, 0);
    const glowAt = paper.getAttribute("position");
    const shade = new Float32Array(glowAt.count * 3);
    for (let i = 0; i < glowAt.count; i++) {
      const v = (glowAt.getY(i) - 0.095) / 1.25;
      const k = 0.28 + 0.95 * Math.exp(-((v - 0.32) ** 2) / 0.09);
      shade.set([k, k * (0.72 + 0.28 * k), k * (0.5 + 0.4 * k)], i * 3);
    }
    paper.setAttribute("color", new BufferAttribute(shade, 3));
    this.lanterns = new InstancedMesh(
      paper,
      new MeshBasicMaterial({ vertexColors: true }),
      count
    );
    this.lanterns.frustumCulled = false;
    const tint = new Color();
    const hues = [0xffa24a, 0xff8a3c, 0xffb562, 0xff7a4a, 0xf6c27a];
    for (let i = 0; i < count; i++) {
      const lane = noise(i * 1.7);
      this.floats.push([
        -4 - lane ** 0.8 * 68,
        noise(i * 9.1) * 330,
        0.55 + noise(i * 4.4) * 0.25,
        noise(i * 6.2) * 6.28,
      ]);
      tint
        .set(hues[i % hues.length]!)
        .multiplyScalar(4.2 + noise(i * 8.8) * 3.4);
      this.lanterns.setColorAt(i, tint);
    }
    this.target = stage.keep(
      new WebGLRenderTarget(4, 4, {
        type: HalfFloatType,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
      })
    );
    this.uniforms = {
      tMirror: { value: this.target.texture },
      uMirror: { value: new Matrix4() },
    };
    this.water = new Mesh(
      new PlaneGeometry(0.4, 1.6).rotateX(-Math.PI / 2),
      lit(env, new MeshLambertMaterial({ color: 0x05080a }), {
        key: "mirror",
        uniforms: this.uniforms,
        fragmentHead: "uniform sampler2D tMirror;\nuniform mat4 uMirror;",
        light: /* glsl */ `
{
  vec3 toEye = cameraPosition - vCine;
  float away = length(toEye);
  vec2 q = vCine.xz * 1000.0;
  vec4 w0 = textureLod(tNoise, vec3(q * 0.021 + vec2(0.0, -uTime * 0.012), uTime * 0.02), 0.0);
  vec4 w1 = textureLod(tNoise, vec3(q * 0.083 + vec2(uTime * 0.01, -uTime * 0.03), uTime * 0.05), 0.0);
  vec2 tilt = (w0.ba - 0.5) * 0.05 + (w1.ba - 0.5) * 0.07;
  vec4 at = uMirror * vec4(vCine, 1.0);
  vec2 uv = at.xy / at.w;
  vec3 seen = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float k = (float(i) - 3.0) / 3.0;
    seen += texture2D(tMirror, uv + tilt * vec2(0.55, 1.0) * (0.35 + abs(k)) + vec2(0.0, k * 0.022)).rgb * (1.0 - abs(k) * 0.55);
  }
  seen /= 4.8;
  float fres = 0.05 + 0.95 * pow(1.0 - clamp(toEye.y / away + (w1.r - 0.6) * 0.1, 0.0, 1.0), 4.0);
  outgoingLight = vec3(0.004, 0.008, 0.012) + seen * min(fres, 0.86);
}`,
      })
    );
    this.water.position.set(-40 * M, WATER, -0.3);
    for (const [x, y, z, power] of [
      [6, 4.4, -20, 1],
      [4, 4.4, 9, 1.15],
      [28, 15, 1, 0.5],
    ]) {
      const light = new PointLight(0xffb878, 0, 0.12, 1.6);
      light.position.set(x! * M, y! * M, z! * M);
      light.userData.power = power;
      this.lights.push(light);
      stage.scene.add(light);
    }
    this.group.add(hall, base, trees, this.lanterns, this.water);
    this.group.visible = false;
    stage.scene.add(this.group);
  }

  show(on: boolean) {
    this.group.visible = on;
    for (const light of this.lights)
      light.intensity = on ? 0.0021 * light.userData.power : 0;
    this.stage.before = on ? this.mirror : null;
  }

  update(time: number) {
    this.floats.forEach(([x, z, s, phase], i) => {
      const flow = ((z! + time * 1.15) % 330) - 250;
      const bob = Math.sin(time * 1.3 + phase!) * 0.05;
      this.position.set(
        (x! + Math.sin(time * 0.21 + phase!) * 0.9) * M,
        (WATER + bob) * M,
        flow * M
      );
      this.rotation.setFromAxisAngle(
        this.look.set(0, 1, 0),
        phase! + Math.sin(time * 0.3 + phase!) * 0.4
      );
      this.scale.setScalar(s! * M);
      this.lanterns.setMatrixAt(
        i,
        this.matrix.compose(this.position, this.rotation, this.scale)
      );
    });
    this.lanterns.instanceMatrix.needsUpdate = true;
  }

  private mirror = () => {
    const { camera, scene, renderer, size } = this.stage;
    const twin = this.twin;
    const w = Math.max(4, Math.round(size.x * 0.6));
    const h = Math.max(4, Math.round(size.y * 0.6));
    if (this.target.width !== w || this.target.height !== h)
      this.target.setSize(w, h);
    const forward = camera.getWorldDirection(this.look);
    twin.position.copy(camera.position);
    twin.position.y = 2 * WATER * M - camera.position.y;
    forward.y = -forward.y;
    twin.up.set(0, 1, 0);
    twin.lookAt(forward.add(twin.position));
    twin.near = camera.near;
    twin.far = camera.far;
    twin.projectionMatrix.copy(camera.projectionMatrix);
    const e = twin.projectionMatrix.elements;
    e[9] = -e[9]!;
    twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert();
    twin.updateMatrixWorld();
    this.uniforms.uMirror.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(twin.projectionMatrix)
      .multiply(twin.matrixWorldInverse);
    this.water.visible = false;
    this.stage.sky.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(this.stage.env.uHorizon.value, 1);
    renderer.clear();
    renderer.render(scene, twin);
    renderer.setClearColor(0x000000, 0);
    this.stage.sky.visible = true;
    this.water.visible = true;
  };
}
