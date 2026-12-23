import { BufferAttribute, BufferGeometry, LatheGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  bystander,
  infantry,
  type Kit,
  type Pose,
  Ranks,
  type Stance,
} from "./men";
import type { CineStage } from "./stage";
import { fuse } from "./superfort";

export const GI: Kit = {
  cloth: 0x575037,
  coat: 0x565139,
  web: 0x79714f,
  helmet: 0x3d4030,
  skin: 0xa07a60,
  boot: 0x38281c,
  wood: 0x523722,
  steel: 0x2a2b2c,
  hair: 0x2c2118,
};

export const LANDSER: Kit = {
  cloth: 0x4b5046,
  coat: 0x4a4f45,
  web: 0x2b2722,
  helmet: 0x373b37,
  skin: 0x9c765d,
  boot: 0x181512,
  wood: 0x4a3221,
  steel: 0x2a2b2c,
  hair: 0x2c2118,
};

const M1: [r: number, y: number][] = [
  [0.121, 0.004],
  [0.137, -0.006],
  [0.139, 0.002],
  [0.13, 0.024],
  [0.126, 0.062],
  [0.113, 0.103],
  [0.086, 0.137],
  [0.045, 0.156],
  [0, 0.161],
];
const M42: [r: number, y: number][] = [
  [0.128, -0.036],
  [0.147, -0.046],
  [0.148, -0.038],
  [0.128, 0.018],
  [0.123, 0.062],
  [0.11, 0.104],
  [0.082, 0.138],
  [0.042, 0.153],
  [0, 0.157],
];

export function helmet(german: boolean, sides = 16): BufferGeometry {
  const rows = (german ? M42 : M1).filter((_, i) => sides > 8 || i % 2 === 0);
  const geometry = new LatheGeometry(
    rows.map(([r, y]) => new Vector2(r, y)),
    sides
  ).scale(0.94, 1, 1.1);
  if (german) {
    const p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i++)
      if (p.getY(i) < 0.01 && p.getZ(i) > 0.05)
        p.setXYZ(i, p.getX(i), p.getY(i) + 0.026, p.getZ(i) * 1.03);
    geometry.computeVertexNormals();
  }
  return geometry;
}

function noBayonet(geometry: BufferGeometry) {
  const names = Object.keys(geometry.attributes);
  const p = geometry.getAttribute("position");
  const keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    let spike = true;
    for (let k = i; k < i + 3; k++)
      if (p.getX(k) > -0.47 || p.getY(k) < 1.57) spike = false;
    if (!spike) keep.push(i, i + 1, i + 2);
  }
  const out = new BufferGeometry();
  for (const name of names) {
    const from = geometry.getAttribute(name) as BufferAttribute;
    const size = from.itemSize;
    const data = new Float32Array(keep.length * size);
    keep.forEach((i, j) => {
      for (let c = 0; c < size; c++)
        data[j * size + c] = from.array[i * size + c]!;
    });
    out.setAttribute(name, new BufferAttribute(data, size));
  }
  geometry.dispose();
  return out;
}

export function trooper(pose: Pose, german = false): BufferGeometry {
  const { fine = true, kit = GI } = pose;
  const man = noBayonet(infantry({ ...pose, bare: true }));
  const hat = fuse([
    [
      helmet(german, fine ? 16 : 8)
        .rotateX(0.04)
        .translate(0, 1.7, 0.004),
      kit.helmet,
    ],
  ]);
  const count = hat.getAttribute("position").count;
  const tags = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) tags[i * 2] = 4;
  hat.setAttribute("aLimb", new BufferAttribute(tags, 2));
  const merged = mergeGeometries([man, hat], false)!;
  man.dispose();
  hat.dispose();
  return merged;
}

function speck(seed: number, kit: Kit) {
  const geometry = fuse([], bystander(0, 0, 0, seed, kit));
  geometry.setAttribute(
    "aLimb",
    new BufferAttribute(
      new Float32Array(geometry.getAttribute("position").count * 2),
      2
    )
  );
  return geometry;
}

export class Squad {
  private readonly tiers: Ranks[][];
  private eye: readonly [number, number, number] = [0, 0, 0];

  constructor(
    stage: CineStage,
    poses: Pose[],
    counts: readonly [near: number, mid: number, far: number],
    private readonly reach: readonly [number, number] = [0.016, 0.075],
    german = false
  ) {
    const kit = poses[0]?.kit ?? GI;
    this.tiers = [
      poses.map((pose) => new Ranks(stage, trooper(pose, german), counts[0])),
      poses.map(
        (pose) =>
          new Ranks(stage, trooper({ ...pose, fine: false }, german), counts[1])
      ),
      [2.7, 7.7].map((seed) => new Ranks(stage, speck(seed, kit), counts[2])),
    ];
  }

  begin(eye: readonly [number, number, number]) {
    this.eye = eye;
    for (const tier of this.tiers) for (const ranks of tier) ranks.begin();
  }

  put(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pose: number,
    stance: Stance = {}
  ) {
    const [ex, ey, ez] = this.eye;
    const away = Math.hypot(x - ex, y - ey, z - ez);
    const first = away < this.reach[0] ? 0 : away < this.reach[1] ? 1 : 2;
    for (let k = first; k < 3; k++) {
      const tier = this.tiers[k]!;
      const ranks = tier[pose % tier.length]!;
      if (ranks.full) continue;
      ranks.put(x, y, z, yaw, stance);
      return;
    }
  }

  end() {
    for (const tier of this.tiers) for (const ranks of tier) ranks.end();
  }
}
