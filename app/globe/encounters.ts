import { Vector3 } from "three";
import type { MapModel } from "./arsenal/map";
import { FX } from "./effects";
import { approach, chance, SEA, smooth, type Stage } from "./stage";

export interface SeatPose {
  at: Vector3;
  forward: Vector3;
  alpha: number;
}

/** The formation a fight happens to, seen from the fight. */
export interface Company {
  readonly seats: { model: MapModel; escort: boolean; lat: number }[];
  /** Where a seat is, or will be after sailing `ahead` globe units. */
  pose(seat: number, ahead: number, out: SeatPose): SeatPose;
  sizeOf(seat: number): number;
  /** Whether the ship of a seat is in sight, not hidden by a coast. */
  shown(seat: number): boolean;
  readonly speed: number;
  /** Holding its place for want of water to circle in. */
  readonly anchored: boolean;
  /** Edge colours of the formation and of its enemy. */
  readonly rim: number;
  readonly rival: number;
}

export interface SeatState {
  /** Drawn by the fight instead of the formation. */
  taken: boolean;
  /** Distance lost since the hit. */
  lag: number;
  sink: number;
  burn: number;
  roll: number;
  pitch: number;
  alpha: number;
}

const TORPEDO_PLANES = /^(kate|avenger|swordfish|betty|sm79)$/;
const MAX_TURN = 1.6;

const pose = (): SeatPose => ({
  at: new Vector3(),
  forward: new Vector3(),
  alpha: 1,
});

/** A plane or ship off its station: it only moves along its own heading. */
class Actor {
  readonly at = new Vector3();
  readonly dir = new Vector3();
  turn = 0;
  speed = 0;
  alpha = 0;
  lift = 1;
  pitch = 0;
  sink = 0;
  burn = 0;
  mode = "in";
  since = 0;
  side = 1;
  next = 0;
  join = 0;
  private readonly right = new Vector3();
  private readonly to = new Vector3();

  constructor(
    readonly model: MapModel,
    readonly rim: number
  ) {}

  place(at: Vector3, dir: Vector3) {
    this.at.copy(at).normalize();
    this.dir.copy(dir).addScaledVector(this.at, -dir.dot(this.at)).normalize();
    return this;
  }

  /** Angle to a goal, positive to the right. */
  bearing(goal: Vector3): number {
    this.right.crossVectors(this.dir, this.at);
    this.to.copy(goal).sub(this.at);
    return Math.atan2(this.to.dot(this.right), this.to.dot(this.dir));
  }

  move(dt: number, speed: number, turn: number) {
    this.speed += (speed - this.speed) * Math.min(1, dt * 2.2);
    this.turn += (turn - this.turn) * Math.min(1, dt * 3.2);
    const a = this.turn * dt;
    this.right.crossVectors(this.dir, this.at);
    this.dir
      .multiplyScalar(Math.cos(a))
      .addScaledVector(this.right, Math.sin(a));
    this.at.addScaledVector(this.dir, this.speed * dt).normalize();
    this.dir.addScaledVector(this.at, -this.dir.dot(this.at)).normalize();
  }

  chase(goal: Vector3, dt: number, speed: number, rate = MAX_TURN) {
    const want = Math.max(-rate, Math.min(rate, this.bearing(goal) * 2.4));
    this.move(dt, speed, want);
  }

  get bend(): number {
    return this.speed > 1e-6 ? this.turn / this.speed : 0;
  }

  plane(stage: Stage, size: number) {
    stage.plane(
      this.model,
      this.at,
      this.dir,
      size,
      this.alpha,
      Math.atan(this.turn * 1.15),
      this
    );
  }
}

export abstract class Encounter {
  readonly states: SeatState[];
  /** Brings ships of its own, which nobody else may touch. */
  readonly crowds: boolean = false;
  done = false;
  protected t = 0;
  protected readonly a = pose();
  protected readonly b = pose();
  protected readonly v = new Vector3();
  protected readonly w = new Vector3();

  constructor(
    protected readonly stage: Stage,
    protected readonly group: Company
  ) {
    this.states = group.seats.map(() => ({
      taken: false,
      lag: 0,
      sink: 0,
      burn: 0,
      roll: 0,
      pitch: 0,
      alpha: 1,
    }));
  }

  protected abstract play(dt: number): void;

  step(dt: number) {
    this.t += dt;
    this.play(dt);
    if (this.t > 45) this.done = true;
  }

  protected beside(p: SeatPose, ahead: number, right: number, out: Vector3) {
    this.w.crossVectors(p.forward, p.at);
    return out
      .copy(p.at)
      .addScaledVector(p.forward, ahead)
      .addScaledVector(this.w, right)
      .normalize();
  }

  protected scatter(at: Vector3, reach: number, out: Vector3) {
    const a = chance() * Math.PI * 2;
    const r = reach * Math.sqrt(chance());
    this.w.set(Math.cos(a), Math.sin(a * 1.7), Math.sin(a)).multiplyScalar(r);
    return out.copy(at).add(this.w).normalize();
  }

  protected smoke(at: Vector3, radius: number, size: number, life = 2.4) {
    const s = this.stage;
    this.w
      .copy(s.north)
      .multiplyScalar(4 * s.px)
      .addScaledVector(this.v.crossVectors(s.north, s.eye), 3 * s.px);
    s.fx.emit(FX.smoke, at, radius, size, life, this.w);
  }

  protected blast(at: Vector3, radius: number, size: number) {
    this.stage.fx.emit(FX.flash, at, radius, size, 0.45);
    this.stage.fx.emit(FX.smoke, at, radius, size * 0.9, 2.6);
  }

  protected burst(at: Vector3, size: number, delay = 0) {
    const { fx } = this.stage;
    fx.emit(FX.column, at, SEA, size, 1.5, undefined, delay);
    fx.emit(FX.ring, at, SEA, size * 1.1, 1.6, undefined, delay);
    fx.emit(FX.foam, at, SEA, size * 0.8, 4.5, undefined, delay + 0.1);
  }

  /** Flies or steams back to its place and settles into it. */
  protected rejoin(
    actor: Actor,
    seat: number,
    dt: number,
    reach: number
  ): boolean {
    const home = this.group.pose(seat, 0, this.a);
    const size = this.group.sizeOf(seat);
    const gap = actor.at.distanceTo(home.at);
    const { speed } = this.group;
    this.group.pose(
      seat,
      Math.max(size * 0.8, Math.min(gap * 0.7, size * 3)),
      this.b
    );
    actor.chase(this.b.at, dt, speed * (1 + Math.min(reach, gap / size)));
    if (actor.join || gap < size * 0.4) {
      actor.join = Math.min(1, actor.join + dt / 1.2);
      const k = smooth(0, 1, actor.join);
      actor.at.lerp(home.at, k).normalize();
      actor.dir.lerp(home.forward, k).normalize();
    }
    return actor.join >= 1;
  }
}

/** A submarine ahead of a convoy: torpedoes, a loss, and the escort's answer. */
export class SubmarineAttack extends Encounter {
  override readonly crowds = true;
  private readonly boat: Actor;
  private readonly hunter: Actor | null = null;
  private readonly hunterSeat: number;
  private readonly victim: number;
  private fired = false;
  private hit = false;
  private charges = 0;
  private nextCharge = 0;
  private puff = 0;
  private readonly sunk = chance() < 0.45;
  static readonly HIT = 7.2;

  constructor(stage: Stage, group: Company, foe: MapModel) {
    super(stage, group);
    const main = group.seats
      .map(
        (s, i) =>
          [s.escort || (i && !group.shown(i)) ? -Infinity : 0, i] as const
      )
      .filter(([x]) => x === 0)
      .map(([, i]) => i);
    let side = chance() < 0.5 ? 1 : -1;
    const spot = (z: number, out: Vector3) => {
      const L = group.sizeOf(0);
      group.pose(0, group.speed * SubmarineAttack.HIT, this.a);
      return this.beside(this.a, L * 0.9, z * L * 3.5, out);
    };
    const at = new Vector3();
    if (this.coast(spot(side, at))) side = -side;
    this.victim = main.reduce((best, i) =>
      group.seats[i]!.lat * side > group.seats[best]!.lat * side ? i : best
    );
    const guards = group.seats
      .map((s, i) => (s.escort ? i : -1))
      .filter((i) => i >= 0);
    this.hunterSeat = guards.length
      ? guards.reduce((best, i) =>
          group.seats[i]!.lat * side > group.seats[best]!.lat * side ? i : best
        )
      : -1;
    this.boat = new Actor(foe, group.rival);
    spot(side, at);
    if (this.coast(at)) this.done = true;
    this.w.crossVectors(this.a.forward, this.a.at).multiplyScalar(-side);
    this.boat.place(at, this.w.addScaledVector(this.a.forward, 0.25));
    this.boat.sink = 0.2;
    if (this.hunterSeat >= 0)
      this.hunter = new Actor(group.seats[this.hunterSeat]!.model, group.rim);
  }

  /** Land anywhere the escort would steam to reach the submarine. */
  private coast(at: Vector3): boolean {
    const { mask } = this.stage;
    const p = this.b.at;
    for (let i = 0; i <= 9; i++) {
      p.copy(this.a.at)
        .lerp(at, i / 6)
        .normalize();
      if (mask.at(p)) return true;
    }
    const reach = this.group.sizeOf(0) * 1.6;
    for (const x of [-1, 1])
      if (mask.at(p.copy(at).addScaledVector(this.a.forward, x * reach)))
        return true;
    return false;
  }

  protected play(dt: number) {
    const { stage, group, t, boat, victim } = this;
    const { fx } = stage;
    const L = group.sizeOf(victim);
    const B = stage.size(boat.model, "sea");
    const awash = smooth(0, 2.4, t) * (1 - smooth(4, 8, t));
    boat.sink = 0.16 - 0.15 * awash;
    boat.alpha = smooth(0.6, 2, t) * (this.sunk ? 1 : 1 - smooth(15, 19, t));
    boat.move(dt, group.speed * 0.3, 0);

    if (!this.fired && t > 3.2) {
      this.fired = true;
      const time = SubmarineAttack.HIT - t;
      for (const miss of [0, 1]) {
        group.pose(victim, group.speed * time, this.a);
        this.beside(this.a, miss ? -L * 0.85 : 0, 0, this.b.at);
        this.v
          .copy(boat.at)
          .addScaledVector(boat.dir, B * 0.45)
          .normalize();
        const run = this.b.at.clone().sub(this.v);
        if (miss) run.multiplyScalar(1.3);
        fx.emit(
          FX.torpedo,
          this.v,
          SEA,
          stage.px * 1.5,
          time * (miss ? 1.8 : 1.45),
          run,
          miss * 0.35,
          miss ? 0.72 : 0.69
        );
      }
    }

    const state = this.states[victim]!;
    if (!this.hit && t >= SubmarineAttack.HIT) {
      this.hit = true;
      group.pose(victim, 0, this.a);
      const r = SEA + L * 0.12;
      fx.emit(FX.flash, this.a.at, r, L * 0.5, 0.5);
      this.burst(this.a.at, L * 0.42);
      this.blast(this.a.at, r, L * 0.34);
    }
    if (this.hit) {
      const since = t - SubmarineAttack.HIT;
      state.lag += group.speed * smooth(0, 4, since) * dt;
      state.burn = smooth(0, 3, since) * 0.7;
      const down = smooth(5, 13, since);
      state.sink = down * 0.26;
      state.roll = smooth(1, 9, since) * 0.32;
      state.pitch = -down * 0.3;
      state.alpha = 1 - smooth(11.5, 13.5, since);
      if (since < 11 && t > this.puff) {
        this.puff = t + 0.16;
        group.pose(victim, -state.lag, this.a);
        this.smoke(this.a.at, SEA + L * 0.12, L * 0.26, 3);
      }
      if (since > 11 && this.puff < 900) {
        this.puff = 999;
        group.pose(victim, -state.lag, this.a);
        fx.emit(FX.foam, this.a.at, SEA, L * 0.55, 6);
      }
    }

    this.hunt(dt, B);

    if (this.sunk && t > 14.5) {
      const up = smooth(14.5, 16, t) * (1 - smooth(17.5, 21, t));
      boat.sink = 0.16 - 0.14 * up;
      boat.pitch = up * 0.45;
      boat.burn = 0.6;
      boat.alpha = 1 - smooth(20, 21.5, t);
      if (t < 19 && t > boat.next) {
        boat.next = t + 0.2;
        this.smoke(boat.at, SEA + B * 0.1, B * 0.24, 2);
      }
    }
    stage.ship(
      boat.model,
      boat.at,
      boat.dir,
      B,
      boat.alpha,
      awash * 0.35,
      boat
    );
    if (t > 24 && (!this.hunter || this.hunter.mode === "home"))
      this.done = true;
  }

  private hunt(dt: number, B: number) {
    const { hunter, stage, group, t, boat, hunterSeat } = this;
    if (!hunter || t < 4) return;
    const size = group.sizeOf(hunterSeat);
    const state = this.states[hunterSeat]!;
    if (!state.taken && hunter.mode === "in") {
      state.taken = true;
      const p = group.pose(hunterSeat, 0, this.a);
      hunter.place(p.at, p.forward);
      hunter.speed = group.speed;
      hunter.alpha = p.alpha;
    }
    if (hunter.mode === "home") return;
    if (hunter.mode === "in") {
      const gap = hunter.at.distanceTo(boat.at);
      const need = gap / Math.max(1.5, 12 - t);
      hunter.chase(
        boat.at,
        dt,
        Math.max(group.speed * 1.7, Math.min(group.speed * 3.2, need)),
        gap < size ? 0.25 : 1.1
      );
      if (gap < size * 0.9 || this.charges) {
        if (this.charges < 6 && t > this.nextCharge) {
          this.nextCharge = t + 0.42;
          this.beside(
            { at: hunter.at, forward: hunter.dir, alpha: 1 },
            -size * 0.5,
            (this.charges % 3) - 1 ? size * 0.32 * ((this.charges % 3) - 1) : 0,
            this.b.at
          );
          this.burst(this.b.at, B * 0.36, 0.75);
          this.charges++;
        }
        if (this.charges >= 6) {
          hunter.mode = "back";
          hunter.since = t;
        }
      }
      if (t > 19) hunter.mode = "back";
    } else if (this.rejoin(hunter, hunterSeat, dt, 1.6)) {
      hunter.mode = "home";
      state.taken = false;
      return;
    }
    stage.ship(
      hunter.model,
      hunter.at,
      hunter.dir,
      size,
      hunter.alpha,
      Math.min(1.5, hunter.speed / group.speed),
      {
        bend: hunter.bend,
        rim: hunter.rim,
        roll: -hunter.turn * 0.16,
      }
    );
  }
}

/** Dive bombers or torpedo planes against the first ship of a force. */
export class AirStrike extends Encounter {
  private readonly planes: Actor[];
  private readonly low: boolean;
  private readonly target: number;
  private burning = 0;
  private puff = 0;
  private flak = 0;

  constructor(stage: Stage, group: Company, foe: MapModel) {
    super(stage, group);
    this.low = TORPEDO_PLANES.test(foe);
    this.target = 0;
    const P = stage.size(foe, "air");
    const side = chance() < 0.5 ? 1 : -1;
    group.pose(this.target, group.speed * 5, this.a);
    this.planes = [0, 1, 2].map((k) => {
      const plane = new Actor(foe, group.rival);
      const back = this.low ? 11 + k * 0.5 : 11 + k * 2;
      this.beside(
        this.a,
        (this.low ? (k - 1) * 1.6 : k * 0.25) * P + P * 2,
        side * back * P,
        plane.at
      );
      plane.place(plane.at, this.v.copy(this.a.at).sub(plane.at));
      plane.speed = stage.airSpeed * 1.45;
      plane.lift = this.low ? 0.3 : 1.35;
      plane.side = k % 2 ? 1 : -1;
      return plane;
    });
  }

  protected play(dt: number) {
    const { stage, group, t } = this;
    const { fx } = stage;
    const L = group.sizeOf(this.target);
    const aim = group.pose(this.target, 0, this.a);
    const speed = stage.airSpeed * 1.45;
    let near = false;
    let left = 0;
    this.planes.forEach((plane, k) => {
      const P = stage.size(plane.model, "air");
      const gap = plane.at.distanceTo(aim.at);
      if (plane.mode === "in") {
        left++;
        plane.alpha = Math.min(1, plane.alpha + dt / 1.1);
        group.pose(this.target, group.speed * Math.min(4, gap / speed), this.b);
        plane.chase(this.b.at, dt, speed, 0.9);
        const drop = P * (this.low ? 3.4 : 0.95);
        if (!this.low) {
          const dive = smooth(5.2 * P, 2.6 * P, gap);
          plane.pitch = -0.72 * dive * smooth(0.6 * P, 1.6 * P, gap);
          plane.lift = 1.35 - 1.05 * smooth(4.6 * P, 1.1 * P, gap);
        }
        near ||= gap < 8 * P;
        if (gap < drop) {
          plane.mode = "away";
          plane.since = t;
          const hit = k === 1;
          if (this.low) {
            group.pose(this.target, group.speed * 2.4, this.b);
            const run = this.b.at.clone().sub(plane.at);
            if (!hit)
              run
                .multiplyScalar(1.5)
                .addScaledVector(aim.forward, (k - 1) * L * 0.7);
            fx.emit(
              FX.torpedo,
              plane.at,
              SEA,
              stage.px * 1.5,
              3.6,
              run,
              0.2,
              hit ? 0.62 : 0.9
            );
          }
          const wait = this.low ? 2.4 : 0.35;
          group.pose(this.target, group.speed * wait, this.b);
          if (hit) {
            this.burning = t + wait;
            fx.emit(
              FX.flash,
              this.b.at,
              SEA + L * 0.12,
              L * 0.42,
              0.5,
              undefined,
              wait
            );
            this.burst(this.b.at, L * 0.26, wait);
          } else if (!this.low) {
            this.beside(
              this.b,
              plane.side * L * 0.2,
              plane.side * L * 0.24,
              this.v
            );
            this.burst(this.v, L * 0.3, wait);
          }
        }
      } else {
        const since = t - plane.since;
        plane.lift = approach(plane.lift, 1.2, dt * 0.55);
        plane.pitch = approach(plane.pitch, since < 1.6 ? 0.22 : 0, dt * 1.1);
        plane.move(
          dt,
          speed,
          plane.side *
            0.75 *
            smooth(0.5, 1.4, since) *
            (1 - smooth(2.4, 3.4, since))
        );
        plane.alpha = 1 - smooth(4.2, 5.8, since);
        if (plane.alpha > 0) left++;
        near ||= since < 1.6;
      }
      plane.plane(stage, P);
    });

    if (near && t > this.flak) {
      this.flak = t + 0.13;
      const plane = this.planes[Math.floor(chance() * 3)]!;
      const P = stage.size(plane.model, "air");
      if (plane.alpha > 0.5) {
        this.v
          .copy(plane.at)
          .addScaledVector(plane.dir, P * (0.4 + chance()))
          .normalize();
        this.scatter(this.v, P * 1.1, this.b.at);
        fx.emit(
          FX.flak,
          this.b.at,
          stage.altitude(P, plane.lift),
          P * 0.2,
          1.3
        );
        const from = group.pose(
          this.target,
          L * 0.3 * (chance() - 0.5),
          this.b
        ).at;
        const lane = this.v.sub(from).setLength(P * 9);
        fx.emit(FX.tracer, from, SEA + L * 0.1, P * 0.2, 0.5, lane);
      }
    }

    const state = this.states[this.target]!;
    if (this.burning && t > this.burning) {
      const since = t - this.burning;
      state.burn = 0.45 * smooth(0, 1.5, since) * (1 - smooth(9, 13, since));
      if (since < 10 && t > this.puff) {
        this.puff = t + 0.2;
        group.pose(this.target, -L * 0.1, this.b);
        this.smoke(this.b.at, SEA + L * 0.14, L * 0.17, 2.6);
      }
    }
    if (!left && t > (this.burning ? this.burning + 13 : 8)) this.done = true;
  }
}

/** Fighters on a formation; its own fighters turn to meet them. */
export class Interception extends Encounter {
  private readonly foes: Actor[];
  private readonly mates: { seat: number; actor: Actor; foe: Actor }[] = [];
  private readonly prey: number;
  private lost: { actor: Actor; seat: number } | null = null;
  private readonly fate = chance();
  private readonly fallAt = 7.5 + chance() * 3;
  private static readonly END = 15;

  constructor(stage: Stage, group: Company, foe: MapModel) {
    super(stage, group);
    const guards = group.seats
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.escort)
      .map(({ i }) => i);
    const S = group.sizeOf(0);
    const P = stage.size(foe, "air");
    const side = chance() < 0.5 ? 1 : -1;
    this.prey = guards.length || group.seats.length < 2 ? 0 : 1;
    group.pose(0, 0, this.a);
    this.foes = [0, 1].map((k) => {
      const actor = new Actor(foe, group.rival);
      this.beside(
        this.a,
        (3.5 - k * 1.6) * S,
        side * (8 + k * 0.9) * P,
        actor.at
      );
      actor.place(actor.at, this.v.copy(this.a.at).sub(actor.at));
      actor.speed = group.speed * 1.5;
      actor.lift = 1.3;
      actor.side = k ? -side : side;
      return actor;
    });
    const seats = guards.length
      ? guards
      : group.seats.map((_, i) => i).slice(1);
    for (const [k, seat] of seats.slice(0, 2).entries())
      this.mates.push({
        seat,
        actor: new Actor(group.seats[seat]!.model, group.rim),
        foe: this.foes[k]!,
      });
  }

  private fire(actor: Actor, size: number) {
    const { stage, t } = this;
    if (t < actor.next) return;
    actor.next = t + 0.09;
    if (Math.floor(t * 1.4 + actor.side) % 3 === 0) return;
    const radius = stage.altitude(size, actor.lift);
    for (const wing of [-1, 1]) {
      this.beside(
        { at: actor.at, forward: actor.dir, alpha: 1 },
        size * 0.4,
        wing * size * 0.16,
        this.v
      );
      this.w.copy(actor.dir).multiplyScalar(size * 11);
      stage.fx.emit(FX.tracer, this.v, radius, size * 0.17, 0.26, this.w);
    }
  }

  private target(k: number): SeatPose {
    const mate = this.mates[k];
    const bombers =
      this.group.seats.some((s) => s.escort) || this.mates.length === 0;
    if (!bombers && mate && this.states[mate.seat]!.taken) {
      this.b.at.copy(mate.actor.at);
      this.b.forward.copy(mate.actor.dir);
      return this.b;
    }
    return this.group.pose(
      bombers ? Math.min(k, this.prey + k) : this.prey,
      0,
      this.b
    );
  }

  protected play(dt: number) {
    const { stage, group, t } = this;
    const speed = group.speed;
    const over = t > Interception.END;
    let busy = false;

    this.foes.forEach((foe, k) => {
      const P = stage.size(foe.model, "air");
      if (foe.mode === "down") return void (busy ||= this.fall(foe, P, dt));
      if (foe.alpha <= 0 && foe.mode === "out") return;
      busy = true;
      const goal = this.target(k);
      const gap = foe.at.distanceTo(goal.at);
      if (over && foe.mode !== "out") {
        foe.mode = "out";
        foe.since = t;
      }
      if (foe.mode === "in") {
        foe.alpha = Math.min(1, foe.alpha + dt / 1.2);
        this.beside(goal, -P * 0.9, 0, this.v);
        const lined = Math.abs(foe.bearing(goal.at)) < 0.32;
        foe.chase(this.v, dt, speed * (gap > 3.5 * P ? 1.8 : 1.35));
        foe.lift = approach(foe.lift, 1.05, dt * 0.2);
        if (gap < 4 * P && lined) this.fire(foe, P);
        if (gap < 1.15 * P || t - foe.since > 6.5) {
          foe.mode = "break";
          foe.since = t;
          foe.side = -foe.side;
        }
      } else if (foe.mode === "break") {
        foe.move(dt, speed * 1.6, foe.side * MAX_TURN);
        foe.lift = approach(foe.lift, 1.45, dt * 0.35);
        if (t - foe.since > 1.7) {
          foe.mode = "in";
          foe.since = t;
        }
      } else {
        const since = t - foe.since;
        foe.move(dt, speed * 1.8, foe.side * 1.1 * (1 - smooth(1, 2, since)));
        foe.alpha = Math.min(foe.alpha, 1 - smooth(1.8, 3.6, since));
      }
      foe.plane(stage, P);
    });

    this.mates.forEach(({ seat, actor, foe }, k) => {
      const state = this.states[seat]!;
      const size = group.sizeOf(seat);
      if (actor.mode === "home") return;
      if (actor.mode === "down")
        return void (busy ||= this.fall(actor, size, dt));
      if (!state.taken) {
        if (t < 1.6 + k * 0.5) return;
        const p = group.pose(seat, 0, this.a);
        actor.place(p.at, p.forward);
        actor.speed = speed;
        actor.alpha = p.alpha;
        state.taken = true;
      }
      busy = true;
      if (!over && foe.mode !== "down") {
        const gap = actor.at.distanceTo(foe.at);
        this.beside(
          { at: foe.at, forward: foe.dir, alpha: 1 },
          -size * 0.9,
          0,
          this.v
        );
        const lined = Math.abs(actor.bearing(foe.at)) < 0.3;
        actor.chase(this.v, dt, speed * (gap > 3 * size ? 1.75 : 1.45));
        if (gap < 3.6 * size && lined) this.fire(actor, size);
      } else if (this.rejoin(actor, seat, dt, 1)) {
        actor.mode = "home";
        state.taken = false;
        return;
      }
      actor.plane(stage, size);
    });

    if (!this.lost && t > this.fallAt) this.lose();
    if (
      this.lost &&
      this.lost.seat >= 0 &&
      !this.mates.some((m) => m.actor === this.lost!.actor)
    )
      busy =
        this.fall(this.lost.actor, group.sizeOf(this.lost.seat), dt) || busy;
    if (!busy) this.done = true;
  }

  private lose() {
    const { group, fate } = this;
    if (fate < 0.5) {
      this.lost = { actor: this.foes[0]!, seat: -1 };
    } else if (
      fate < 0.72 &&
      this.mates[0] &&
      this.states[this.mates[0].seat]!.taken
    ) {
      this.lost = this.mates[0];
      this.states[this.mates[0].seat]!.alpha = 0;
    } else if (group.seats.some((s) => s.escort) || !this.mates.length) {
      const p = group.pose(this.prey, 0, this.a);
      const actor = new Actor(group.seats[this.prey]!.model, group.rim).place(
        p.at,
        p.forward
      );
      actor.speed = group.speed;
      actor.alpha = p.alpha;
      this.states[this.prey]!.taken = true;
      this.states[this.prey]!.alpha = 0;
      this.lost = { actor, seat: this.prey };
    } else this.lost = { actor: this.foes[1]!, seat: -1 };
    const { actor } = this.lost;
    actor.mode = "down";
    actor.since = this.t;
    const size = this.stage.size(actor.model, "air");
    this.stage.fx.emit(
      FX.flash,
      actor.at,
      this.stage.altitude(size, actor.lift),
      size * 0.4,
      0.4
    );
  }

  /** Trails smoke and turns down until it meets the ground or the sea. */
  private fall(actor: Actor, size: number, dt: number): boolean {
    const { stage, t } = this;
    if (actor.alpha <= 0) return false;
    const since = t - actor.since;
    actor.burn = smooth(0, 2, since) * 0.6;
    actor.pitch = -0.75 * smooth(0.8, 3.2, since);
    actor.move(
      dt,
      this.group.speed * 1.15,
      actor.side * (0.25 + 0.95 * smooth(1, 4, since))
    );
    actor.lift = Math.max(0, actor.lift - dt * 0.42 * smooth(0.6, 3, since));
    const radius = stage.altitude(size, actor.lift);
    if (t > actor.next) {
      actor.next = t + 0.085;
      this.v
        .copy(actor.at)
        .addScaledVector(actor.dir, -size * 0.35)
        .normalize();
      this.b.at.copy(this.v);
      this.smoke(this.b.at, radius, size * 0.26, 1.9);
    }
    if (actor.lift <= 0.03) {
      actor.alpha = 0;
      if (stage.mask.at(actor.at)) this.blast(actor.at, 1.002, size * 0.5);
      else this.burst(actor.at, size * 0.45);
      return false;
    }
    actor.plane(stage, size);
    return true;
  }
}

/** Two lines of ships trading salvos on parallel courses. */
export class GunDuel extends Encounter {
  private readonly foes: Actor[];
  private readonly side: number;
  private readonly guns: { next: number }[];
  private readonly shooters: number[];
  override readonly crowds: boolean;

  /** With a `rival` fleet at hand, its own ships return the fire. */
  constructor(
    stage: Stage,
    group: Company,
    foe: MapModel,
    private readonly rival?: Company
  ) {
    super(stage, group);
    this.crowds = !rival;
    this.shooters = group.seats
      .map((s, i) => (s.escort ? -1 : i))
      .filter((i) => i >= 0)
      .slice(0, 3);
    this.guns = Array.from({ length: this.shooters.length + 2 }, () => ({
      next: 2.4 + chance() * 1.6,
    }));
    let side = chance() < 0.5 ? 1 : -1;
    if (rival) {
      this.side = side;
      this.foes = rival.seats
        .filter((s) => !s.escort)
        .slice(0, 2)
        .map((s) => new Actor(s.model, group.rival));
      return;
    }
    const F = stage.size(foe, "sea");
    let abeam = 4.6;
    let astern = 0;
    let course = 1;
    const line = (k: number, z: number, out: Vector3) => {
      group.pose(0, 0, this.a);
      return this.beside(
        this.a,
        F * course * (0.9 - 1.6 * k - astern),
        z * F * abeam,
        out
      );
    };
    const at = new Vector3();
    const run = group.anchored ? 1.2 : 3.4;
    const dry = (z: number) =>
      [0, 1].every((k) => {
        line(k, z, at);
        for (const x of [-0.45, 0, 0.45, run / 2, run, run + 0.45])
          if (
            stage.mask.at(
              this.v
                .copy(at)
                .addScaledVector(this.a.forward, F * course * x)
                .normalize()
            )
          )
            return false;
        return true;
      });
    const found = [4.6, 3.3, 2.4].some((z) =>
      [1, -1].some((way) =>
        [0, 2, -2].some((x) => {
          abeam = z;
          course = way;
          astern = x;
          if (!dry(side)) side = -side;
          return dry(side);
        })
      )
    );
    if (!found) this.done = true;
    this.side = side;
    this.foes = [0, 1].map((k) => {
      const actor = new Actor(foe, group.rival).place(
        line(k, side, at),
        this.v.copy(this.a.forward).multiplyScalar(course)
      );
      actor.speed = group.speed;
      return actor;
    });
  }

  private salvo(
    from: Vector3,
    forward: Vector3,
    size: number,
    to: Vector3,
    toForward: Vector3,
    reach: number
  ) {
    const { stage } = this;
    const { fx } = stage;
    this.v.copy(to).sub(from).normalize();
    const aim = this.v.clone();
    for (const end of [0.27, -0.27]) {
      this.b.at
        .copy(from)
        .addScaledVector(forward, size * end)
        .addScaledVector(aim, size * 0.13)
        .normalize();
      fx.emit(FX.flash, this.b.at, SEA + size * 0.07, size * 0.17, 0.26);
      fx.emit(
        FX.dust,
        this.b.at,
        SEA + size * 0.07,
        size * 0.2,
        1.5,
        this.w
          .copy(aim)
          .multiplyScalar(size * 0.1)
          .clone()
      );
    }
    const hit = chance() < 0.2;
    for (let i = 0; i < 3; i++) {
      this.b.at
        .copy(to)
        .addScaledVector(toForward, reach * (i - 1) * 0.24)
        .addScaledVector(
          aim,
          hit && i === 1
            ? 0
            : reach * (0.24 + 0.12 * i) * (chance() < 0.5 ? 1 : -1)
        )
        .normalize();
      if (hit && i === 1) {
        fx.emit(
          FX.flash,
          this.b.at,
          SEA + reach * 0.1,
          reach * 0.26,
          0.4,
          undefined,
          1.3
        );
        fx.emit(
          FX.smoke,
          this.b.at,
          SEA + reach * 0.1,
          reach * 0.24,
          2.6,
          undefined,
          1.35
        );
      } else
        fx.emit(
          FX.column,
          this.b.at,
          SEA,
          reach * 0.2,
          1.4,
          undefined,
          1.3 + i * 0.07
        );
    }
  }

  protected play(dt: number) {
    const { stage, group, t, foes } = this;
    const over = t > 16;
    foes.forEach((foe, k) => {
      const F = stage.size(foe.model, "sea");
      if (this.rival) {
        if (k < this.rival.seats.length) {
          const seat = this.rival.pose(k, 0, this.a);
          foe.place(seat.at, seat.forward);
        }
        foe.speed = this.rival.speed;
      } else {
        const way = group.anchored ? 0.25 : 1;
        foe.alpha = smooth(0.6, 2.8, t) * (1 - smooth(19, 22.5, t));
        foe.move(dt, group.speed * way, over ? this.side * 0.2 : 0);
        stage.ship(foe.model, foe.at, foe.dir, F, foe.alpha, way, {
          bend: foe.bend,
          rim: foe.rim,
          seed: k * 0.4,
        });
      }
      const gun = this.guns[this.shooters.length + k]!;
      if (!over && t > gun.next) {
        gun.next = t + 2.6 + chance() * 1.4;
        const seen = this.shooters.filter((i) => group.shown(i));
        const seat = seen[k % seen.length];
        if (seat === undefined || this.rival?.shown(k) === false) return;
        const p = group.pose(seat, group.speed * 1.3, this.a);
        this.salvo(
          foe.at,
          foe.dir,
          F,
          p.at.clone(),
          p.forward.clone(),
          group.sizeOf(seat)
        );
      }
    });
    if (!over)
      this.shooters.forEach((seat, i) => {
        const gun = this.guns[i]!;
        if (t <= gun.next || !group.shown(seat)) return;
        gun.next = t + 2.6 + chance() * 1.4;
        const foe = foes[i % foes.length]!;
        const p = group.pose(seat, 0, this.a);
        this.v
          .copy(foe.at)
          .addScaledVector(foe.dir, foe.speed * 1.3)
          .normalize();
        this.salvo(
          p.at.clone(),
          p.forward.clone(),
          group.sizeOf(seat),
          this.v.clone(),
          foe.dir,
          stage.size(foe.model, "sea")
        );
      });
    if (t > 22.5) this.done = true;
  }
}
