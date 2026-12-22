import { type PerspectiveCamera, Vector3 } from "three";
import { rig, type Shot } from "../cine/shots";

export type Floor = (x: number, z: number, t: number) => number;

interface Vantage {
  yaw: number;
  pitch: number;
  reach: number;
  fov: number;
  pan: Vector3;
}

const PITCH_MAX = 1.48;
const RETURN_SECONDS = 0.9;
const GLIDE = 11;
const TAU = Math.PI * 2;

const vantage = (): Vantage => ({
  yaw: 0,
  pitch: 0,
  reach: 1,
  fov: 34,
  pan: new Vector3(),
});

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

function copy(from: Vantage, to: Vantage) {
  to.yaw = from.yaw;
  to.pitch = from.pitch;
  to.reach = from.reach;
  to.fov = from.fov;
  to.pan.copy(from.pan);
}

export class FreeCamera {
  free = false;
  floor: Floor = () => 0;
  private weight = 0;
  private returning = 0;
  private held = false;
  private known = false;
  private slid = false;
  private shot: Shot | null = null;
  private t = 0;
  private clearance = 0;
  private readonly film = vantage();
  private readonly goal = vantage();
  private readonly now = vantage();
  private readonly shown = vantage();
  private readonly entry = vantage();
  private readonly center = new Vector3();
  private readonly ahead = new Vector3();
  private readonly side = new Vector3();
  private readonly up = new Vector3();

  constructor(
    private readonly smooth: boolean,
    private readonly changed: (free: boolean) => void
  ) {}

  attach() {
    rig.apply = this.apply;
  }

  detach() {
    if (rig.apply === this.apply) rig.apply = null;
    this.reset();
  }

  reset() {
    this.weight = 0;
    this.returning = 0;
    this.held = false;
    this.known = false;
    this.shot = null;
    this.set(false);
  }

  private set(free: boolean) {
    if (free === this.free) return;
    this.free = free;
    this.changed(free);
  }

  clock(t: number) {
    this.t = t;
  }

  grab() {
    if (!this.known) return false;
    this.held = true;
    if (this.weight === 1 && !this.returning) return true;
    this.enter(this.weight > 0 ? this.shown : this.film);
    return true;
  }

  release() {
    this.held = false;
  }

  private enter(from: Vantage) {
    copy(from, this.goal);
    copy(from, this.now);
    copy(this.film, this.entry);
    this.weight = 1;
    this.returning = 0;
    this.slid = false;
    this.clearance = Infinity;
    this.set(true);
  }

  recenter() {
    if (!this.free) return;
    this.held = false;
    copy(this.now, this.goal);
    this.set(false);
    if (this.smooth) this.returning = 1;
    else this.weight = 0;
  }

  orbit(yaw: number, pitch: number) {
    const { goal, entry } = this;
    const limit = this.shot?.orbit;
    if (!this.slid)
      goal.pan.multiplyScalar(
        Math.exp(-1.8 * (Math.abs(yaw) + Math.abs(pitch)))
      );
    goal.yaw += yaw;
    if (limit?.yaw !== undefined) {
      const [left, right] =
        typeof limit.yaw === "number" ? [-limit.yaw, limit.yaw] : limit.yaw;
      goal.yaw = clamp(goal.yaw, entry.yaw + left, entry.yaw + right);
    }
    const [low, high] = limit?.pitch ?? [-PITCH_MAX, PITCH_MAX];
    goal.pitch = clamp(
      goal.pitch + pitch,
      Math.min(low, entry.pitch),
      Math.max(high, entry.pitch)
    );
  }

  zoom(factor: number) {
    const { goal, entry } = this;
    const [near, far] = this.shot?.orbit?.zoom ?? [0.25, 2.2];
    const reach = clamp(
      goal.reach * factor,
      entry.reach * near,
      entry.reach * far
    );
    if (!this.slid) goal.pan.multiplyScalar(reach / goal.reach);
    goal.reach = reach;
  }

  slide(dx: number, dy: number) {
    const { goal, now, entry } = this;
    this.slid = true;
    const span = 2 * now.reach * Math.tan((now.fov * Math.PI) / 360);
    this.side.set(Math.cos(now.yaw), 0, -Math.sin(now.yaw));
    this.ahead.set(
      Math.sin(now.yaw) * Math.cos(now.pitch),
      Math.sin(now.pitch),
      Math.cos(now.yaw) * Math.cos(now.pitch)
    );
    this.up.crossVectors(this.ahead, this.side);
    goal.pan
      .addScaledVector(this.side, -dx * span)
      .addScaledVector(this.up, dy * span);
    const reach = entry.reach * (this.shot?.orbit?.pan ?? 0.6);
    this.side.copy(goal.pan).sub(entry.pan).clampLength(0, reach);
    goal.pan.copy(entry.pan).add(this.side);
  }

  step(dt: number): boolean {
    if (this.returning) {
      this.returning = Math.max(0, this.returning - dt / RETURN_SECONDS);
      const u = this.returning;
      this.weight = u * u * (3 - 2 * u);
      return true;
    }
    if (!this.free) return false;
    const { goal, now } = this;
    const k = this.smooth ? 1 - Math.exp(-dt * GLIDE) : 1;
    const rest =
      Math.abs(goal.yaw - now.yaw) +
      Math.abs(goal.pitch - now.pitch) +
      Math.abs(goal.reach / now.reach - 1) +
      goal.pan.distanceTo(now.pan) / now.reach;
    if (rest < 0.0002) return false;
    now.yaw = mix(now.yaw, goal.yaw, k);
    now.pitch = mix(now.pitch, goal.pitch, k);
    now.reach = mix(now.reach, goal.reach, k);
    now.pan.lerp(goal.pan, k);
    return true;
  }

  private apply = (camera: PerspectiveCamera, pivot: Vector3, shot: Shot) => {
    const { film } = this;
    camera.getWorldDirection(this.ahead);
    const eye = camera.position;
    const range = eye.distanceTo(pivot);
    const depth = this.side.copy(pivot).sub(eye).dot(this.ahead);
    film.reach = Math.max(depth, range * 0.35, 1e-4);
    this.center.copy(eye).addScaledVector(this.ahead, film.reach);
    film.pan.copy(this.center).sub(pivot);
    film.yaw = Math.atan2(-this.ahead.x, -this.ahead.z);
    film.pitch = Math.asin(clamp(-this.ahead.y, -1, 1));
    film.fov = camera.fov;
    this.known = true;

    if (shot !== this.shot) {
      this.shot = shot;
      if (this.weight > 0) {
        if (this.held || this.free) this.enter(film);
        else {
          this.weight = 0;
          this.returning = 0;
          this.set(false);
        }
      }
    }
    if (this.weight <= 0) return;

    const { now, shown } = this;
    const u = this.weight;
    const turn = ((((now.yaw - film.yaw) % TAU) + TAU * 1.5) % TAU) - Math.PI;
    shown.yaw = film.yaw + turn * u;
    shown.pitch = mix(film.pitch, now.pitch, u);
    shown.reach = film.reach * (now.reach / film.reach) ** u;
    shown.fov = mix(film.fov, now.fov, u);
    shown.pan.lerpVectors(film.pan, now.pan, u);

    this.center.copy(pivot).add(shown.pan);
    const margin = Math.max(camera.near * 1.6, shown.reach * 0.035);
    if (this.clearance === Infinity)
      this.clearance = eye.y - this.floor(eye.x, eye.z, this.t);
    const clear = Math.min(margin, this.clearance);
    for (let i = 0; i < 3; i++) {
      this.place(eye, shown);
      const lack = this.floor(eye.x, eye.z, this.t) + clear - eye.y;
      if (lack <= 0 || u < 1) break;
      const sine = (eye.y + lack - this.center.y) / shown.reach;
      if (Math.abs(sine) >= 0.999) {
        eye.y += lack;
        break;
      }
      shown.pitch = Math.asin(sine);
      now.pitch = shown.pitch;
      this.goal.pitch = Math.max(this.goal.pitch, shown.pitch);
      this.place(eye, shown);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(this.center);
    camera.fov = shown.fov;
    camera.near *= clamp(shown.reach / film.reach, 0.2, 1);
    camera.far *= Math.max(1, shown.reach / film.reach);
  };

  private place(eye: Vector3, at: Vantage) {
    const flat = Math.cos(at.pitch) * at.reach;
    eye.set(
      this.center.x + Math.sin(at.yaw) * flat,
      this.center.y + Math.sin(at.pitch) * at.reach,
      this.center.z + Math.cos(at.yaw) * flat
    );
  }
}
