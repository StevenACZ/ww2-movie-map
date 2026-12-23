import { BufferAttribute, type BufferGeometry, type Mesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, type Part } from "../../arsenal/parts";
import { bomber } from "./aircraft";
import type { Env } from "./env";
import { fuse } from "./superfort";

const BLACK = 0x15171a;

type Stroke = readonly [
  y: number,
  z: number,
  h: number,
  l: number,
  turn: number,
  x: number,
];

function nine(): Stroke[] {
  const list: Stroke[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    list.push([
      0.1185 + Math.cos(a) * 0.0088,
      Math.sin(a) * 0.0078,
      0.0042,
      0.0044,
      Math.PI / 2 - a,
      0.0066,
    ]);
  }
  list.push([0.1085, -0.0074, 0.021, 0.0042, 0, 0.0066]);
  list.push([0.0985, -0.002, 0.0042, 0.012, 0, 0.0066]);
  return list;
}

const MARKS: Stroke[] = [
  [0.177, 0, 0.041, 0.0056, 0.56, 0.0046],
  [0.177, 0, 0.041, 0.0056, -0.56, 0.0046],
  [0.1395, 0, 0.0034, 0.017, 0, 0.0058],
  [0.1425, 0, 0.0034, 0.0128, 0, 0.0058],
  [0.1455, 0, 0.0034, 0.0086, 0, 0.0058],
  [0.1485, 0, 0.0034, 0.0044, 0, 0.0058],
  ...nine(),
];

function clean(geometry: BufferGeometry) {
  const place = geometry.getAttribute("position");
  const paint = geometry.getAttribute("color");
  const keep: number[] = [];
  for (let i = 0; i < place.count; i += 3) {
    let mark = true;
    for (let k = i; k < i + 3; k++)
      mark &&=
        paint.getX(k) < 0.08 &&
        Math.abs(place.getX(k)) < 0.012 &&
        place.getY(k) > 0.08 &&
        place.getZ(k) < -0.36;
    if (!mark) keep.push(i, i + 1, i + 2);
  }
  for (const name of Object.keys(geometry.attributes)) {
    const from = geometry.getAttribute(name);
    const size = from.itemSize;
    const data = new Float32Array(keep.length * size);
    for (const [j, i] of keep.entries())
      for (let k = 0; k < size; k++)
        data[j * size + k] = from.array[i * size + k]!;
    geometry.setAttribute(name, new BufferAttribute(data, size));
  }
  return geometry;
}

export function dinahMight(env: Env) {
  const group = bomber(env, true, "circle-r");
  const body = group.children[0] as Mesh<BufferGeometry>;
  const marks: Part[] = [];
  for (const side of [-1, 1])
    for (const [y, z, h, l, turn, x] of MARKS)
      marks.push(
        box(0.0014, h, l, BLACK, {
          x: side * x,
          y,
          z: -0.419 - (y - 0.125) * 0.16 + z * side,
          rx: turn * side,
        })
      );
  const plain = clean(body.geometry);
  body.geometry = mergeGeometries([plain, fuse([], marks)], false)!;
  plain.dispose();
  return group;
}
