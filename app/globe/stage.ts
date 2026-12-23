import { Vector3 } from "three";
import type { MapModel } from "./arsenal/map";
import type { CraftLayer, Pose } from "./craft-layer";
import { type EffectLayer, WAKE_WIDTH } from "./effects";
import type { LandMask } from "./land-mask";

export const SEA = 1.0002;
const WAKE = 1;
const LAND = 1.0016;
const PLANE_TILT = 0.3;
const SHIP_TILT = 0.75;

export function smooth(a: number, b: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function approach(value: number, target: number, step: number): number {
  return value < target
    ? Math.min(target, value + step)
    : Math.max(target, value - step);
}

export interface Hull {
  at: Vector3;
  forward: Vector3;
  size: number;
  /** Way made each second, once it has been seen moving. */
  pace: number;
}

let rolls = 0;
/** Even spread between 0 and 1, the same on every visit. */
export function chance(): number {
  return (++rolls * 0.61803398875) % 1;
}

/** What a unit needs to be drawn this frame, shared by formations and fights. */
export class Stage {
  time = 0;
  dt = 0;
  /** Globe units per screen pixel at the centre of the view. */
  px = 0.001;
  /** Growth of every craft at this zoom. */
  scale = 1;
  horizon = 0.3;
  airSpeed = 0;
  seaSpeed = 0;
  still = false;
  /** While set, every ship drawn is also written here. */
  log: Hull[] | null = null;
  /** Width of the coloured edge, in globe units. */
  edge = 0;
  private readonly pixels = new Map<MapModel, number>();
  readonly eye = new Vector3(0, 0, 1);
  readonly north = new Vector3(0, 1, 0);
  private readonly cast = new Vector3();
  private readonly pose: Pose = {
    at: new Vector3(),
    forward: new Vector3(),
    radius: 1,
    size: 1,
    opacity: 1,
    roll: 0,
    pitch: 0,
    sink: 0,
    burn: 0,
    tilt: 0,
    tint: 0xffffff,
    sea: false,
    rim: 0,
    edge: 0,
  };

  constructor(
    readonly craft: CraftLayer,
    readonly fx: EffectLayer,
    readonly mask: LandMask
  ) {}

  /** Size on the globe: true to scale between crafts, but compressed. */
  size(model: MapModel, kind: "air" | "sea" | "land"): number {
    let pixels = this.pixels.get(model);
    if (pixels === undefined) {
      const metres = kind === "land" ? 0 : this.craft.metres(model);
      pixels =
        kind === "land"
          ? model === "infantry"
            ? 15
            : 18
          : kind === "air"
            ? Math.min(42, 19 * (metres / 10) ** 0.42)
            : 27 * (Math.max(metres, 92) / 130) ** 0.55;
      this.pixels.set(model, pixels);
    }
    return pixels * this.scale * this.px;
  }

  fade(at: Vector3): number {
    return smooth(this.horizon, this.horizon + 0.14, at.dot(this.eye));
  }

  plane(
    model: MapModel,
    at: Vector3,
    forward: Vector3,
    size: number,
    alpha: number,
    bank = 0,
    { lift = 1, pitch = 0, burn = 0, bend = 0, trail = 0, rim = 0 } = {}
  ) {
    const opacity = alpha * this.fade(at);
    if (opacity <= 0.004) return;
    const height = (0.2 + 0.55 * lift) * size * 0.8 + 9 * this.px * lift;
    const p = this.pose;
    p.at.copy(at);
    p.forward.copy(forward);
    p.radius = 1.0008 + height;
    p.size = size;
    p.opacity = opacity;
    p.roll = bank;
    p.pitch = pitch;
    p.sink = 0;
    p.burn = burn;
    p.tilt = PLANE_TILT;
    p.tint = 0xffffff;
    p.sea = false;
    p.rim = rim;
    p.edge = rim ? this.edge : 0;
    this.craft.put(model, p);
    const c = this.cast.copy(this.north).multiplyScalar(-0.75);
    c.addScaledVector(p.forward.crossVectors(this.north, this.eye), 0.55);
    c.addScaledVector(at, -c.dot(at)).multiplyScalar(height * 0.62);
    c.add(at).normalize();
    this.craft.shade(model, c, forward, LAND, size, opacity * 0.24);
    if (trail && !this.still)
      this.fx.wake(
        at,
        p.radius,
        forward,
        size * 3.4,
        size * 0.3,
        bend,
        opacity * trail,
        2
      );
    const strain = Math.abs(bank) - 0.66;
    if (strain > 0 && !this.still)
      this.fx.wake(
        at,
        p.radius,
        forward,
        size * 1.3,
        size * 0.48,
        bend,
        opacity * Math.min(0.5, strain * 1.8),
        1
      );
  }

  /** Radius a plane is drawn at, for its gunfire and smoke. */
  altitude(size: number, lift = 1): number {
    return 1.0008 + (0.2 + 0.55 * lift) * size * 0.8 + 9 * this.px * lift;
  }

  ship(
    model: MapModel,
    at: Vector3,
    forward: Vector3,
    size: number,
    alpha: number,
    way: number,
    {
      sink = 0,
      burn = 0,
      roll = 0,
      pitch = 0,
      bend = 0,
      seed = 0,
      rim = 0,
    } = {}
  ) {
    const opacity = alpha * this.fade(at);
    if (opacity <= 0.004) return;
    this.log?.push({
      at: at.clone(),
      forward: forward.clone(),
      size,
      pace: 0,
    });
    const p = this.pose;
    p.at.copy(at);
    p.forward.copy(forward);
    p.radius =
      SEA + Math.abs(forward.dot(this.north)) * size * 0.32 + size * 0.05;
    p.size = size;
    p.opacity = opacity;
    p.roll = roll;
    p.pitch = pitch;
    p.sink = sink;
    p.burn = burn;
    p.tilt = SHIP_TILT;
    p.tint = 0xffffff;
    p.sea = true;
    p.rim = rim;
    p.edge = rim ? this.edge * 0.8 : 0;
    this.craft.put(model, p);
    if (way <= 0.03 || this.still) return;
    this.cast
      .copy(at)
      .addScaledVector(forward, size * 0.5)
      .normalize();
    this.fx.wake(
      this.cast,
      WAKE,
      forward,
      size * (1.6 + 0.6 * way),
      size * WAKE_WIDTH,
      bend,
      opacity * Math.min(1, way) * 0.62,
      0,
      seed
    );
  }

  soldier(
    model: MapModel,
    at: Vector3,
    forward: Vector3,
    size: number,
    alpha: number,
    tint: number,
    lift = 0
  ) {
    const opacity = alpha * this.fade(at);
    if (opacity <= 0.004) return;
    const p = this.pose;
    p.at.copy(at);
    p.forward.copy(forward);
    p.radius = LAND + size * 0.3 + lift;
    p.size = size;
    p.opacity = opacity;
    p.roll = p.pitch = p.sink = p.burn = 0;
    p.tilt = 0.8;
    p.tint = tint;
    p.sea = false;
    p.edge = 0;
    this.craft.put(model, p);
    if (model === "turret") return;
    this.craft.shade(model, at, forward, LAND, size, opacity * 0.42);
  }
}
