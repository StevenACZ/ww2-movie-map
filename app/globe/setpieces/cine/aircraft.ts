import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
} from "three";
import { fatMan, littleBoy } from "../../arsenal/atomic-models";
import { type Env, lit } from "./env";
import { superfort, type Tail } from "./superfort";

const LENGTH = 0.0302;
const ENGINES = [
  [-0.455, 0.014, 0.282],
  [-0.234, -0.002, 0.313],
  [0.234, -0.002, 0.313],
  [0.455, 0.014, 0.282],
];

const PANELS = /* glsl */ `
float glazed = step(vColor.r * 1.7, vColor.b) * step(0.39, vBody.z);
{
  float fine = length(fwidth(vBody));
  float show = smoothstep(0.006, 0.0015, fine);
  float turnAt = atan(vBody.x, vBody.y) / 6.2831853;
  if (glazed > 0.5) {
    float ribs = abs(fract(turnAt * 12.0) - 0.5) * 2.0;
    float rings = abs(fract((vBody.z - 0.392) * 34.0) - 0.5) * 2.0;
    float frame = max(smoothstep(0.86, 0.93, ribs), smoothstep(0.84, 0.92, rings));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.45), frame * (0.35 + 0.65 * show));
  } else {
    float hull = step(length(vBody.xy), 0.0495);
    vec2 cell = mix(vec2(abs(vBody.x) * 17.0, vBody.z * 26.0), vec2(turnAt * 14.0, vBody.z * 18.0), hull);
    vec2 seam = abs(fract(cell) - 0.5) * 2.0;
    float line = max(smoothstep(0.955, 0.985, seam.x), smoothstep(0.955, 0.985, seam.y));
    vec2 id = floor(cell);
    float shade = fract(sin(dot(id, vec2(41.3, 17.7))) * 4375.5);
    diffuseColor.rgb *= (1.0 - 0.3 * line * show) * (0.93 + 0.12 * shade);
  }
}`;

const METAL = /* glsl */ `
{
  vec3 toEye = normalize(cameraPosition - vCine);
  vec3 bounce = reflect(-toEye, cineNormal);
  float fres = 0.34 + 0.5 * pow(1.0 - max(dot(toEye, cineNormal), 0.0), 4.0);
  vec3 seen = bounce.y > 0.0 ? cineSky(bounce) : mix(uHorizon, uGround * 0.8, smoothstep(0.0, 0.35, -bounce.y));
  float g = max(dot(bounce, uSunDir), 0.0);
  seen += uSunColor * (pow(g, 26.0) * 0.5 + pow(g, 320.0) * 5.0);
  float bright = smoothstep(0.12, 0.45, dot(diffuseColor.rgb, vec3(0.333)));
  bright = max(bright, glazed);
  outgoingLight = mix(outgoingLight, outgoingLight * 0.5 + seen * fres, bright);
}`;

export function metal(env: Env) {
  return lit(env, new MeshLambertMaterial({ vertexColors: true }), {
    key: "metal",
    vertexHead: "varying vec3 vBody;",
    vertex: "vBody = position;",
    fragmentHead: "varying vec3 vBody;",
    color: PANELS,
    light: METAL,
  });
}

export const BAY = 0.25 * LENGTH;
const BAY_LENGTH = 0.124;
const BELLY = 0.0483;
const GAPE = 0.56;

function shell(radius: number, from: number, sweep: number) {
  return new CylinderGeometry(
    radius,
    radius,
    BAY_LENGTH,
    10,
    1,
    true,
    from,
    sweep
  ).rotateX(Math.PI / 2);
}

export function bay(env: Env) {
  const group = new Group();
  const hollow = new Mesh(
    shell(BELLY, -GAPE, GAPE * 2),
    lit(env, new MeshLambertMaterial({ color: 0x0d0f0e, side: DoubleSide }))
  );
  const skin = lit(
    env,
    new MeshLambertMaterial({ color: 0x9ba19f, side: DoubleSide })
  );
  const hinges = [-1, 1].map((side) => {
    const hinge = new Group();
    const x = side * Math.sin(GAPE) * BELLY;
    const y = -Math.cos(GAPE) * BELLY;
    hinge.position.set(x, y, 0);
    const door = new Mesh(
      shell(BELLY + 0.0004, side < 0 ? -GAPE : 0, GAPE).translate(-x, -y, 0),
      skin
    );
    door.castShadow = true;
    hinge.add(door);
    return hinge;
  });
  group.add(hollow, ...hinges);
  group.position.z = BAY / LENGTH;
  return {
    group,
    open(k: number) {
      group.visible = k > 0.001;
      hinges.forEach((hinge, i) => {
        hinge.rotation.z = (i ? 1 : -1) * k * 1.72;
      });
    },
  };
}

export function bomber(env: Env, castShadow = true, tail?: Tail) {
  const group = new Group();
  const body = new Mesh(superfort(tail), metal(env));
  body.castShadow = body.receiveShadow = castShadow;
  group.add(body);
  const disc = new CircleGeometry(0.0835, 40);
  const blur = new MeshBasicMaterial({
    color: 0x20262a,
    transparent: true,
    opacity: 0.17,
    side: DoubleSide,
    depthWrite: false,
  });
  for (const [x, y, z] of ENGINES) {
    const prop = new Mesh(disc, blur);
    prop.position.set(x!, y!, z!);
    group.add(prop);
  }
  group.scale.setScalar(LENGTH);
  return group;
}

export function bomb(env: Env, kind: "little-boy" | "fat-man") {
  const mesh = new Mesh(
    kind === "little-boy" ? littleBoy() : fatMan(),
    lit(
      env,
      new MeshLambertMaterial({
        vertexColors: true,
        color: new Color(1.7, 1.75, 1.7),
      })
    )
  );
  mesh.scale.setScalar(kind === "little-boy" ? 0.0031 : 0.0034);
  return mesh;
}

const euler = new Euler(0, 0, 0, "YXZ");
const rotation = new Quaternion();

export function aim(yaw: number, pitch: number, roll: number) {
  return rotation.setFromEuler(euler.set(-pitch, yaw, roll));
}
