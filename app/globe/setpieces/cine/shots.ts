import type { PerspectiveCamera } from "three";
import { Vector3 } from "three";

export type Key = [at: number, x: number, y: number, z: number];

export interface Reins {
  at?: Vector3;
  yaw?: number | [low: number, high: number];
  pitch?: [low: number, high: number];
  zoom?: [near: number, far: number];
  pan?: number;
}

export interface Shot {
  at: number;
  name?: { en: string; es: string };
  orbit?: Reins;
  eye: Key[];
  look: Key[];
  fov?: [at: number, value: number][];
  near?: number;
  far?: number;
  focus?: Vector3;
  follow?: Key[];
  tall?: number | [at: number, value: number][];
}

export function track(
  keys: readonly (readonly number[])[],
  index: number,
  t: number
) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]![0]! <= t) i++;
  const a = keys[i]!;
  const b = keys[Math.min(i + 1, keys.length - 1)]!;
  if (a === b || t <= a[0]!) return a[index]!;
  if (t >= b[0]!) return b[index]!;
  const span = b[0]! - a[0]!;
  const u = (t - a[0]!) / span;
  const prev = keys[i - 1];
  const next = keys[i + 2];
  const flat = b[index]! - a[index]!;
  const m0 = prev
    ? ((b[index]! - prev[index]!) / (b[0]! - prev[0]!)) * span
    : flat;
  const m1 = next
    ? ((next[index]! - a[index]!) / (next[0]! - a[0]!)) * span
    : flat;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * a[index]! +
    (u3 - 2 * u2 + u) * m0 +
    (3 * u2 - 2 * u3) * b[index]! +
    (u3 - u2) * m1
  );
}

const target = new Vector3();
const aside = new Vector3();
const pivot = new Vector3();

export const rig: {
  apply:
    ((camera: PerspectiveCamera, pivot: Vector3, shot: Shot) => void) | null;
} = { apply: null };

export function center(shot: Shot, x: number, y: number, z: number) {
  shot.orbit ??= {};
  (shot.orbit.at ??= new Vector3()).set(x, y, z);
}

export function shotIndex(shots: readonly Shot[], t: number) {
  let index = 0;
  for (let i = 1; i < shots.length; i++) if (t >= shots[i]!.at) index = i;
  return index;
}

export function frameShot(
  camera: PerspectiveCamera,
  shot: Shot,
  t: number,
  shake = 0
) {
  camera.position.set(
    track(shot.eye, 1, t),
    track(shot.eye, 2, t),
    track(shot.eye, 3, t)
  );
  target.set(
    track(shot.look, 1, t),
    track(shot.look, 2, t),
    track(shot.look, 3, t)
  );
  const upright = ramp(1.25, 1, camera.aspect);
  pivot.copy(shot.orbit?.at ?? shot.focus ?? target);
  if (shot.focus) target.lerp(shot.focus, upright);
  if (shot.follow) {
    aside.set(
      track(shot.follow, 1, t),
      track(shot.follow, 2, t),
      track(shot.follow, 3, t)
    );
    if (!shot.orbit?.at) pivot.copy(aside);
    target.lerp(aside, upright);
  }
  const reach = camera.position.distanceTo(target);
  const sway = 0.0016 * reach;
  target.x += Math.sin(t * 0.43 + 1) * sway;
  target.y += Math.sin(t * 0.57) * sway;
  if (shake > 0) {
    target.x += (Math.sin(t * 47) + Math.sin(t * 83 + 2) * 0.5) * shake * reach;
    target.y +=
      (Math.sin(t * 61 + 1) + Math.sin(t * 97 + 4) * 0.5) * shake * reach;
  }
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
  const fov = shot.fov ? track(shot.fov, 1, t) : 34;
  const tall =
    typeof shot.tall === "object" ? track(shot.tall, 1, t) : (shot.tall ?? 1);
  const wide =
    Math.max(1, Math.min(1.75, (1.25 / camera.aspect) ** 0.62)) *
    (1 + (tall - 1) * upright);
  camera.fov =
    (Math.atan(Math.tan((fov * Math.PI) / 360) * wide) * 360) / Math.PI;
  camera.near = shot.near ?? 0.02;
  camera.far = shot.far ?? 160;
  rig.apply?.(camera, pivot, shot);
  camera.updateMatrixWorld();
}

export function ramp(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function noise(n: number) {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}
