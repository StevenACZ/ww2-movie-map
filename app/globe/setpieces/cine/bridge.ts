import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Path,
  Shape,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Inject, lit } from "./env";
import { noise } from "./shots";
import type { CineStage } from "./stage";

const M = 0.001;
export const DECK = 15;
export const PIER = 78;
export const END = 163;
export const TOWER = 165;
export const PORTAL = -231;
const TRUSS = 4.95;
const STEEL = 0x545b58;
const STEEL_DARK = 0x3c4240;
const BASALT = 0x5b554c;

type P3 = [x: number, y: number, z: number];

const OWN = "attribute vec3 aFace; varying vec3 vFace; varying vec3 vOwn;";
const OWN_VERTEX = "vFace = aFace; vOwn = position;";
const BUMP = /* glsl */ `
varying vec3 vFace;
varying vec3 vOwn;
float gRise;
vec3 bumped(vec3 n, float h, vec3 p) {
  vec3 sx = dFdx(p);
  vec3 sy = dFdy(p);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}`;

const MASONRY: Inject = {
  key: "masonry",
  vertexHead: OWN,
  vertex: OWN_VERTEX,
  fragmentHead: BUMP,
  color: /* glsl */ `
gRise = 0.0;
{
  vec4 broad = textureLod(tNoise, vOwn * 0.021, 0.0);
  vec4 grit = textureLod(tNoise, vOwn * 0.31, 0.0);
  vec4 fine = textureLod(tNoise, vOwn * 1.7, 0.0);
  float foot = max(length(dFdx(vOwn)), length(dFdy(vOwn)));
  float near = smoothstep(0.05, 0.01, foot);
  diffuseColor.rgb *= 0.62 + 0.5 * broad.b + 0.34 * (grit.r - 0.4) + 0.3 * (fine.r - 0.5) * near;
  if (vFace.x > -900.0) {
    float row = floor(vFace.y / 0.46);
    float shift = fract(sin(row * 12.98) * 437.5);
    float wide = 0.8 + 0.55 * fract(sin(row * 7.7) * 91.3);
    float col = floor(vFace.x / wide + shift);
    vec2 cell = vec2(fract(vFace.x / wide + shift) * wide, fract(vFace.y / 0.46) * 0.46);
    vec2 edge = min(cell, vec2(wide, 0.46) - cell);
    float seam = min(edge.x, edge.y) + (grit.b - 0.5) * 0.03;
    float joint = smoothstep(0.004, 0.055, seam);
    float tone = fract(sin(row * 37.1 + col * 91.7) * 4375.5);
    float fade = smoothstep(0.32, 0.07, foot);
    diffuseColor.rgb *= mix(1.0, (0.66 + 0.6 * tone) * mix(0.42, 1.0, joint), fade);
    gRise = (joint * 0.045 + (grit.r - 0.5) * 0.05 + tone * 0.02) * smoothstep(0.14, 0.03, foot);
  }
}`,
  emissive: "normal = bumped(normal, gRise, vViewPosition * -1000.0);",
};

const IRON: Inject = {
  key: "iron",
  vertexHead: OWN,
  vertex: OWN_VERTEX,
  fragmentHead: BUMP,
  color: /* glsl */ `
gRise = 0.0;
{
  vec4 broad = textureLod(tNoise, vOwn * 0.045, 0.0);
  vec4 grit = textureLod(tNoise, vOwn * 0.62, 0.0);
  float foot = max(length(dFdx(vOwn)), length(dFdy(vOwn)));
  float rust = smoothstep(0.52, 0.86, broad.b * 0.62 + grit.r * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.4 * broad.r), vec3(0.17, 0.095, 0.055) * (0.6 + 0.8 * grit.b), rust * 0.62);
  if (vFace.z > 0.09) {
    vec2 rivet = vec2(fract(vFace.x / 0.17) - 0.5, (vFace.z - 0.055 - abs(vFace.y)) / 0.17);
    float dot2 = dot(rivet, rivet);
    float fade = smoothstep(0.03, 0.008, foot);
    float head = smoothstep(0.022, 0.008, dot2) * fade;
    gRise = head * 0.014;
    diffuseColor.rgb *= 1.0 + 0.25 * head - 0.35 * smoothstep(0.05, 0.022, dot2) * (1.0 - head) * fade;
  }
}`,
  emissive: "normal = bumped(normal, gRise, vViewPosition * -1000.0);",
};

const TIMBER: Inject = {
  key: "timber",
  vertexHead: OWN,
  vertex: OWN_VERTEX,
  fragmentHead: BUMP,
  color: /* glsl */ `
gRise = 0.0;
{
  float foot = max(length(dFdx(vOwn)), length(dFdy(vOwn)));
  float near = smoothstep(0.02, 0.004, foot);
  vec3 lane = vec3(vFace.x * 0.12, vFace.y * 2.6, vFace.z);
  vec4 grain = textureLod(tNoise, lane, 0.0);
  vec4 thin = textureLod(tNoise, lane * vec3(1.7, 4.0, 1.0), 0.0);
  vec4 mud = textureLod(tNoise, vOwn * 0.07, 0.0);
  diffuseColor.rgb *= 0.74 + 0.34 * grain.r + 0.42 * (thin.r - 0.5) * near;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.1, 0.082), 0.55 * smoothstep(0.46, 0.7, mud.b));
  gRise = (grain.r * 0.6 + thin.r * 0.4) * 0.018 * near;
}`,
  emissive: "normal = bumped(normal, gRise, vViewPosition * -1000.0);",
};

type Skin = "masonry" | "iron" | "timber";
const SKINS: Record<Skin, Inject> = {
  masonry: MASONRY,
  iron: IRON,
  timber: TIMBER,
};

export function clad(stage: CineStage, geometry: BufferGeometry, skin: Skin) {
  const inject = SKINS[skin];
  const material = lit(
    stage.env,
    new MeshLambertMaterial({ vertexColors: true }),
    inject
  );
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function paint(
  geometry: BufferGeometry,
  hex: number,
  face?: (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number
  ) => P3,
  tone = 1
) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (flat !== geometry) geometry.dispose();
  flat.deleteAttribute("uv");
  const position = flat.getAttribute("position");
  const normal = flat.getAttribute("normal");
  const count = position.count;
  const faces = new Float32Array(count * 3).fill(-999);
  const colors = new Float32Array(count * 3);
  const color = new Color(hex).multiplyScalar(tone);
  for (let i = 0; i < count; i++) {
    color.toArray(colors, i * 3);
    if (face)
      faces.set(
        face(
          position.getX(i),
          position.getY(i),
          position.getZ(i),
          normal.getX(i),
          normal.getY(i),
          normal.getZ(i)
        ),
        i * 3
      );
  }
  flat.setAttribute("aFace", new BufferAttribute(faces, 3));
  flat.setAttribute("color", new BufferAttribute(colors, 3));
  return flat;
}

export function join(list: BufferGeometry[]) {
  const merged = mergeGeometries(list, false)!;
  for (const item of list) item.dispose();
  return merged;
}

const run = new Vector3();
const across = new Vector3();
const over = new Vector3();
const basis = new Matrix4();

export function bar(
  a: P3,
  b: P3,
  w: number,
  h: number,
  hex: number,
  up: P3 = [0, 1, 0],
  tone = 1
): BufferGeometry {
  run.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = run.length();
  run.divideScalar(length);
  across.set(...up).cross(run);
  if (across.lengthSq() < 1e-4) across.set(1, 0, 0).cross(run);
  if (across.lengthSq() < 1e-4) across.set(0, 0, 1).cross(run);
  across.normalize();
  over.crossVectors(run, across);
  const seed = a[2] * 0.37 + a[0];
  const geometry = paint(
    new BoxGeometry(w, h, length),
    hex,
    (x, y, z, nx, ny) => [
      z + length / 2,
      Math.abs(nx) > 0.5 ? y : x,
      Math.abs(nx) > 0.5 ? h / 2 : Math.abs(ny) > 0.5 ? w / 2 : 0,
    ],
    tone * (0.93 + 0.14 * noise(seed))
  );
  basis
    .makeBasis(across, over, run)
    .setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return geometry.applyMatrix4(basis);
}

function girder(
  a: P3,
  b: P3,
  w: number,
  h: number,
  hex = STEEL,
  up: P3 = [0, 1, 0]
): BufferGeometry[] {
  run.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  across.set(...up).cross(run);
  if (across.lengthSq() < 1e-4) across.set(1, 0, 0).cross(run);
  if (across.lengthSq() < 1e-4) across.set(0, 0, 1).cross(run);
  over.crossVectors(run, across.normalize());
  const lift = (s: number): [P3, P3] => {
    const k = s * (h / 2 - 0.03);
    const o: P3 = [over.x * k, over.y * k, over.z * k];
    return [
      [a[0] + o[0], a[1] + o[1], a[2] + o[2]],
      [b[0] + o[0], b[1] + o[1], b[2] + o[2]],
    ];
  };
  const [t0, t1] = lift(1);
  const [l0, l1] = lift(-1);
  return [
    bar(t0, t1, w, 0.055, hex, up),
    bar(l0, l1, w, 0.055, hex, up),
    bar(a, b, 0.05, h - 0.06, hex, up, 0.9),
  ];
}

function chord(a: P3, b: P3, w: number, h: number, hex = STEEL) {
  run.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const k = h / 2;
  const rise = Math.hypot(run.x, run.z);
  const oy = rise * k;
  const oz = -run.y * k;
  return [
    bar(a, b, w * 0.82, h, hex),
    bar(
      [a[0], a[1] + oy, a[2] + oz],
      [b[0], b[1] + oy, b[2] + oz],
      w * 1.12,
      0.05,
      hex,
      [0, 1, 0],
      1.06
    ),
  ];
}

function gusset(x: number, y: number, z: number, w: number, h: number) {
  return [-1, 1].map((side) =>
    bar(
      [x + side * 0.3, y, z - w / 2],
      [x + side * 0.3, y, z + w / 2],
      0.03,
      h,
      STEEL,
      [0, 1, 0],
      0.96
    )
  );
}

export const archTop = (z: number) => 11 + 17.2 * (1 - (z / PIER) ** 2);
export const archLow = (z: number) => -8 + 29.5 * (1 - (z / PIER) ** 2);
const sideTop = (z: number) => 8.7 + 2.3 * Math.exp((PIER - z) / 9);

function lateral(z0: number, z1: number, y0: number, y1: number) {
  const w = TRUSS - 0.2;
  return [
    ...girder([-w, y0, z0], [w, y0, z0], 0.26, 0.5),
    bar([-w, y0, z0], [w, y1, z1], 0.24, 0.12, STEEL),
    bar([w, y0, z0], [-w, y1, z1], 0.24, 0.12, STEEL),
  ];
}

function floorBay(z0: number, z1: number) {
  const list: BufferGeometry[] = [];
  const mid = (z0 + z1) / 2;
  for (const z of [z0, mid])
    list.push(
      ...girder([-TRUSS, -0.8, z], [TRUSS, -0.8, z], 0.34, 1.05, STEEL_DARK)
    );
  for (const x of [-3.2, -1.75, 1.75, 3.2])
    list.push(...girder([x, -0.55, z0], [x, -0.55, z1], 0.22, 0.5, STEEL_DARK));
  for (const s of [-1, 1]) {
    list.push(
      ...girder([s * TRUSS, -0.75, z0], [s * TRUSS, -0.75, z1], 0.5, 1.3)
    );
    for (const z of [z0, mid])
      list.push(
        bar([s * TRUSS, -0.35, z], [s * 6.95, -0.2, z], 0.12, 0.22, STEEL),
        bar([s * TRUSS, -1.1, z], [s * 6.7, -0.3, z], 0.08, 0.08, STEEL)
      );
    for (const x of [5.55, 5.95, 6.35, 6.75])
      list.push(
        bar([s * x, -0.06, z0], [s * x, -0.06, z1], 0.34, 0.06, 0x5c5142)
      );
    const count = 4;
    for (let i = 0; i < count; i++) {
      const z = z0 + ((z1 - z0) * i) / count;
      list.push(
        bar([s * 6.95, -0.2, z], [s * 6.95, 1.08, z], 0.07, 0.07, STEEL)
      );
    }
    for (const y of [1.08, 0.56])
      list.push(bar([s * 6.95, y, z0], [s * 6.95, y, z1], 0.05, 0.05, STEEL));
  }
  list.push(
    bar([-TRUSS, -1.35, z0], [TRUSS, -1.35, z1], 0.2, 0.1, STEEL_DARK),
    bar([TRUSS, -1.35, z0], [-TRUSS, -1.35, z1], 0.2, 0.1, STEEL_DARK)
  );
  return list;
}

export function archSpan(): BufferGeometry {
  const n = 14;
  const step = (2 * PIER) / n;
  const list: BufferGeometry[] = [];
  const at = (i: number) => -PIER + i * step;
  for (let i = 0; i < n; i++) {
    const z0 = at(i);
    const z1 = at(i + 1);
    list.push(...floorBay(z0, z1));
    for (const s of [-1, 1]) {
      const x = s * TRUSS;
      list.push(
        ...chord([x, archTop(z0), z0], [x, archTop(z1), z1], 0.62, 0.66),
        ...chord([x, archLow(z0), z0], [x, archLow(z1), z1], 0.62, 0.72)
      );
      const toward = z0 + step / 2 < 0;
      list.push(
        ...girder(
          toward ? [x, archTop(z0), z0] : [x, archLow(z0), z0],
          toward ? [x, archLow(z1), z1] : [x, archTop(z1), z1],
          0.36,
          0.42,
          STEEL,
          [1, 0, 0]
        ),
        ...gusset(x, archTop(z0), z0, 1.7, 1.15),
        ...gusset(x, archLow(z0), z0, 1.7, 1.2)
      );
      list.push(
        ...girder(
          [x, archLow(z0), z0],
          [x, archTop(z0), z0],
          0.36,
          0.4,
          STEEL,
          [1, 0, 0]
        )
      );
      if (archLow(z0) > 1.5)
        list.push(
          ...girder(
            [x, -0.7, z0],
            [x, archLow(z0), z0],
            0.3,
            0.34,
            STEEL,
            [1, 0, 0]
          )
        );
      const half = (z0 + z1) / 2;
      if (archLow(half) > 1.5)
        list.push(
          bar([x, -0.7, half], [x, archLow(half), half], 0.2, 0.2, STEEL)
        );
    }
    if (archTop(z0) > 8)
      list.push(...lateral(z0, z1, archTop(z0), archTop(z1)));
    if (archLow(z0) > 7)
      list.push(
        ...girder(
          [-TRUSS, archLow(z0), z0],
          [TRUSS, archLow(z0), z0],
          0.24,
          0.42
        )
      );
  }
  for (const s of [-1, 1])
    list.push(
      ...girder(
        [s * TRUSS, archLow(PIER), PIER],
        [s * TRUSS, archTop(PIER), PIER],
        0.5,
        0.6,
        STEEL,
        [1, 0, 0]
      )
    );
  for (const z of [-PIER, PIER])
    list.push(
      ...girder([-TRUSS, -7.2, z], [TRUSS, -7.2, z], 0.4, 0.8),
      ...girder([-TRUSS, -7, z], [TRUSS, -1.4, z], 0.3, 0.34),
      ...girder([TRUSS, -7, z], [-TRUSS, -1.4, z], 0.3, 0.34)
    );
  return join(list);
}

export function sideSpan(): BufferGeometry {
  const n = 8;
  const step = (END - PIER) / n;
  const list: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const z0 = PIER + i * step;
    const z1 = z0 + step;
    list.push(...floorBay(z0, z1));
    list.push(...lateral(z1, z0, sideTop(z1), sideTop(z0)));
    for (const s of [-1, 1]) {
      const x = s * TRUSS;
      list.push(
        ...chord([x, sideTop(z0), z0], [x, sideTop(z1), z1], 0.6, 0.62),
        ...chord([x, -0.25, z0], [x, -0.25, z1], 0.6, 0.6),
        ...girder(
          i % 2 ? [x, sideTop(z0), z0] : [x, 0, z0],
          i % 2 ? [x, 0, z1] : [x, sideTop(z1), z1],
          0.46,
          0.5,
          STEEL,
          [1, 0, 0]
        ),
        ...girder(
          [x, 0, z1],
          [x, sideTop(z1), z1],
          i === n - 1 ? 0.56 : 0.34,
          i === n - 1 ? 0.62 : 0.36,
          STEEL,
          [1, 0, 0]
        ),
        ...gusset(x, sideTop(z1) - 0.2, z1, 1.6, 1.1),
        ...gusset(x, 0, z1, 1.5, 1.1)
      );
    }
  }
  for (const s of [-1, 1]) {
    const x = s * TRUSS;
    list.push(
      ...girder(
        [x, -8, PIER + 0.4],
        [x, -1, PIER + 13],
        0.5,
        0.6,
        STEEL,
        [1, 0, 0]
      )
    );
    const y = sideTop(END);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * (Math.PI / 2);
      const b = ((k + 1) / 5) * (Math.PI / 2);
      const p = (q: number): P3 => [
        s * (TRUSS - 0.2 - 2.2 * (1 - Math.cos(q))),
        y - 0.6 - 2.2 * (1 - Math.sin(q)),
        END,
      ];
      list.push(bar(p(a), p(b), 0.3, 0.08, STEEL, [0, 0, 1]));
    }
  }
  list.push(
    ...girder(
      [-TRUSS, sideTop(END) - 0.35, END],
      [TRUSS, sideTop(END) - 0.35, END],
      0.4,
      1.1
    )
  );
  return join(list);
}

export function planks(
  from: number,
  to: number,
  seed: number,
  torn: (x: number, z: number) => number = () => 0
): BufferGeometry {
  const list: BufferGeometry[] = [];
  const pitch = 0.27;
  const count = Math.round((to - from) / pitch);
  const push = (x0: number, x1: number, z: number, i: number) => {
    const tone = 0.7 + 0.55 * noise(i * 1.7 + seed);
    const lift = 0.02 * noise(i * 3.3 + seed);
    const skew = (noise(i * 5.1 + seed) - 0.5) * 0.05;
    list.push(
      bar(
        [x0, lift - 0.035, z - skew],
        [x1, lift - 0.035 + 0.01 * noise(i), z + skew],
        0.235,
        0.07,
        0x6f6250,
        [0, 1, 0],
        tone
      )
    );
  };
  for (let i = 0; i < count; i++) {
    const z = from + (i + 0.5) * pitch;
    const end = 4.45 + 0.22 * (noise(i * 2.9 + seed) - 0.5);
    let start = -end;
    let open = false;
    const cells = 9;
    for (let k = 0; k < cells; k++) {
      const x = -4.45 + ((k + 0.5) / cells) * 8.9;
      const gone = torn(x + 0.8 * (noise(i * 4.7 + k) - 0.5), z) > 0.5;
      const edge = -4.45 + (k / cells) * 8.9;
      if (gone && !open) {
        if (edge - start > 0.4) push(start, edge, z, i);
        open = true;
      }
      if (!gone && open) {
        start = edge;
        open = false;
      }
    }
    if (!open) push(start, end, z, i);
  }
  for (const side of [-1, 1])
    for (let z = from; z < to; z += 4)
      list.push(
        bar(
          [side * 4.35, 0.1, z],
          [side * 4.35, 0.1, Math.min(to, z + 3.9)],
          0.2,
          0.2,
          0x5a4e3f
        )
      );
  return join(list);
}

export function rails(from: number, to: number, bed = false): BufferGeometry {
  const list: BufferGeometry[] = [];
  for (const centre of [-2.05, 2.05]) {
    for (const s of [-0.75, 0.75])
      for (let z = from; z < to; z += 30) {
        const end = Math.min(to, z + 30);
        list.push(
          bar(
            [centre + s, 0.075, z],
            [centre + s, 0.075, end],
            0.075,
            0.05,
            0x6d6a66
          ),
          bar([centre + s, 0, z], [centre + s, 0, end], 0.13, 0.1, 0x4a3a30)
        );
      }
    if (bed)
      for (let z = from; z < to; z += 0.66)
        list.push(
          bar(
            [centre - 1.3, -0.1, z],
            [centre + 1.3, -0.1, z],
            0.25,
            0.16,
            0x453a2f,
            [0, 1, 0],
            0.7 + 0.6 * noise(z)
          )
        );
  }
  return join(list);
}

function drum(
  profile: [y: number, r: number][],
  sides: number,
  x: number,
  z: number,
  hex = BASALT
): BufferGeometry {
  const position: number[] = [];
  const face: number[] = [];
  const mean = profile.reduce((sum, [, r]) => sum + r, 0) / profile.length;
  const point = (k: number, y: number, r: number) => {
    const a = (k / sides) * Math.PI * 2;
    position.push(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    face.push(a * mean, y, 0);
  };
  for (let i = 0; i < profile.length - 1; i++) {
    const [y0, r0] = profile[i]!;
    const [y1, r1] = profile[i + 1]!;
    for (let k = 0; k < sides; k++) {
      point(k, y0, r0);
      point(k + 1, y0, r0);
      point(k + 1, y1, r1);
      point(k, y0, r0);
      point(k + 1, y1, r1);
      point(k, y1, r1);
    }
  }
  const [top, rim] = profile[profile.length - 1]!;
  for (let k = 0; k < sides; k++) {
    position.push(x, top, z);
    face.push(-999, 0, 0);
    point(k, top, rim);
    point(k + 1, top, rim);
    face[face.length - 3] = face[face.length - 6] = -999;
  }
  const geometry = new BufferGeometry();
  const count = position.length / 3;
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.computeVertexNormals();
  geometry.setAttribute(
    "aFace",
    new BufferAttribute(new Float32Array(face), 3)
  );
  const colors = new Float32Array(count * 3);
  const color = new Color(hex);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

function block(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  hex = BASALT,
  laid = true
): BufferGeometry {
  return paint(
    new BoxGeometry(w, h, d).translate(x, y, z),
    hex,
    laid
      ? (px, py, pz, nx, ny) =>
          Math.abs(ny) > 0.5
            ? [px, pz, 0]
            : [Math.abs(nx) > 0.5 ? pz : px, py, 0]
      : undefined
  );
}

function recess(
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  deep = 0.12,
  hex = 0x0b0a09
): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(-w / 2, h - w / 2);
  shape.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  shape.lineTo(w / 2, 0);
  return paint(
    new ExtrudeGeometry(shape, {
      depth: deep,
      bevelEnabled: false,
      curveSegments: 7,
    })
      .rotateY(yaw)
      .translate(x, y, z),
    hex
  );
}

export function towers(): BufferGeometry {
  const list: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s * 9.35;
    list.push(
      drum(
        [
          [-13, 4.75],
          [-1.2, 4.35],
          [-1.2, 4.55],
          [-0.7, 4.55],
          [-0.7, 4.2],
          [10.6, 3.95],
          [10.6, 4.25],
          [11.2, 4.25],
          [11.2, 4],
          [13.2, 3.95],
          [13.2, 3.4],
          [12.4, 3.4],
        ],
        20,
        x,
        0
      ),
      drum(
        [
          [-13, 3.25],
          [3.4, 2.95],
          [3.4, 3.2],
          [3.9, 3.2],
          [3.9, 3],
          [4.6, 3],
          [4.6, 0.4],
          [5.4, 0.2],
        ],
        16,
        x + s * 4.4,
        -1.6
      )
    );
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      if (k % 2 === 0)
        list.push(
          block(
            1.35,
            0.75,
            0.6,
            x + Math.sin(a) * 3.68,
            13.5,
            Math.cos(a) * 3.68
          ).translate(0, 0, 0)
        );
    }
    for (const [level, r, count, w, h] of [
      [2.7, 4.12, 6, 0.42, 1.1],
      [6.6, 4.04, 6, 0.55, 1.2],
      [9, 4, 8, 0.8, 0.5],
    ] as const)
      for (let k = 0; k < count; k++) {
        const a = ((k + 0.5) / count) * Math.PI * 2;
        list.push(
          recess(
            w,
            h,
            x + Math.sin(a) * (r - 0.06),
            level,
            Math.cos(a) * (r - 0.06),
            a,
            0.09
          )
        );
      }
    list.push(
      recess(1.5, 2.7, x - s * 4.12, -0.4, 0.6, (-s * Math.PI) / 2, 0.1),
      recess(
        2.1,
        3.1,
        x - s * 4.05,
        -0.4,
        0.6,
        (-s * Math.PI) / 2,
        0.08,
        0x6a6257
      )
    );
  }
  list.push(
    block(27, 12, 11, 0, -6.35, 2.5),
    block(20, 0.5, 9, 0, -0.55, 3.2, 0x6c655a, false)
  );
  return join(list);
}

export function viaduct(length: number): BufferGeometry {
  const list = [
    block(20, 13, length, 0, -6.8, 8 + length / 2),
    block(0.5, 0.95, length, -9.7, 0.15, 8 + length / 2, 0x6c655a),
    block(0.5, 0.95, length, 9.7, 0.15, 8 + length / 2, 0x6c655a),
  ];
  for (const s of [-1, 1])
    list.push(
      recess(8.4, 7.2, s * 9.97, -9.6, 8 + length / 2, (s * Math.PI) / 2, 0.08)
    );
  return join(list);
}

export function pier(): BufferGeometry {
  const list: BufferGeometry[] = [];
  const shape = (grow: number, y0: number, y1: number) => {
    const hull = new Shape();
    const w = 3.3 + grow;
    const l = 7.4 + grow;
    hull.moveTo(-w, -l);
    hull.lineTo(-w, l);
    hull.quadraticCurveTo(-w * 0.72, l + 3.1, 0, l + 4.2);
    hull.quadraticCurveTo(w * 0.72, l + 3.1, w, l);
    hull.lineTo(w, -l);
    hull.quadraticCurveTo(w * 0.72, -l - 3.1, 0, -l - 4.2);
    hull.quadraticCurveTo(-w * 0.72, -l - 3.1, -w, -l);
    return paint(
      new ExtrudeGeometry(hull, {
        depth: y1 - y0,
        bevelEnabled: false,
        curveSegments: 6,
      })
        .rotateX(-Math.PI / 2)
        .rotateY(Math.PI / 2)
        .translate(0, y0, 0),
      BASALT,
      (x, y, z, nx, ny) =>
        Math.abs(ny) > 0.5 ? [x, z, 0] : [Math.abs(nx) > 0.6 ? z : x, y, 0]
    );
  };
  list.push(
    shape(0.35, -20, -8.6),
    shape(0, -8.6, -7.9),
    shape(-0.5, -7.9, -7.6)
  );
  for (const s of [-1, 1])
    list.push(block(1.5, 0.7, 1.6, s * TRUSS, -7.4, 0, 0x4a4a47, false));
  return join(list);
}

export const BORE = { half: 4.7, wall: 2.3 };

function bore(k: number): [x: number, y: number] {
  const { half, wall } = BORE;
  const total = 2 * wall + Math.PI * half;
  const s = k * total;
  if (s < wall) return [-half, s];
  if (s > total - wall) return [half, total - s];
  const a = Math.PI - (s - wall) / half;
  return [Math.cos(a) * half, wall + Math.sin(a) * half];
}

const turn = (d: number) => -0.0042 * d * d;

export function lining(length = 84): BufferGeometry {
  const around = 34;
  const along = 40;
  const position: number[] = [];
  const face: number[] = [];
  const { half, wall } = BORE;
  const total = 2 * wall + Math.PI * half;
  const point = (i: number, j: number) => {
    const [x, y] = bore(i / around);
    const d = (j / along) * length;
    const rib = d % 12 < 0.01 ? 0 : 0;
    position.push(x * (1 - rib) + turn(d), y, -d);
    face.push(d, (i / around) * total, 0);
  };
  for (let j = 0; j < along; j++)
    for (let i = 0; i < around; i++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const)
        point(i + a, j + b);
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3)
  );
  geometry.computeVertexNormals();
  geometry.setAttribute(
    "aFace",
    new BufferAttribute(new Float32Array(face), 3)
  );
  const count = position.length / 3;
  geometry.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(count * 3).fill(0.13), 3)
  );
  const list = [geometry];
  for (let d = 6; d < length; d += 12)
    for (const s of [-1, 1])
      list.push(
        recess(
          1.3,
          2.3,
          s * (half - 0.05) + turn(d),
          0,
          -d,
          (-s * Math.PI) / 2,
          0.06,
          0x060505
        )
      );
  return join(list);
}

export const boreAt = turn;

export function facade(): BufferGeometry {
  const wall = new Shape();
  wall.moveTo(-13, -2);
  wall.lineTo(-13, 9.6);
  wall.lineTo(-6.6, 11.6);
  wall.lineTo(6.6, 11.6);
  wall.lineTo(13, 9.6);
  wall.lineTo(13, -2);
  const mouth = new Path();
  const { half, wall: side } = BORE;
  mouth.moveTo(-half, -1.9);
  mouth.lineTo(-half, side);
  mouth.absarc(0, side, half, Math.PI, 0, true);
  mouth.lineTo(half, -1.9);
  wall.holes.push(mouth);
  const list = [
    paint(
      new ExtrudeGeometry(wall, {
        depth: 1.4,
        bevelEnabled: false,
        curveSegments: 18,
      }).translate(0, 0, -0.2),
      0x7a6f60,
      (x, y, z, nx) => [Math.abs(nx) > 0.6 ? z : x, y, 0]
    ),
    block(14.6, 0.7, 2, 0, 11.8, 0.6, 0x857a69),
  ];
  for (let k = 0; k < 17; k++) {
    const a = (k / 16) * Math.PI;
    const wedge = block(0.86, 1.05, 0.5, 0, half + 0.5, 1.2, 0x8d8272, false)
      .rotateZ(a - Math.PI / 2)
      .translate(0, side, 0);
    list.push(wedge);
  }
  return join(list);
}

export interface Bridge {
  root: Group;
  mid: Group;
  west: Group;
  east: Group;
  whole: Mesh;
  broken: Mesh;
  stone: Mesh[];
}

export const WOUND = { z: -76, reach: 13 };

const tear = (x: number, z: number) => {
  const d = Math.hypot((x - 1.6) * 1.25, (z - WOUND.z) * 0.62);
  return Math.exp(-((d / 4.4) ** 2)) * 1.25;
};

export async function createBridge(stage: CineStage): Promise<Bridge> {
  const root = new Group();
  root.scale.setScalar(M);
  root.position.y = DECK * M;
  const mid = new Group();
  const west = new Group();
  const east = new Group();
  root.add(mid, west, east);
  mid.add(clad(stage, archSpan(), "iron"));
  await stage.breathe();
  const side = sideSpan();
  west.add(clad(stage, side, "iron"));
  east.add(clad(stage, side, "iron"));
  east.rotation.y = Math.PI;
  await stage.breathe();
  const a = WOUND.z - WOUND.reach;
  const b = WOUND.z + WOUND.reach;
  const boards = planks(PIER, END, 3);
  west.add(
    clad(stage, boards, "timber"),
    clad(stage, rails(PIER, END), "iron")
  );
  await stage.breathe();
  mid.add(
    clad(stage, planks(b, PIER, 9), "timber"),
    clad(stage, rails(-PIER, PIER), "iron")
  );
  east.add(
    clad(stage, planks(-a, END, 17), "timber"),
    clad(stage, rails(PIER, END), "iron")
  );
  await stage.breathe();
  const whole = clad(stage, planks(a, b, 23), "timber");
  const broken = clad(stage, planks(a, b, 23, tear), "timber");
  broken.visible = false;
  mid.add(whole, broken);
  const stone: Mesh[] = [];
  const set = (mesh: Mesh, x: number, y: number, z: number, yaw = 0) => {
    mesh.scale.setScalar(M);
    mesh.position.set(x * M, y * M, z * M);
    mesh.rotation.y = yaw;
    stage.scene.add(mesh);
    stone.push(mesh);
  };
  const keep = towers();
  await stage.breathe();
  set(clad(stage, keep, "masonry"), 0, DECK, TOWER);
  set(clad(stage, keep, "masonry"), 0, DECK, -TOWER, Math.PI);
  const base = pier();
  set(clad(stage, base, "masonry"), 0, DECK, PIER);
  set(clad(stage, base, "masonry"), 0, DECK, -PIER);
  const ramp = viaduct(22);
  set(clad(stage, ramp, "masonry"), 0, DECK, TOWER);
  set(clad(stage, ramp, "masonry"), 0, DECK, -TOWER, Math.PI);
  set(clad(stage, facade(), "masonry"), 0, DECK, PORTAL);
  stage.scene.add(root);
  return { root, mid, west, east, whole, broken, stone };
}

export function insideOut(mesh: Mesh) {
  (mesh.material as MeshLambertMaterial).side = DoubleSide;
  return mesh;
}

export function loosePlank(): BufferGeometry {
  return bar([-1.9, 0, 0], [1.9, 0, 0], 0.235, 0.07, 0x7a6b57);
}

export function drumBarrel(): BufferGeometry {
  return paint(
    new CylinderGeometry(0.29, 0.29, 0.88, 14).translate(0, 0.44, 0),
    0x474a3c
  );
}
