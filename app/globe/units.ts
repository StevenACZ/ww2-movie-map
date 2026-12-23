import { Color, Group, Vector3 } from "three";
import type { WorldData } from "~~/types/view";
import type { MapModel } from "./arsenal/map";
import { castOf, edgeOf, rivalEdge, type Cast, type Operation } from "./cast";
import { CraftLayer } from "./craft-layer";
import { EffectLayer } from "./effects";
import {
  AirStrike,
  type Company,
  type Encounter,
  GunDuel,
  Interception,
  type SeatPose,
  SubmarineAttack,
} from "./encounters";
import { ArcPath, slerp } from "./geo";
import type { LandMask } from "./land-mask";
import { FACTION_COLORS } from "./palette";
import { OVAL, Rail, type RailPoint } from "./rails";
import { approach, chance, type Hull, smooth, Stage } from "./stage";

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const FADE = 0.7;
const LINGER = 1.2;
/** While the date plays: seconds a battle takes to fade, and to stay whole. */
const CUE_FADE = 0.3;
const CUE_CUT = 0.12;
const CUE_HOLD = 1.05;
/** Months before the day of a battle at which its fleets come in. */
const CUE_LEAD = 1;
const JUMP = 16 * DEG;
const STATION = 5;
/** Oval, in lengths, of fleets that share the water of one battle. */
const MELEE = 2.25;
/** Months under which an operation is one battle and the way to it. */
const BATTLE = 0.5;
/** Share of the route where it came to blows, if not at its end. */
const CLASH: Record<string, number> = {
  "channel-dash": 0.4,
  "tallinn-evacuation": 0.5,
  "doolittle-raid": 0.38,
};
/** Seconds ahead at which ships are kept apart; the last two to come back. */
const LOOK = [0, 0.6, 1.2, 1.8, 2.6, 3.4];
const HULL = 0.42;
const BEAM = 0.13;
/** Pixels around a place that hold two formations of one side. */
const CROWD = 120;
const SUBMARINE = /^(uboat|gato|iboat|sClass)/;
const HEAVY = /^(b17|b24|b29|lancaster)/;
const BIG = /^(battleship|bismarck|yamato|dreadnought|cruiser|carrier)/;

type Domain = "air" | "sea" | "land";

/** Fleets and planes of one battle, shown together while the date plays. */
interface Cue {
  day: number;
  tracks: Track[];
  open: boolean;
  openedAt: number;
}

interface Seat {
  model: MapModel;
  back: number;
  lat: number;
  escort: boolean;
  weave: number;
  /** Size against the main craft. */
  ratio: number;
}

export interface GlobeView {
  camera: Vector3;
  height: number;
  aspect: number;
  /** Vertical field of view in degrees. */
  fov: number;
}

const seat = (
  model: MapModel,
  back: number,
  lat: number,
  escort = false,
  weave = 0
): Seat => ({
  model,
  back,
  lat,
  escort,
  weave,
  ratio: 1,
});

/** Places in formation, in lengths of the main craft, for three zoom tiers. */
function formation(op: Operation, cast: Cast, tier: number): Seat[] {
  const { main, escort } = cast;
  if (op.unit === "fighter") {
    if (op.count === 1) return [seat(main, 0, 0)];
    const seats = [
      seat(main, 0, 0),
      seat(main, 1, 1.05),
      seat(main, 1.05, -1.05),
      seat(main, 2.1, 2.1),
    ];
    return seats.slice(0, 2 + tier);
  }
  if (op.unit === "bomber") {
    if (op.count === 1) return [seat(main, 0, 0)];
    const seats = [
      seat(main, 0, 0),
      seat(main, 0.85, 1.05),
      seat(main, 0.9, -1.05),
      seat(main, 1.75, 2.1),
      seat(main, 1.8, -2.1),
    ].slice(0, tier > 1 ? 5 : 3);
    if (escort)
      seats.push(
        seat(escort, -0.5, 1.7, true, 0.22),
        seat(escort, 0.5, -1.95, true, 0.22)
      );
    return seats;
  }
  if (op.unit === "submarine")
    return tier > 1 && op.count > 1
      ? [seat(main, 0, 0), seat(main, 1.6, 1.3)]
      : [seat(main, 0, 0)];
  if (op.unit === "carrier") {
    const seats = [seat(main, 0, 0)];
    if (op.count > 2 || tier > 1) seats.push(seat(main, 1.5, -0.75));
    if (escort)
      seats.push(
        ...[
          seat(escort, -0.55, 0.62, true, 0.06),
          seat(escort, 0.5, 0.85, true, 0.06),
          seat(escort, 0.35, -1, true, 0.06),
        ].slice(0, 1 + tier)
      );
    return seats;
  }
  if (BIG.test(main)) {
    const seats = [
      seat(main, 0, 0),
      seat(main, 1.45, 0),
      seat(main, 2.9, 0),
    ].slice(0, Math.min(op.count, 1 + tier));
    if (escort)
      seats.push(
        ...[
          seat(escort, 0.1, 0.6, true, 0.05),
          seat(escort, 0.7, -0.62, true, 0.05),
        ].slice(0, Math.max(1, tier))
      );
    return seats;
  }
  if (/^(destroyer|corvette)/.test(main))
    return [0, 1, 2, 3]
      .slice(0, Math.min(op.count, 2 + tier))
      .map((i) => seat(main, i * 1.5, 0));
  const seats = [
    seat(main, 0, 0),
    seat(main, 0.45, 0.72),
    seat(main, 0.6, -0.72),
    seat(main, 1.5, 0.02),
    seat(main, 1.95, 0.74),
    seat(main, 2.1, -0.72),
  ].slice(0, [3, 4, 6][tier]);
  if (op.count === 1) seats.length = 1;
  if (escort)
    seats.push(
      ...[
        seat(escort, -0.75, 0.2, true, 0.22),
        seat(escort, 0.7, 1.35, true, 0.12),
        seat(escort, 0.9, -1.35, true, 0.12),
      ].slice(0, 1 + tier)
    );
  return seats;
}

interface Track {
  op: Operation;
  domain: Domain;
  seed: number;
  importance: number;
  groups: Squad[];
  rail: Rail | null;
  path: ArcPath;
  cast: Cast;
  /** Half month the cast was last chosen for, and how often it changed. */
  castAt: number;
  castKey: number;
  travel: number;
  size: number;
  anchor: Vector3;
  heading: Vector3;
  target: Vector3;
  tangent: Vector3;
  moving: number;
  /** Size of the oval sailed around the spot, and which side it opens to. */
  oval: number;
  ovalWant: number;
  ovalSide: number;
  ovalAt: Vector3;
  presence: number;
  alive: boolean;
  placed: boolean;
  jumping: boolean;
  bornAt: number;
  tint: number;
  /** Grows to 1 once the water beside the route has been measured. */
  known: number;
  /** Months, whole, in which it is on the map. */
  from: number;
  to: number;
  /** One battle: share of the route where it is fought, or -1. */
  clash: number;
  /** The month on the map is the one of its battle. */
  battle: boolean;
  /** Placed at its battle by a playing date, until it has faded out. */
  staged: boolean;
  /** When it was last whole and in its place, or NaN. */
  wholeAt: number;
  /** Fleet whose turns it follows in a battle, and the one it should. */
  lead: Track | null;
  leadWant: Track | null;
  shared: boolean;
  spot: Vector3;
  slot: number;
}

interface Traffic {
  squad: Squad;
  /** Seat in the squad, or -1 for a ship brought by its fight. */
  seat: number;
  rank: number;
  seen: boolean;
  held: boolean;
  /** Hidden flagship of a battle: the others make way for it. */
  press: boolean;
  half: number;
  wide: number;
  line: Float32Array;
}

const WEST = /^(allies|entente|soviet|republican)$/;

function rivals(a: Operation, b: Operation): boolean {
  return (
    a.faction !== "neutral" &&
    b.faction !== "neutral" &&
    WEST.test(a.faction) !== WEST.test(b.faction)
  );
}

function hash(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const OVAL_OUT = new Float32Array(5);

/** One formation of an operation. */
class Squad implements Company {
  seats: Seat[] = [];
  key = "";
  alpha = 0;
  want = false;
  score = 0;
  depth = 0;
  fight: Encounter | null = null;
  rested = 0;
  readonly center = new Vector3();
  /** Per seat: 1 where it can sail or march, 0 elsewhere or just lost. */
  readonly wet = new Float32Array(12).fill(1);
  private readonly clear = new Uint8Array(12).fill(1);
  /** Per seat: 1 while a ship of another operation needs the place. */
  readonly held = new Uint8Array(12);
  /** Ships its fight drew last frame. */
  guests: Hull[] = [];
  /** Not on screen yet, so its ships may start hidden. */
  fresh = true;
  /** Share of its place abeam that the last posed ship keeps near a coast. */
  squeeze = 1;
  private readonly point: RailPoint = {
    at: new Vector3(),
    forward: new Vector3(),
    bend: 0,
  };
  private readonly side = new Vector3();
  private readonly next: SeatPose = {
    at: new Vector3(),
    forward: new Vector3(),
    alpha: 1,
  };
  bend = 0;

  constructor(
    readonly track: Track,
    readonly index: number,
    private readonly stage: Stage
  ) {}

  get speed(): number {
    const { track, stage } = this;
    const base = track.domain === "air" ? stage.airSpeed : stage.seaSpeed;
    return track.rail ? Math.min(base, track.rail.length / 22) : base;
  }

  get anchored(): boolean {
    const lead = this.track.lead ?? this.track;
    return !this.track.rail && lead.oval < 0.4 && lead.moving < 0.05;
  }

  get rim(): number {
    return edgeOf(this.track.op.faction);
  }

  get rival(): number {
    return rivalEdge(this.track.op.faction, this.track.cast.foe);
  }

  sizeOf(i: number): number {
    return this.track.size * this.seats[i]!.ratio;
  }

  shown(i: number): boolean {
    return this.wet[i]! > 0.5;
  }

  /** Water where a ship is and will be once faded; asked a few times a second. */
  afloat(i: number, p: SeatPose, size: number, ahead: number, frame: number) {
    if ((frame + i + this.index) % 6 === 0 || this.stage.still || this.fresh) {
      const { squeeze, bend } = this;
      let clear = squeeze > 0.56 && this.floats(p, size);
      for (let k = 1; k < 4 && clear; k++) {
        this.pose(i, ahead + this.speed * 0.6 * k, this.next);
        clear = this.next.alpha <= 0 || this.floats(this.next, size);
      }
      this.squeeze = squeeze;
      this.bend = bend;
      this.clear[i] = clear ? 1 : 0;
    }
    return this.clear[i]!;
  }

  private floats(p: SeatPose, size: number): boolean {
    for (let k = -5; k < 6; k++) {
      this.side.copy(p.at).addScaledVector(p.forward, k * 0.1 * size);
      if (this.stage.mask.at(this.side.normalize())) return false;
    }
    return true;
  }

  arrange(tier: number, land: boolean) {
    const key = `${tier}${this.track.castKey}`;
    if (key === this.key || this.fight) return;
    this.key = key;
    const had = this.seats.length;
    this.seats = formation(this.track.op, this.track.cast, tier);
    if (this.track.rail) {
      const room = this.track.rail.length / (this.track.size * 2.4);
      this.seats = this.seats.filter((s, i) => i === 0 || s.back < room);
    }
    this.depth = Math.max(...this.seats.map((s) => s.back)) + 0.6;
    const kind = this.track.domain === "air" ? "air" : "sea";
    const own = this.stage.size(this.track.cast.main, kind);
    for (const s of this.seats) s.ratio = this.stage.size(s.model, kind) / own;
    if (had) for (let i = had; i < this.seats.length; i++) this.wet[i] = 0;
    if (land) this.wet.fill(1);
  }

  pose(i: number, ahead: number, out: SeatPose): SeatPose {
    const { track, stage, point } = this;
    const s = this.seats[i]!;
    const S = track.size;
    const back = s.back * S - (this.anchored ? 0 : ahead);
    let lat = s.lat * S;
    let drift = 0;
    this.squeeze = 1;
    out.alpha = 1;
    if (track.rail) {
      const { rail } = track;
      const total = rail.closed ? rail.length : rail.length + this.depth * S;
      const lead = track.travel + (this.index * total) / track.groups.length;
      const d = lead - Math.floor(lead / total) * total - back;
      if (!rail.at(d, point)) out.alpha = 0;
      else if (!rail.closed) {
        const edge = Math.min(rail.length * 0.08, S * 2.2);
        out.alpha = smooth(0, edge, d) * smooth(0, edge, rail.length - d);
      }
      out.at.copy(point.at);
      out.forward.copy(point.forward);
      this.bend = point.bend;
      if (lat && track.domain === "sea" && track.known > 0) {
        const want = Math.abs(lat);
        const room = Math.max(0, rail.room(d, lat > 0) - S * 0.14);
        const soft = S * 0.25;
        const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (room - want)) / soft));
        const near = Math.max(0, room + (want - room) * h - soft * h * (1 - h));
        this.squeeze = 1 + (near / want - 1) * track.known;
        lat *= this.squeeze;
        drift = Math.sign(lat) * rail.slope * (1 - h) * track.known;
      }
    } else {
      const lead = track.lead ?? track;
      const { heading, ovalSide } = lead;
      const A = lead.oval * lead.size;
      const still = lead.oval < 0.4 || lead.moving > 0.98;
      if (still) OVAL_OUT.set([-back / Math.max(A, 1e-6), 0, 1, 0, 0]);
      else
        OVAL.at((lead.travel - back) / (A * OVAL.length) + lead.seed, OVAL_OUT);
      const m = still ? 1 : lead.moving;
      const u = 1 - m;
      this.side.crossVectors(heading, track.anchor);
      const x = still ? -back : OVAL_OUT[0]! * A * u - back * m;
      const z = OVAL_OUT[1]! * A * u * ovalSide;
      out.at
        .copy(track.anchor)
        .addScaledVector(heading, x)
        .addScaledVector(this.side, z)
        .normalize();
      out.forward
        .copy(heading)
        .multiplyScalar(OVAL_OUT[2]! * u + m)
        .addScaledVector(this.side, OVAL_OUT[3]! * u * ovalSide);
      out.forward.addScaledVector(out.at, -out.forward.dot(out.at)).normalize();
      this.bend = still ? 0 : (OVAL_OUT[4]! * ovalSide * u) / A;
    }
    if (s.weave && !stage.still) {
      const swing = s.weave * S * this.squeeze;
      const w =
        stage.time * (track.domain === "air" ? 0.9 : 0.38) +
        i * 2.3 +
        track.seed * 9;
      const v = this.speed || 1;
      lat += Math.sin(w) * swing;
      drift +=
        (Math.cos(w) * swing * (track.domain === "air" ? 0.9 : 0.38)) / v;
      this.bend -=
        (Math.sin(w) * swing * (track.domain === "air" ? 0.81 : 0.144)) /
        (v * v);
    }
    if (lat || drift) {
      this.side.crossVectors(out.forward, out.at);
      out.at.addScaledVector(this.side, lat).normalize();
      out.forward.addScaledVector(this.side, drift);
      out.forward.addScaledVector(out.at, -out.forward.dot(out.at)).normalize();
    }
    return out;
  }
}

/** Two hulls, as capsules, closer than their beams at one moment. */
function touch(a: Traffic, b: Traffic, k: number): boolean {
  const p = a.line;
  const q = b.line;
  const dx = p[k]! - q[k]!;
  const dy = p[k + 1]! - q[k + 1]!;
  const dz = p[k + 2]! - q[k + 2]!;
  const wide = a.wide + b.wide;
  const far = a.half + b.half + wide;
  if (dx * dx + dy * dy + dz * dz > far * far) return false;
  for (let i = -2; i <= 2; i++) {
    const s = (i / 2) * a.half;
    const x = dx + p[k + 3]! * s;
    const y = dy + p[k + 4]! * s;
    const z = dz + p[k + 5]! * s;
    const along = Math.max(
      -b.half,
      Math.min(b.half, x * q[k + 3]! + y * q[k + 4]! + z * q[k + 5]!)
    );
    const ex = x - q[k + 3]! * along;
    const ey = y - q[k + 4]! * along;
    const ez = z - q[k + 5]! * along;
    if (ex * ex + ey * ey + ez * ez < wide * wide) return true;
  }
  return false;
}

/** Planes, vessels, and armies of the date, always under way. */
export class UnitLayer {
  readonly group = new Group();
  private readonly tracks: Track[];
  /** Fleets of one battle each, the most important first. */
  private readonly fleets: Track[];
  private readonly cues: Cue[] = [];
  /** The date is running forward on its own, and since when. */
  private playing = false;
  private runs = 0;
  private runT = 0;
  private runAt = 0;
  private lastT = NaN;
  private movedAt = 0;
  private readonly placed: Track[] = [];
  private readonly traffic: Traffic[] = [];
  private stage: Stage | null = null;
  private craft: CraftLayer | null = null;
  private readonly fx = new EffectLayer();
  private readonly budget: number;
  private readonly fights: number;
  private readonly order: Squad[] = [];
  private visible = 0;
  private frame = 0;
  private last = 0;
  private sorted = 0;
  private settled = 0;
  private settledAt = NaN;
  private nextFight = 0;
  private disposed = false;
  private readonly p: SeatPose = {
    at: new Vector3(),
    forward: new Vector3(),
    alpha: 1,
  };
  private readonly light = new Vector3();
  private readonly tmp = new Vector3();
  private readonly tmp2 = new Vector3();
  private readonly tmp3 = new Vector3();

  constructor(
    operations: WorldData["operations"],
    mask: LandMask,
    options: {
      mobile?: boolean;
      warm: (group: Group) => Promise<void>;
      onReady?: () => void;
    }
  ) {
    this.budget = options.mobile ? 38 : 68;
    this.fights = options.mobile ? 1 : 3;
    this.tracks = operations.map((op, i) => {
      const domain: Domain =
        op.unit === "tank" || op.unit === "infantry"
          ? "land"
          : op.unit === "fighter" || op.unit === "bomber"
            ? "air"
            : "sea";
      const months = Math.max(0, op.end - op.start);
      const base = new Color(
        FACTION_COLORS[op.faction] ?? FACTION_COLORS.neutral!
      );
      return {
        op,
        domain,
        seed: hash(i + 1),
        importance:
          (op.weight ?? 1) *
          (0.7 + 0.1 * op.count) *
          (1 + 0.25 * Math.log2(1 + months)),
        groups: [],
        rail: null,
        path: new ArcPath(op.path),
        cast: { main: "infantry" },
        castAt: -1,
        castKey: 0,
        travel: 0,
        size: 0.01,
        anchor: new Vector3(),
        heading: new Vector3(),
        target: new Vector3(),
        tangent: new Vector3(),
        moving: 0,
        oval: 0,
        ovalWant: 0,
        ovalSide: 1,
        ovalAt: new Vector3(),
        presence: 0,
        alive: false,
        placed: false,
        jumping: false,
        bornAt: 0,
        known: 0,
        from: Math.floor(op.start),
        to: Math.max(Math.floor(op.end - 0.02) + 1, op.start + 0.6),
        clash:
          months < BATTLE && !op.loop && domain !== "land"
            ? (CLASH[op.id] ?? 1)
            : -1,
        battle: false,
        staged: false,
        wholeAt: NaN,
        lead: null,
        leadWant: null,
        shared: false,
        spot: new Vector3(),
        slot: -1,
        tint: base.lerp(new Color(0x8b8868), 0.38).getHex(),
      };
    });
    this.fleets = this.tracks
      .filter((track) => track.clash >= 0 && track.domain === "sea")
      .sort((a, b) => b.importance - a.importance);
    for (const track of this.fleets)
      if (!(track.op.id in CLASH)) track.clash = this.meeting(track);
    this.pair();
    this.group.add(this.fx.group);
    void import("./arsenal/map").then(async (arsenal) => {
      const craft = new CraftLayer(arsenal);
      await options.warm(craft.group);
      if (this.disposed) return craft.dispose();
      this.craft = craft;
      this.stage = new Stage(craft, this.fx, mask);
      this.group.add(craft.group);
      options.onReady?.();
    });
  }

  get activeCount(): number {
    return this.visible;
  }

  /** Where the route comes closest to an enemy fleet of the same days. */
  private meeting(track: Track): number {
    let best = 9 * DEG;
    let share = 1;
    const at = new Vector3();
    const other = new Vector3();
    const way = new Vector3();
    for (const foe of this.fleets) {
      const { op } = foe;
      if (
        !rivals(op, track.op) ||
        op.start > track.op.end + 0.1 ||
        op.end < track.op.start - 0.1
      )
        continue;
      for (let i = 0; i <= 60; i++) {
        track.path.at(i / 60, at, way);
        for (let j = 0; j <= 60; j++) {
          foe.path.at(j / 60, other, way);
          const gap = at.angleTo(other);
          if (gap < best - 1e-6) {
            best = gap;
            share = i / 60;
          }
        }
      }
    }
    return share;
  }

  private dayOf({ op, clash }: Track): number {
    return Math.min(op.start + clash * (op.end - op.start), op.end - 0.02);
  }

  /** Joins in one cue what fought in the same waters on the same days. */
  private pair() {
    const at = new Vector3();
    const other = new Vector3();
    const way = new Vector3();
    const planes = this.tracks.filter(
      (track) => track.clash >= 0 && track.domain === "air"
    );
    for (const track of [...this.fleets, ...planes]) {
      const day = this.dayOf(track);
      track.path.at(track.clash, at, way);
      const cue = this.cues.find(({ day: d, tracks: [first] }) => {
        first!.path.at(first!.clash, other, way);
        return Math.abs(d - day) < 0.35 && at.angleTo(other) < 20 * DEG;
      });
      if (cue) cue.tracks.push(track);
      else this.cues.push({ day, tracks: [track], open: false, openedAt: 0 });
    }
  }

  /** Tells a date that plays from one set by hand. */
  private follow(t: number, time: number, still: boolean) {
    const step = t - this.lastT;
    this.lastT = t;
    if (step > 0 && step < 1.5 && !still) {
      if (!this.runs || time - this.movedAt > 0.25) {
        this.runs = 0;
        this.runT = t;
        this.runAt = time;
      }
      this.runs++;
      this.movedAt = time;
    } else if (step !== 0 || still || time - this.movedAt > 0.25) this.runs = 0;
    this.playing = this.runs > 2;
  }

  /** Brings in the battles of a playing date and lets them stay to be seen. */
  private direct(t: number, time: number) {
    const rate = (t - this.runT) / Math.max(0.01, time - this.runAt);
    const hold = Math.max(0.4, Math.min(CUE_HOLD, 1.8 / Math.max(0.1, rate)));
    for (const cue of this.cues) {
      const { day, tracks } = cue;
      const end = Math.max(Math.floor(day) + 1, day + 0.5);
      if (!this.playing) cue.open = false;
      else if (!cue.open) {
        if (t < day - CUE_LEAD || t >= end) continue;
        cue.open = true;
        cue.openedAt = time;
        for (const track of tracks) {
          if (!track.battle) {
            track.wholeAt = NaN;
            track.jumping = track.placed;
          }
          track.staged = true;
        }
      } else if (t >= end) {
        const whole = tracks.every((track) => time - track.wholeAt >= hold);
        if (whole || time - cue.openedAt > hold + 1.5) cue.open = false;
      }
      if (this.playing)
        for (const track of tracks) {
          if (cue.open && !track.alive) track.bornAt = time;
          track.alive = cue.open;
        }
    }
  }

  /** Whether the month of `t` is the one of its battle. */
  private fought(track: Track, t: number): boolean {
    if (track.staged) return true;
    const { op, clash } = track;
    if (clash < 0 || t < track.from || t >= track.to) return false;
    return (
      op.end - op.start < 0.2 || Math.floor(t) >= Math.floor(this.dayOf(track))
    );
  }

  /** Share of the route covered: by date, but at the battle all its month. */
  private progress(track: Track, t: number): number {
    const { op, clash } = track;
    const span = op.end - op.start;
    const by = (at: number) =>
      span > 0 ? Math.max(0, Math.min(1, (at - op.start) / span)) : 1;
    if (track.staged) return clash;
    if (!track.battle) return by(t);
    const month = Math.floor(t);
    const near = Math.max(0, clash - (6 * DEG) / track.path.total);
    const from = Math.min(clash, Math.max(near, by(month)));
    return from + (clash - from) * smooth(0, 0.3, t - month);
  }

  /** Gives every fleet of a battle water of its own, on parallel courses. */
  private settle(t: number, stage: Stage) {
    const { placed, tmp, tmp2, tmp3 } = this;
    placed.length = 0;
    for (const track of this.fleets) {
      track.battle = this.fought(track, t);
      track.shared = false;
      track.leadWant = null;
      if (!track.battle) continue;
      if (track.cast.main === "infantry") track.cast = castOf(track.op, t);
      const size = stage.size(track.cast.main, "sea");
      track.size = size;
      track.path.at(this.progress(track, t), track.target, track.tangent);
      track.spot.copy(track.target);
      let near = Infinity;
      let lead: Track | null = null;
      for (const other of placed) {
        const gap =
          track.target.distanceTo(other.spot) / Math.max(size, other.size);
        const root = other.leadWant ?? other;
        if (gap < near && gap < (track.lead === root ? 8.5 : 6.5)) {
          near = gap;
          lead = root;
        }
      }
      const guide = lead ?? track;
      if (lead) {
        track.leadWant = lead;
        lead.shared = true;
      }
      const ahead = guide.placed ? guide.heading : guide.tangent;
      const side = tmp2.crossVectors(ahead, guide.spot);
      const free = (at: Vector3) => {
        for (const other of placed) {
          const s = (size + other.size) / 2;
          tmp3.copy(at).sub(other.spot);
          if (
            Math.abs(tmp3.dot(side)) < 1.5 * s &&
            Math.abs(tmp3.dot(ahead)) < 3.6 * s
          )
            return false;
        }
        for (let k = -0.5; k < 0.55; k += 0.1)
          if (
            stage.mask.at(
              tmp3
                .copy(at)
                .addScaledVector(ahead, k * size)
                .normalize()
            )
          )
            return false;
        return true;
      };
      if (free(track.target)) track.slot = -1;
      else {
        let cost = Infinity;
        let slot = -1;
        const offer = (key: number, from: Vector3, x: number, z: number) => {
          tmp
            .copy(from)
            .addScaledVector(ahead, x)
            .addScaledVector(side, z)
            .normalize();
          const price =
            tmp.distanceTo(track.target) * (key === track.slot ? 0.75 : 1);
          if (price >= cost || !free(tmp)) return;
          cost = price;
          slot = key;
          track.spot.copy(tmp);
        };
        for (let k = 0; k < 48; k++) {
          const reach = size * 0.6 * (1 + (k >> 4));
          const a = ((k & 15) / 16) * TAU;
          offer(k, track.target, Math.cos(a) * reach, Math.sin(a) * reach);
        }
        placed.forEach((other, q) => {
          const s = (size + other.size) / 2;
          for (let k = 0; k < 10; k++)
            offer(
              48 + q * 10 + k,
              other.spot,
              (k < 4 ? 0 : k % 2 ? 3.7 : -3.7) * s,
              (k < 4 ? [1, -1, 2, -2][k]! : [0, 1, -1][(k - 4) >> 1]!) *
                1.55 *
                s
            );
        });
        track.slot = slot;
      }
      placed.push(track);
    }
  }

  private open(track: Track, stage: Stage) {
    if (track.groups.length) return;
    const { op, domain } = track;
    if (op.loop && domain !== "land") {
      track.rail = new Rail(op.path, domain === "air", op.oneWay === true);
      track.travel = track.seed * track.rail.length;
    }
    const groups =
      domain === "land"
        ? Math.max(1, Math.ceil(op.count / 2))
        : track.rail
          ? Math.max(1, domain === "sea" ? op.count : Math.ceil(op.count / 2))
          : 1;
    track.groups = Array.from(
      { length: groups },
      (_, i) => new Squad(track, i, stage)
    );
  }

  update(t: number, time: number, view: GlobeView, still: boolean) {
    const { stage, craft } = this;
    if (!stage || !craft) return;
    const dt = this.last ? Math.max(0, Math.min(0.1, time - this.last)) : 0;
    this.last = time;
    const distance = Math.max(1.02, view.camera.length());
    const altitude = distance - 1;
    const half = Math.tan((view.fov * DEG) / 2);
    stage.time = still ? 0 : time;
    stage.dt = still ? 0 : dt;
    stage.still = still;
    stage.px = (2 * altitude * half) / view.height;
    stage.edge = 0.8 * stage.px;
    this.frame++;
    let surveys = 1;
    const near = 1.75 / altitude;
    stage.scale =
      Math.max(0.78, Math.min(3.3, near ** 0.5)) *
      Math.max(0.8, Math.min(1.35, view.height / 900)) ** 0.7;
    stage.airSpeed = 25 * Math.max(0.8, Math.min(2.4, near ** 0.42)) * stage.px;
    stage.seaSpeed =
      5.2 * Math.max(0.8, Math.min(2.4, near ** 0.42)) * stage.px;
    stage.eye.copy(view.camera).normalize();
    stage.horizon = 1 / distance;
    stage.north
      .set(0, 1, 0)
      .addScaledVector(stage.eye, -stage.eye.y)
      .normalize();
    this.tmp.crossVectors(stage.north, stage.eye);
    this.light
      .copy(stage.eye)
      .multiplyScalar(0.8)
      .addScaledVector(stage.north, 0.62)
      .addScaledVector(this.tmp, -0.5)
      .normalize();
    craft.begin(this.light, view.camera, stage.north);
    this.fx.begin(time, view.camera);

    const tier = altitude > 1.35 ? 0 : altitude > 0.55 ? 1 : 2;
    const corner = Math.atan(half * Math.hypot(1, 1.9)) + 0.04;
    const reach = Math.sin(corner) * distance;
    const cap = Math.min(
      Math.acos(stage.horizon) + 2 * DEG,
      reach < 1 ? Math.asin(reach) - corner + 6 * DEG : Math.PI / 2
    );
    const viewCos = Math.cos(cap);

    this.follow(t, time, still);
    this.direct(t, time);
    if (still || t !== this.settledAt || time - this.settled >= 0.1) {
      this.settledAt = t;
      this.settled = time;
      this.settle(t, stage);
    }
    this.order.length = 0;
    for (const track of this.tracks) {
      const { op } = track;
      if (track.domain === "air") track.battle = this.fought(track, t);
      const inRange = t >= track.from && t < track.to;
      if (this.playing && track.clash >= 0) {
        if (!track.alive && track.presence <= 0) track.staged = false;
      } else if (inRange && !track.alive) {
        track.alive = true;
        track.bornAt = time;
      } else if (!inRange && track.alive && time - track.bornAt >= LINGER)
        track.alive = false;
      if (!this.playing && (inRange || track.presence <= 0))
        track.staged = false;
      if (!track.alive && track.presence <= 0) continue;
      this.open(track, stage);
      const key = Math.floor(Math.max(op.start, Math.min(op.end, t)) * 2);
      if (key !== track.castAt) {
        track.castAt = key;
        const next = castOf(op, key / 2);
        const { cast } = track;
        if (
          next.main !== cast.main ||
          next.escort !== cast.escort ||
          next.foe !== cast.foe
        ) {
          track.cast = next;
          track.castKey++;
        }
      }
      track.size = stage.size(track.cast.main, track.domain);
      if (track.rail)
        track.size *= Math.max(
          0.8,
          Math.min(
            1,
            track.rail.length / (track.size * (track.domain === "sea" ? 9 : 12))
          )
        );
      this.advance(track, t, stage.dt, stage);
      if (track.rail && track.domain === "sea" && track.known < 1) {
        if (track.rail.measured)
          track.known = still ? 1 : Math.min(1, track.known + stage.dt / 1.2);
        else if (stage.mask.ready && (surveys-- > 0 || still))
          track.rail.survey(stage.mask, still ? 1e3 : 48);
      }
      const stride = track.rail
        ? Math.ceil(
            (track.groups.length *
              track.size *
              ((track.groups[0]?.depth ?? 1) + 2)) /
              track.rail.length
          )
        : 1;
      for (const squad of track.groups) {
        if (track.domain !== "land") squad.arrange(tier, false);
        this.locate(squad);
        const facing = squad.center.dot(stage.eye);
        squad.score =
          track.alive &&
          facing > viewCos &&
          squad.index % stride === 0 &&
          (!squad.index || squad.index + stride <= track.groups.length)
            ? track.importance *
              (track.battle ? 2.5 : 1) *
              (squad.index ? 0.55 : 1) *
              (0.35 + (0.65 * (facing - viewCos)) / (1 - viewCos)) *
              (time - track.bornAt < 3 ? 1.4 : 1)
            : 0;
        if (squad.score > 0 || squad.alpha > 0) this.insert(squad);
      }
    }

    let used = 0;
    let sort = still || time - this.sorted >= 0.1;
    this.visible = 0;
    for (const squad of this.order) {
      const { track } = squad;
      const cost = track.domain === "land" ? 3 : squad.seats.length;
      const crowd = tier === 0 && squad.index > 0 && track.domain === "air";
      const ends =
        tier === 0 && squad.index > (track.domain === "land" ? 0 : 2);
      squad.want =
        squad.score > 0 &&
        !crowd &&
        !ends &&
        used + cost <= this.budget &&
        !this.jammed(squad, stage);
      if (squad.want) used += cost;
      if (squad.want && squad.fresh && track.domain === "sea") sort = true;
      squad.alpha = approach(
        squad.alpha,
        squad.want ? 1 : 0,
        dt / (track.staged ? CUE_FADE : FADE)
      );
    }
    if (sort) {
      this.sorted = time;
      this.untangle(stage);
    }
    for (const squad of this.order) {
      const { track } = squad;
      const alpha = squad.alpha * track.presence;
      if (alpha <= 0.004) {
        squad.fresh = true;
        if (!squad.want) squad.fight = null;
        continue;
      }
      this.visible++;
      if (track.domain === "land") this.army(squad, alpha, stage, tier);
      else this.sail(squad, alpha, stage);
    }
    if (!still) this.muster(stage, time, distance, half, half * view.aspect);
    craft.end();
    this.fx.end();
  }

  /** Hides the lesser of two ships of different operations about to touch. */
  private untangle(stage: Stage) {
    const { order, traffic, p } = this;
    let n = 0;
    const add = (
      squad: Squad,
      seat: number,
      size: number,
      kind: number,
      seen: boolean
    ) => {
      const one = (traffic[n] ??= {
        squad,
        seat,
        rank: 0,
        seen,
        held: false,
        press: false,
        half: 0,
        wide: 0,
        line: new Float32Array(LOOK.length * 6),
      });
      n++;
      one.squad = squad;
      one.seat = seat;
      one.rank =
        kind * 1e6 - squad.track.importance * 1e3 + squad.track.seed * 10;
      one.seen = seen;
      one.press = kind === 1 && !seen;
      one.held = false;
      one.half = HULL * size;
      one.wide = BEAM * size + stage.px;
      return one.line;
    };
    for (const squad of order) {
      const { track, fight } = squad;
      if (track.domain !== "sea") continue;
      squad.held.fill(0);
      const alpha = squad.alpha * track.presence;
      if (!squad.want && alpha <= 0.004) continue;
      const reach = (squad.depth + 9) * track.size + squad.speed * 4;
      const near = order.some(
        (other) =>
          other.track !== track &&
          other.track.domain === "sea" &&
          (other.want || other.alpha > 0) &&
          other.center.distanceTo(squad.center) <
            reach + (other.depth + 9) * other.track.size
      );
      if (!near) continue;
      const crowds = fight?.crowds === true;
      for (let i = 0; i < squad.seats.length; i++) {
        const state = fight?.states[i];
        if (state?.taken || (state && state.alpha <= 0)) continue;
        const kind = crowds ? 0 : track.battle ? (i ? 2 : 1) : 3;
        const line = add(
          squad,
          i,
          squad.sizeOf(i),
          kind,
          !squad.fresh && alpha * squad.wet[i]! > 0.02
        );
        for (let k = 0; k < LOOK.length; k++) {
          squad.pose(i, squad.speed * LOOK[k]! - (state?.lag ?? 0), p);
          p.at.toArray(line, k * 6);
          p.forward.toArray(line, k * 6 + 3);
        }
      }
      if (crowds)
        for (const guest of squad.guests) {
          const line = add(squad, -1, guest.size, 0, true);
          for (let k = 0; k < LOOK.length; k++) {
            p.at
              .copy(guest.at)
              .addScaledVector(guest.forward, guest.pace * LOOK[k]!);
            p.at.toArray(line, k * 6);
            guest.forward.toArray(line, k * 6 + 3);
          }
        }
    }
    const list = traffic.slice(0, n).sort((a, b) => a.rank - b.rank);
    list.forEach((one, i) => {
      if (one.seat < 0) return;
      const looks = one.seen ? 4 : LOOK.length;
      for (let j = 0; j < n && !one.held; j++) {
        const other = list[j]!;
        if (other.squad.track === one.squad.track) continue;
        const above = j < i && (!other.held || other.press);
        if (
          one.seen
            ? !(above && (other.seen || other.press))
            : !(above || other.seen)
        )
          continue;
        for (let k = 0; k < looks && !one.held; k++)
          one.held = touch(one, other, k * 6);
      }
      if (one.held) one.squad.held[one.seat] = 1;
    });
  }

  /** Its twin, or two formations of its side, already fly around the place. */
  private jammed(squad: Squad, stage: Stage): boolean {
    const { track } = squad;
    if (track.domain !== "air") return false;
    const reach = Math.cos(CROWD * stage.scale * stage.px);
    const hub = track.rail?.hub ?? track.anchor;
    let near = 0;
    for (const other of this.order) {
      if (other === squad) break;
      if (!other.want || other.track.domain !== "air") continue;
      if (other.track.op.faction !== track.op.faction) continue;
      if (hub.dot(other.track.rail?.hub ?? other.track.anchor) <= reach)
        continue;
      if (other.track !== track && other.track.cast.main === track.cast.main)
        return true;
      near++;
    }
    return near > 1;
  }

  private insert(squad: Squad) {
    const { order } = this;
    let i = order.length;
    order.push(squad);
    while (i > 0 && order[i - 1]!.score < squad.score) {
      order[i] = order[i - 1]!;
      i--;
    }
    order[i] = squad;
  }

  private locate(squad: Squad) {
    const { track } = squad;
    if (track.rail) {
      squad.pose(0, 0, this.p);
      squad.center.copy(this.p.at);
    } else squad.center.copy(track.anchor);
  }

  private advance(track: Track, t: number, dt: number, stage: Stage) {
    const { op } = track;
    const target = track.alive && !track.jumping ? 1 : 0;
    if (track.domain !== "land") {
      const cruise = track.domain === "air" ? stage.airSpeed : stage.seaSpeed;
      track.travel +=
        (track.rail ? Math.min(cruise, track.rail.length / 22) : cruise) * dt;
    }
    if (!track.rail) {
      let f = this.progress(track, t);
      if (op.loop) {
        const u =
          (stage.time / Math.max(30, track.path.total * 70) + track.seed) % 1;
        f = u < 0.5 ? 2 * u : 2 - 2 * u;
      }
      track.path.at(f, track.target, track.tangent);
      if (track.battle && track.domain === "sea") track.target.copy(track.spot);
      if (!track.placed) {
        track.lead = track.leadWant;
        track.anchor.copy(track.target);
        track.heading.copy(track.tangent);
        track.jumping = false;
        track.moving = 0;
        track.placed = true;
        this.berth(track, stage);
        track.oval = track.ovalWant;
      } else {
        const gap = track.anchor.angleTo(track.target);
        let moved = 0;
        const joins =
          track.alive &&
          track.battle &&
          track.lead !== track.leadWant &&
          !(track.staged && (track.lead ?? track).presence >= 1);
        if (stage.still) {
          track.anchor.copy(track.target);
          track.lead = track.leadWant;
        } else if (track.jumping || joins || gap > JUMP) {
          track.jumping = true;
          if (
            track.presence <= 0.02 ||
            (track.staged && track.groups.every((s) => s.alpha <= 0.004))
          ) {
            track.lead = track.leadWant;
            track.anchor.copy(track.target);
            track.heading.copy(track.tangent);
            track.jumping = false;
            this.berth(track, stage);
            track.oval = track.ovalWant;
          }
        } else if (gap > 1e-7) {
          const step = Math.min(
            1,
            (Math.min(14 * DEG, Math.max(2.5 * DEG, gap * 1.2)) * dt) / gap
          );
          slerp(track.anchor, track.target, step, track.anchor).normalize();
          moved = gap * step;
        }
        track.moving = approach(
          track.moving,
          dt > 0 && moved / dt > 0.15 * DEG ? 1 : 0,
          dt * 0.9
        );
      }
      this.steer(track, dt);
      if (
        track.domain === "sea" &&
        (track.ovalAt.angleTo(track.anchor) > track.size * 3 ||
          (track.shared && this.frame % 30 === 0))
      )
        this.berth(track, stage);
      track.oval = approach(track.oval, track.ovalWant, dt * 0.8);
    } else track.placed = true;
    track.presence = approach(
      track.presence,
      target,
      dt / (track.staged ? (track.jumping ? CUE_CUT : CUE_FADE) : FADE) ||
        (stage.still ? 1 : 0)
    );
    if (!track.placed || track.jumping || track.presence < 1)
      track.wholeAt = NaN;
    else if (!(track.wholeAt <= stage.time)) track.wholeAt = stage.time;
    if (track.presence <= 0 && !track.alive) track.placed = false;
  }

  /** Finds water enough to steam in circles; without it the ships wait. */
  private berth(track: Track, stage: Stage) {
    track.ovalAt.copy(track.anchor);
    if (track.domain !== "sea") {
      track.ovalWant = track.domain === "air" ? STATION : 0;
      track.ovalSide = track.seed < 0.5 ? 1 : -1;
      return;
    }
    const side = this.tmp2.crossVectors(track.heading, track.anchor);
    const crew = track.shared
      ? this.placed.filter((other) => other.leadWant === track)
      : [];
    for (const size of track.shared
      ? [MELEE]
      : [STATION, STATION * 0.7, STATION * 0.45]) {
      let dry = true;
      for (let i = 0; i < 16 * (1 + crew.length) && dry; i++) {
        OVAL.at(i / 16, OVAL_OUT);
        const centre = i < 16 ? track.anchor : crew[(i >> 4) - 1]!.spot;
        this.tmp
          .copy(centre)
          .addScaledVector(
            track.heading,
            OVAL_OUT[0]! * size * track.size * 1.15
          )
          .addScaledVector(side, OVAL_OUT[1]! * size * track.size * 1.4)
          .normalize();
        dry = !stage.mask.at(this.tmp);
      }
      if (dry) {
        track.ovalWant = size;
        return;
      }
    }
    track.ovalWant = 0;
  }

  private steer(track: Track, dt: number) {
    const h = track.heading;
    const n = track.anchor;
    if (track.tangent.lengthSq() > 1e-8) {
      if (h.dot(track.tangent) < -0.9) this.tmp.crossVectors(n, h);
      else this.tmp.copy(track.tangent);
      h.lerp(this.tmp, Math.min(1, dt * 1.6));
    }
    h.addScaledVector(n, -h.dot(n));
    if (h.lengthSq() < 1e-8) h.set(n.z, 0, -n.x);
    h.normalize();
  }

  private sail(squad: Squad, alpha: number, stage: Stage) {
    const { track, seats, fight } = squad;
    const { p } = this;
    const air = track.domain === "air";
    const parked = squad.anchored;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i]!;
      const state = fight?.states[i];
      if (state?.taken) {
        if (state.alpha === 0) squad.wet[i] = 0;
        continue;
      }
      const ahead = -(state?.lag ?? 0);
      squad.pose(i, ahead, p);
      const size = squad.sizeOf(i);
      let want = 1;
      if (!air && stage.mask.ready && !(i === 0 && !track.rail)) {
        want = squad.afloat(i, p, size, ahead, this.frame);
      }
      if (squad.held[i]) want = 0;
      if (state && state.alpha <= 0) squad.wet[i] = 0;
      else
        squad.wet[i] =
          stage.still || squad.fresh
            ? want
            : approach(
                squad.wet[i]!,
                want,
                stage.dt / (this.playing ? CUE_FADE : squad.held[i] ? 1.1 : 1.6)
              );
      const a = alpha * p.alpha * squad.wet[i]! * (state?.alpha ?? 1);
      if (a <= 0.004) continue;
      if (air) {
        const lean = squad.bend * track.size * 1.9;
        const bank = (0.88 * lean) / Math.hypot(1, lean);
        stage.plane(s.model, p.at, p.forward, size, a, bank, {
          lift:
            1 + ((track.seed * 7 + i * 0.31) % 0.35) - (s.escort ? -0.25 : 0),
          bend: squad.bend,
          trail: HEAVY.test(s.model) ? 0.4 : 0,
          rim: squad.rim,
        });
        continue;
      }
      let sink = state?.sink ?? 0;
      let way = parked ? 0 : 1;
      if (SUBMARINE.test(s.model) && !stage.still && !state) {
        const dive = smooth(
          0.35,
          0.9,
          Math.sin((TAU * stage.time) / 34 + track.seed * 9 + i)
        );
        sink = 0.006 + dive * 0.1;
        way *= 1 - dive * 0.9;
      }
      stage.ship(
        s.model,
        p.at,
        p.forward,
        size,
        a,
        way * (state?.lag ? 0.2 : 1),
        {
          sink,
          burn: state?.burn ?? 0,
          pitch: state?.pitch ?? 0,
          roll: (state?.roll ?? 0) - Math.atan(squad.bend * size * 0.5) * 0.4,
          bend: squad.bend,
          seed: (track.seed + i * 0.37) % 1,
          rim: squad.rim,
        }
      );
    }
    if (air || stage.mask.ready) squad.fresh = false;
    if (fight) {
      const before = squad.guests;
      squad.guests = [];
      stage.log = fight.crowds ? squad.guests : null;
      fight.step(stage.dt);
      stage.log = null;
      if (stage.dt > 0)
        squad.guests.forEach((guest, i) => {
          const last = before[i];
          guest.pace =
            last?.size === guest.size
              ? last.at.distanceTo(guest.at) / stage.dt
              : squad.speed;
        });
      if (fight.done) {
        squad.fight = null;
        squad.rested = stage.time + 12 + chance() * 10;
      }
    }
  }

  /** Starts a fight where one happened, never two at once in a formation. */
  private muster(
    stage: Stage,
    time: number,
    distance: number,
    tall: number,
    wide: number
  ) {
    if (time < this.nextFight) return;
    this.nextFight = time + 1;
    let busy = 0;
    let engaged = false;
    for (const { fight, track } of this.order)
      if (fight) {
        busy++;
        engaged ||= track.battle;
      }
    const full = busy >= this.fights;
    if (full && (engaged || busy > this.fights)) return;
    let best: Squad | null = null;
    let score = 0;
    const east = this.tmp2.crossVectors(stage.north, stage.eye);
    for (const squad of this.order) {
      const { track, center } = squad;
      const depth = distance - center.dot(stage.eye);
      const x = center.dot(east) / (depth * wide);
      const y = center.dot(stage.north) / (depth * tall);
      if (
        Math.abs(x) > 0.8 ||
        Math.abs(y) > 0.75 ||
        track.groups.some((s) => s.fight) ||
        !track.cast.foe ||
        squad.alpha < 1 ||
        track.presence < 1 ||
        track.moving > 0.1 ||
        (full && !track.battle) ||
        (track.clash >= 0 && !track.battle) ||
        (track.domain === "sea" && !this.roomy(squad))
      )
        continue;
      if (!squad.rested) squad.rested = time + 0.5 + chance() * 2;
      if (time < squad.rested) continue;
      if (track.domain === "sea" && !stage.mask.ready) continue;
      if (track.rail && track.rail.length < track.size * 12) continue;
      const ends = squad.pose(0, squad.speed * 12, this.p).alpha;
      if (ends < 0.9 || squad.pose(0, 0, this.p).alpha < 0.95) continue;
      const s = (track.battle ? 4 : 2) - Math.hypot(x, y) + chance() * 0.6;
      if (s > score) {
        score = s;
        best = squad;
      }
    }
    if (!best) return;
    const { foe } = best.track.cast;
    const sea = best.track.domain === "sea";
    const metres = this.craft!.metres(foe!);
    const rival = sea ? this.rivalOf(best) : undefined;
    best.fight = SUBMARINE.test(foe!)
      ? new SubmarineAttack(stage, best, foe!)
      : !sea
        ? new Interception(stage, best, foe!)
        : metres < 60
          ? new AirStrike(stage, best, foe!)
          : new GunDuel(stage, best, foe!, rival);
    this.nextFight = time + 3.5;
  }

  /** The enemy fleet that shares its battle, if it is in sight. */
  private rivalOf(squad: Squad): Squad | undefined {
    const { track } = squad;
    const root = track.lead ?? track;
    let best: Squad | undefined;
    for (const other of this.order)
      if (
        other.track !== track &&
        (other.track.lead ?? other.track) === root &&
        other.alpha === 1 &&
        !other.held[0] &&
        other.center.distanceTo(squad.center) < 8 * track.size &&
        rivals(other.track.op, track.op) &&
        (!best ||
          other.center.distanceTo(squad.center) <
            best.center.distanceTo(squad.center))
      )
        best = other;
    return best;
  }

  /** Water enough around it for a fight that brings ships of its own. */
  private roomy(squad: Squad): boolean {
    const { track } = squad;
    if (squad.held.includes(1)) return false;
    const { foe } = track.cast;
    const metres = this.craft!.metres(foe!);
    if (metres < 60 && !SUBMARINE.test(foe!)) return true;
    if (!SUBMARINE.test(foe!) && this.rivalOf(squad)) return true;
    return !this.order.some(
      (other) =>
        other !== squad &&
        other.track.domain === "sea" &&
        other.alpha > 0 &&
        (other.fight?.crowds || other.track.battle) &&
        other.center.distanceTo(squad.center) <
          (other.track.battle ? 6 : 14) * track.size
    );
  }

  private army(squad: Squad, alpha: number, stage: Stage, tier: number) {
    const { track, index } = squad;
    const S = track.size;
    const foot = track.op.unit === "infantry";
    const count = foot ? 3 + tier : tier ? 3 : 2;
    const pitch = S * (foot ? 0.95 : 1.6);
    const m = track.moving;
    const rank = Math.ceil(index / 2);
    const flank = index % 2 ? 1 : -1;
    const side = this.tmp2.crossVectors(track.heading, track.anchor);
    const rx = pitch * count * 0.45;
    const rz = pitch * 1.1;
    for (let k = 0; k < count; k++) {
      let x = -rank * S * 2 - k * pitch;
      let z = flank * rank * S * 3.4;
      this.p.forward.copy(track.heading);
      if (foot) {
        const phi =
          (TAU * stage.time) / (16 + 4 * track.seed) +
          track.seed * TAU +
          index * 1.7 -
          k * 0.55;
        const hx = -rx * Math.sin(phi);
        const hz = rz * Math.cos(phi);
        const len = Math.hypot(hx, hz) || 1;
        x = -rank * S * 2 + rx * Math.cos(phi) * (1 - m) - k * pitch * m;
        z += rz * Math.sin(phi) * (1 - m);
        this.p.forward
          .multiplyScalar((hx / len) * (1 - m) + m)
          .addScaledVector(side, (hz / len) * (1 - m));
      } else z += k % 2 ? 0.18 * S : 0;
      this.p.at
        .copy(track.anchor)
        .addScaledVector(track.heading, x)
        .addScaledVector(side, z)
        .normalize();
      if (stage.mask.ready) {
        const dry = stage.mask.at(this.p.at) ? 1 : 0;
        squad.wet[k] = stage.still
          ? dry
          : approach(squad.wet[k]!, dry, stage.dt / 0.8);
        if (squad.wet[k]! <= 0) continue;
      }
      const shown = alpha * squad.wet[k]!;
      const step =
        foot && !stage.still
          ? Math.abs(Math.sin(stage.time * 7 + k * 1.3 + index)) * S * 0.07
          : 0;
      stage.soldier(
        track.cast.main,
        this.p.at,
        this.p.forward,
        S,
        shown,
        track.tint,
        step
      );
      if (track.cast.main !== "tank") continue;
      const sweep = stage.still
        ? 0
        : Math.sin(stage.time * 0.45 + track.seed * 9 + k * 1.9 + index) *
          0.7 *
          (1 - m);
      this.tmp.crossVectors(track.heading, this.p.at);
      this.p.forward
        .multiplyScalar(Math.cos(sweep))
        .addScaledVector(this.tmp, Math.sin(sweep));
      stage.soldier("turret", this.p.at, this.p.forward, S, shown, track.tint);
    }
  }

  dispose() {
    this.disposed = true;
    this.craft?.dispose();
    this.fx.dispose();
  }
}
