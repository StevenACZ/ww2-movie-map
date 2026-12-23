import { Kit } from "./map-kit";

export type LandModel = "tank" | "turret" | "rhomboid" | "infantry";

const RUBBER = 0x4a4a42;
const PAINT = 0xffffff;

function tank() {
  const k = new Kit();
  k.box(0, 0.1, 0, 0.86, 0.18, 0.46, PAINT, 0.94);
  for (const z of [0.29, -0.29]) {
    k.box(0, 0.01, z, 1, 0.17, 0.14, RUBBER, 0.86);
    k.box(0, 0.18, z, 0.96, 0.03, 0.16, 0xc8c8c8);
  }
  k.box(-0.34, 0.28, 0, 0.18, 0.04, 0.3, 0x9a9a9a);
  return k;
}

function turret() {
  const k = new Kit();
  k.post(0, 0.28, 0, 0.22, 0.15, 0xf0f0f0, { top: 0.17, long: 1.15 });
  k.box(-0.22, 0.31, 0, 0.14, 0.09, 0.2, 0xc8c8c8);
  k.box(0.42, 0.34, 0, 0.5, 0.05, 0.05, 0x8c8c8c);
  k.post(-0.04, 0.43, 0.06, 0.06, 0.04, 0xb0b0b0);
  return k;
}

function rhomboid() {
  const k = new Kit();
  const side = [
    [0.5, 0.26],
    [0.38, 0.38],
    [-0.3, 0.36],
    [-0.5, 0.16],
    [-0.42, 0.02],
    [0.2, 0.02],
  ];
  for (const z of [0.2, -0.2]) k.plate(side, z, 0.05, 0xb4b4b4);
  k.box(-0.02, 0.06, 0, 0.74, 0.26, 0.32, PAINT);
  k.box(0.2, 0.32, 0, 0.18, 0.1, 0.26, 0xe0e0e0);
  for (const z of [0.3, -0.3]) {
    k.box(0.04, 0.14, z, 0.26, 0.14, 0.12, PAINT, 0.9);
    k.box(0.24, 0.2, z, 0.2, 0.035, 0.035, 0x8c8c8c);
  }
  return k;
}

function infantry() {
  const k = new Kit();
  for (const z of [0.07, -0.07]) k.box(0, 0, z, 0.15, 0.36, 0.1, 0x8a8a8a);
  k.box(0, 0.34, 0, 0.2, 0.38, 0.3, PAINT, 0.9);
  k.box(-0.15, 0.46, 0, 0.12, 0.24, 0.22, 0xa8a8a8);
  k.post(0.01, 0.7, 0, 0.08, 0.14, 0xd8c0a0, { sides: 6 });
  k.post(0, 0.82, 0, 0.14, 0.09, 0x9a9a9a, { top: 0.06 });
  k.box(0.03, 0.5, 0.17, 0.05, 0.5, 0.04, 0x6a5a40);
  return k;
}

const BUILD: Record<LandModel, () => Kit> = {
  tank,
  turret,
  rhomboid,
  infantry,
};

export function isLand(id: string): id is LandModel {
  return id in BUILD;
}

export function buildLand(id: LandModel) {
  const k = BUILD[id]();
  return { geometry: k.build(1), metres: 7 };
}
