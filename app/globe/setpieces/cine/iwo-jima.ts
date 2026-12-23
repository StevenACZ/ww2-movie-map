import { type Object3D, Vector3 } from "three";
import islandUrl from "./dem/iwo-jima.webp";
import { aim } from "./aircraft";
import { battleship, escort, HAZE_GREY, type Paint } from "./fleet";
import { Fx, type Window } from "./fx";
import { shellburst } from "./havoc";
import { dinahMight } from "./iwo-bomber";
import {
  groundwork,
  INLAND,
  islandMesh,
  loadIsland,
  NORTHEAST,
  type Plot,
  plotMesh,
  SEAWARD,
  SOUTHWEST,
  STRIP,
  SURF_GLSL,
} from "./iwo-island";
import {
  amtrac,
  bore,
  colours,
  corsair,
  gunAmtrac,
  gunTube,
  lampMesh,
  lantern,
  lst,
  mountainGun,
  pipe,
  plaque,
  reunionStone,
  shellCase,
  tailgate,
  TAILGATE,
  Treads,
  tussock,
  twoSided,
} from "./iwo-kit";
import {
  arisaka,
  cineCamera,
  DEFENDER,
  garand,
  MARINE,
  soldierly,
  speedGraphic,
} from "./iwo-men";
import {
  ABOARD,
  armada,
  ASH,
  ASHORE,
  at,
  BEACHED,
  BOMBER,
  CAVE,
  COVER,
  DIVE,
  END,
  FIRE,
  FIRST,
  FLAGSHIP,
  FLEET,
  FLIGHT,
  GATE,
  GLIDE,
  HITS,
  MOODS,
  MORTARS,
  nearing,
  NEST,
  PEAKS,
  PHOTO,
  rise,
  SALVOS,
  shots,
  SHUTTER,
  STONE,
  STRAFE,
  THUDS,
  TODAY,
  TOUCHDOWN,
  type Triple,
  TUNNEL,
  VOLLEY,
  WAVE,
} from "./iwo-plan";
import { photoSign } from "./iwo-sign";
import {
  crate,
  footprint,
  landingGear,
  letter,
  loadedAmtrac,
  pencil,
  stretcher,
} from "./iwo-props";
import { IWO_CUES } from "./iwo-sound";
import { Herd } from "./landing";
import { Mirror } from "./mirror";
import { Ocean } from "./ocean";
import { truck } from "./norman";
import { fly, Flight, heading, shipMesh } from "./planes";
import { freighter } from "./relics";
import type { CineDef } from "./scene";
import { center, frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { LAMPS } from "./snow";
import {
  crouched,
  DASH,
  type Foot,
  pace,
  portArms,
  type Pose,
  prone,
  Props,
  SLOG,
  standing,
  type Trail,
  Troupe,
  WALK,
} from "./troupe";
import { Wash } from "./wash";

const M = 0.001;
const PAINT: Paint = { ...HAZE_GREY, side: 0x5c6871, upper: 0x717d85 };

const LANDING: Plot = [-0.012, -0.018, 0.052, 0.034];
const CREST: Plot = [PEAKS.first.u + 0.002, PEAKS.first.d, 0.02, 0.018];
const LEDGE: Plot = [NEST.u + 0.006, NEST.d, 0.02, 0.02];
const LAWN: Plot = [STONE.u - 0.004, STONE.d, 0.022, 0.02];

const CRAWLERS: [u: number, d: number, speed: number][] = [
  [-0.785, -0.012, 0.0036],
  [-0.735, 0.012, 0.0048],
  [-0.7, -0.022, 0.0032],
  [-0.655, -0.004, 0.0044],
  [-0.61, 0.02, 0.005],
  [-0.56, -0.014, 0.0036],
];

const spot = new Vector3();

function aboard(
  [x, y, z]: Triple,
  yaw: number,
  pitch: number,
  roll: number,
  local: Triple
): Triple {
  spot
    .set(...local)
    .multiplyScalar(M)
    .applyQuaternion(aim(yaw, pitch, roll));
  return [spot.x + x, spot.y + y, spot.z + z];
}

function settle(from: Pose, to: Pose, k: number): Pose {
  if (k >= 1) return to;
  const near = (a: number, b: number) => a + (b - a) * k;
  return {
    ...to,
    root: mix(from.root, to.root, k),
    turn: mix(from.turn, to.turn, k),
    bend: mix(from.bend, to.bend, k),
    feet: from.feet.map((foot, i) => {
      const goal = to.feet[i]!;
      const far = Math.abs(goal.at[2] - foot.at[2]);
      const place = mix(foot.at, goal.at, k);
      place[1] += Math.min(0.06, far * 0.2) * Math.sin(k * Math.PI);
      return {
        ...goal,
        at: place,
        yaw: near(foot.yaw ?? 0, goal.yaw ?? 0),
        pitch: near(foot.pitch ?? 0, goal.pitch ?? 0),
      };
    }) as Pose["feet"],
  };
}

function hold(shot: Shot, t: number, eye: Triple, look: Triple) {
  shot.eye = [
    [t, ...eye],
    [t + 1, ...eye],
  ];
  shot.look = [
    [t, ...look],
    [t + 1, ...look],
  ];
}

function upright(shot: Shot, [x, y, z]: Triple) {
  (shot.focus ??= new Vector3()).set(x, y, z);
}

function mix(a: Triple, b: Triple, k: number): Triple {
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function course(points: [number, number][]) {
  const list: [number, number, number][] = [];
  const n = points.length;
  let total = 0;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(n - 1, i + 2)]!;
    for (let j = i ? 1 : 0; j <= 10; j++) {
      const u = j / 10;
      const q = [0, 1].map(
        (k) =>
          0.5 *
          (2 * p1[k]! +
            (p2[k]! - p0[k]!) * u +
            (2 * p0[k]! - 5 * p1[k]! + 4 * p2[k]! - p3[k]!) * u * u +
            (3 * p1[k]! - p0[k]! - 3 * p2[k]! + p3[k]!) * u * u * u)
      );
      const last = list[list.length - 1];
      if (last) total += Math.hypot(q[0]! - last[1], q[1]! - last[2]);
      list.push([total, q[0]!, q[1]!]);
    }
  }
  return (s: number): [number, number] => {
    let i = 0;
    while (i < list.length - 2 && list[i + 1]![0] <= s) i++;
    const a = list[i]!;
    const b = list[i + 1]!;
    const u = (s - a[0]) / Math.max(1e-6, b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
  };
}

const scene: CineDef = {
  heavy: ASHORE + 2,
  shots,
  cues: IWO_CUES,
  labels: [
    {
      text: { en: "Mount Suribachi", es: "Monte Suribachi" },
      from: FLEET + 1.6,
      to: WAVE - 0.6,
      at: (_t, out) => out.set(...at(-1.26, 0.02, 0.2)),
    },
  ],
  async build(stage) {
    const { env, scene: root } = stage;
    const isle = await loadIsland(islandUrl);
    await stage.breathe();
    const water: Object3D[] = [];
    const mirror = new Mirror(stage, water);
    const wash = new Wash();
    const earth = groundwork(stage, mirror);
    const ground = (x: number, z: number) => isle.height(x, z);
    const churn = (
      x: number,
      z: number,
      yaw: number,
      strength: number,
      trail: number
    ) => {
      wash.wake(x, z, yaw, 0.0066, 0.0031, strength, trail);
      const row = wash.uniforms.uWakeB.value.find(
        (v) => v.z > 0 && v.y === 0.0031
      );
      if (row) row.z = -row.z;
    };
    const g = (u: number, d: number) => {
      const [x, , z] = at(u, d);
      return isle.height(x, z);
    };
    const on = (u: number, d: number, up = 0) => at(u, d, g(u, d) + up);
    scene.floor = (x, z, t) =>
      t >= TUNNEL && t < FIRST ? 0 : Math.max(0, ground(x, z));
    const plots = [LANDING, CREST, LEDGE, LAWN];
    const land: Object3D[] = [
      earth.land(islandMesh(isle, plots, stage.mobile ? 1.5 : 1)),
    ];
    await stage.breathe();
    const fine = stage.mobile ? 1.6 : 1;
    for (const [plot, step] of [
      [LANDING, 0.00038],
      [CREST, 0.0005],
      [LEDGE, 0.0008],
      [LAWN, 0.0007],
    ] as const)
      land.push(earth.land(plotMesh(plot, step * fine, ground)));
    water.push(...land);
    const ocean = new Ocean(stage, wash, mirror, {
      deep: 0x0b2c3f,
      crest: 0x2f7480,
      height: 1.1,
      wind: 340,
      foam: 0.6,
      surf: SURF_GLSL,
    });
    ocean.uniforms.uSurf.value = 1;
    root.add(ocean.mesh);
    water.push(ocean.mesh);
    const fx = new Fx(stage, stage.mobile ? 1700 : 3000);
    await stage.breathe();

    const big = battleship({
      guns: [3, 2, 2, 3],
      masts: "tripod",
      funnels: 1,
      paint: PAINT,
      train: -Math.PI / 2,
      lift: 0.14,
    });
    const flagship = [big.hull, big.aft, big.fore].map((part, i) => {
      const mesh = shipMesh(stage, part, i ? 0 : 1);
      root.add(mesh);
      return mesh;
    });
    await stage.breathe();
    const herd = (
      geometry: ConstructorParameters<typeof Herd>[1],
      count: number,
      unit?: number
    ) => new Herd(stage, geometry, count, unit);
    const escorts = herd(escort(114, PAINT), 26);
    const cargo = herd(freighter(), 30, 0.14);
    const landers = herd(lst(), 30);
    const lorries = herd(truck(), 8);
    await stage.breathe();
    const tracked = herd(amtrac(), 3);
    const parked = herd(amtrac(true), 26);
    const loaded = herd(loadedAmtrac(), 60);
    const armed = herd(gunAmtrac(true), 40);
    const gates = herd(tailgate(), 12);
    const treads = new Treads(stage, 2);
    await stage.breathe();
    const navy = new Flight(stage, corsair(), 6);
    const gun = new Props(stage, mountainGun(), 1);
    const tube = new Props(stage, gunTube(), 1);
    const rounds = new Props(stage, shellCase(), 14);
    const boxes = new Props(stage, crate(), 5);
    const papers = new Props(stage, letter(), 2);
    const pencils = new Props(stage, pencil(), 1);
    const litter = herd(stretcher(), 2);
    const wells = herd(footprint(), 240);
    const poles = herd(pipe(6), 2);
    const shortPole = herd(pipe(5.2, 0.03), 1);
    const stone = herd(reunionStone(), 1);
    await stage.breathe();
    const herds = [
      escorts,
      cargo,
      landers,
      lorries,
      tracked,
      parked,
      loaded,
      armed,
      gates,
      litter,
      wells,
      poles,
      shortPole,
      stone,
    ];
    wells.mesh.castShadow = false;

    const rifles = new Props(stage, garand(), 130);
    const arms = new Props(stage, arisaka(), 8);
    const stills = new Props(stage, speedGraphic(), 1);
    const films = new Props(stage, cineCamera(), 1);
    const lights = new Props(stage, lantern(), 3);
    const props = [
      rifles,
      arms,
      stills,
      films,
      lights,
      gun,
      tube,
      rounds,
      boxes,
      papers,
      pencils,
    ];
    const many = new Troupe(
      stage,
      soldierly({ ...MARINE, fine: 0.5 }),
      stage.mobile ? 70 : 110,
      { props: rifles }
    );
    await stage.breathe();
    const distant = new Troupe(
      stage,
      soldierly({ ...MARINE, fine: 0.25 }),
      stage.mobile ? 60 : 84
    );
    await stage.breathe();
    const close = new Troupe(
      stage,
      soldierly(stage.mobile ? { ...MARINE, fine: 0.6 } : MARINE),
      14,
      { props: rifles }
    );
    await stage.breathe();
    const press = new Troupe(
      stage,
      soldierly({
        ...MARINE,
        gear: undefined,
        web: undefined,
        cloth: 0x74765e,
        head: "m1",
        fine: 0.8,
      }),
      2
    );
    const crew = new Troupe(stage, soldierly(DEFENDER), 6, {
      props: arms,
      soot: 0.55,
    });
    await stage.breathe();
    const below = new Troupe(
      stage,
      soldierly({ ...DEFENDER, head: "cap", open: true, bareArms: true }),
      5,
      { props: arms, soot: 0.5 }
    );
    await stage.breathe();
    const suits = [
      { cloth: 0x2c3440, trouser: 0x2c3440, hair: 0xd8d6d0, skin: 0xb98f74 },
      { cloth: 0x3f4147, trouser: 0x34363b, hair: 0xb9b9b6, skin: 0xc09a78 },
      { cloth: 0xb9b3a2, trouser: 0x4a4d55, hair: 0x2a2320, skin: 0xb98c6c },
      { cloth: 0x6d2f2e, trouser: 0x2b2d33, hair: 0x1f1b1a, skin: 0xc39f80 },
    ].map(
      (look, i) =>
        new Troupe(
          stage,
          soldierly({
            ...look,
            shin: look.trouser,
            shoe: 0x1b1918,
            head: i === 0 ? "cap" : "bare",
            hat: 0x7a2024,
            stout: i < 2 ? 1.06 : 1,
            fine: 0.8,
          }),
          5,
          { soot: 0 }
        )
    );
    await stage.breathe();
    const cast = [many, distant, close, press, crew, below, ...suits];

    const den = lampMesh(
      stage,
      bore({
        long: 7.4,
        half: 2.15,
        high: 2.9,
        seed: 3,
        hex: 0x8a705a,
        ends: [true, false],
      })
    );
    const shaft = lampMesh(
      stage,
      bore({ long: 17, half: 0.82, high: 1.95, sway: 0.7, hex: 0x8d8170 })
    );
    root.add(den, shaft);
    const flags = {
      first: colours(stage, 1.37, 0.71),
      second: colours(stage, 2.44, 1.42),
    };
    const words = photoSign(stage, [plaque(false), plaque(true)]);
    root.add(...words);
    const super_ = dinahMight(env);
    const wheels = shipMesh(stage, landingGear(), 0);
    root.add(super_, wheels);
    const grass = herd(tussock(2), 2600);
    twoSided(grass.mesh);
    grass.mesh.castShadow = false;
    grass.begin();
    for (let i = 0; i < 3000; i++) {
      const u = STONE.u - 0.02 + (noise(i * 3.7) - 0.5) * 0.075;
      const d = STONE.d + (noise(i * 5.9) - 0.5) * 0.05;
      const near = Math.max(
        Math.abs(u - STONE.u - 0.003) / 0.0062,
        Math.abs(d - STONE.d - 0.0022) / 0.0056
      );
      if (near < 1) continue;
      const [x, y, z] = on(u, d, -0.00002);
      grass.put(x, y, z, i * 2.4, 0, 0, 0.2 + noise(i * 7.7) * 0.5);
    }
    grass.end();
    await stage.breathe();

    const w = (index: number): Window => [
      shots[index]!.at,
      shots[index + 1]?.at ?? END,
    ];
    const hulls = armada();

    const ship = (t: number) => {
      const u = FLAGSHIP.u - FLAGSHIP.speed * t;
      const [x, , z] = at(u, FLAGSHIP.d);
      return (ahead: number, right: number, y: number): Triple => {
        const [px, , pz] = at(u - ahead, FLAGSHIP.d - right);
        return [x + (px - x), y, z + (pz - z)];
      };
    };
    for (const [when, z, y, count] of SALVOS)
      for (let k = 0; k < count; k++) {
        const f = ship(when);
        const x = (k - (count - 1) / 2) * 0.0026;
        const muzzle = f(z * M + x, 0.0225, (y + 4.6) * M);
        const far = f(z * M + x, 1.0225, 0);
        const dx = far[0] - muzzle[0];
        const dz = far[2] - muzzle[2];
        const born = when + k * 0.03;
        const [from, to] = w(0);
        fx.add({
          kind: 2,
          birth: born,
          life: 0.42,
          x: muzzle[0] + dx * 0.008,
          y: muzzle[1] + 0.001,
          z: muzzle[2] + dz * 0.008,
          size: 0.0135,
          grow: 0.007,
          heat: 1,
          cool: 0.7,
          from,
          to,
        });
        for (let i = 0; i < 12; i++) {
          const u = i / 12;
          const v = 0.05 + 0.24 * u;
          const a = (noise(when * 31 + k * 7 + i) - 0.5) * 0.5;
          fx.add({
            kind: 0,
            birth: born + u * 0.03,
            life: 4.6 + noise(i * 3.1 + k) * 2.6,
            x: muzzle[0],
            y: muzzle[1],
            z: muzzle[2],
            vx: dx * v - dz * v * a,
            vz: dz * v + dx * v * a,
            vy: v * (0.17 + (noise(i * 9.1 + k) - 0.4) * 0.35),
            drag: 4.2,
            rise: 0.0016,
            size: 0.0022 + 0.003 * u,
            grow: 0.0125 + 0.008 * u,
            heat: 1,
            cool: 0.24 + 0.16 * (1 - u),
            tone: 0.4,
            alpha: 0.66,
            from,
            to,
          });
        }
      }

    const ashcloud = (
      when: number,
      [x, y, z]: Triple,
      s: number,
      window: Window,
      seed: number,
      heat = 0.7
    ) => {
      for (let i = 0; i < 13; i++) {
        const a = noise(seed + i * 3.1) * 6.28;
        const up = noise(seed + i * 5.7);
        const v = (0.012 + 0.026 * noise(seed + i * 7.9)) * Math.sqrt(s);
        fx.add({
          kind: 0,
          birth: when + 0.05 * noise(seed + i),
          life:
            (3 + 3 * noise(seed + i * 2.3)) * Math.sqrt(s) * (1.05 - 0.5 * up),
          x: x + Math.cos(a) * 0.003 * s,
          y: y + 0.002 * s,
          z: z + Math.sin(a) * 0.003 * s,
          vx: Math.cos(a) * v * (1.1 - up * 0.8),
          vz: Math.sin(a) * v * (1.1 - up * 0.8),
          vy: v * (0.4 + 1.9 * up),
          drag: 2.1,
          rise: 0.0012 * s,
          size: 0.0048 * s,
          grow: 0.017 * s * (0.6 + 0.7 * noise(seed + i * 9.7)),
          heat: i < 6 ? heat : 0,
          cool: 0.35,
          tone: 0.14 + 0.12 * noise(seed + i * 4.1),
          alpha: 0.66,
          from: window[0],
          to: window[1],
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = noise(seed + i * 4.3) * 6.28;
        const out = 0.0045 * noise(seed + i * 6.1) * s;
        fx.add({
          kind: 0,
          birth: when + 0.12 * noise(seed + i * 1.7),
          life: (5.6 + 1.6 * noise(seed + i * 8.3)) * Math.sqrt(s),
          x: x + Math.cos(a) * out,
          y: y + 0.0016 * s,
          z: z + Math.sin(a) * out,
          vx: Math.cos(a) * 0.005 * s,
          vz: Math.sin(a) * 0.005 * s,
          vy: 0.0035 * Math.sqrt(s) * noise(seed + i * 2.9),
          drag: 1.7,
          rise: 0.0004 * s,
          drift: 0.45,
          size: 0.0045 * s,
          grow: 0.0125 * s,
          heat: i < 2 ? heat : 0,
          cool: 0.3,
          tone: 0.13 + 0.1 * noise(seed + i * 3.7),
          alpha: 0.7,
          from: window[0],
          to: window[1],
        });
      }
    };
    const smoulder = (
      [x, y, z]: Triple,
      s: number,
      tone: number,
      window: Window,
      hot = 0
    ) => {
      for (let when = window[0] - 6; when < window[1]; when += 0.36) {
        const a = noise(when * 7.3 + x) * 6.28;
        const out = 0.005 * noise(when * 5.1 + z) * s;
        fx.add({
          kind: 0,
          birth: when,
          life: 5 + 2 * noise(when * 3.7),
          x: x + Math.cos(a) * out,
          y: y + 0.002 * s,
          z: z + Math.sin(a) * out,
          vy: 0.0045,
          drag: 0.35,
          rise: 0.0022,
          drift: 0.6,
          size: 0.0055 * s,
          grow: 0.02 * s,
          heat: hot,
          cool: 0.7,
          tone: tone * (0.75 + 0.5 * noise(when * 9.1)),
          alpha: 0.88,
          from: window[0],
          to: window[1],
        });
      }
    };
    for (let i = 0; i < 64; i++) {
      const when = FLEET - 5 + i * 0.44;
      const cone = i % 4 === 0;
      const u = cone ? -1.3 + noise(i * 3.3) * 0.36 : -0.8 + noise(i * 3.3) * 2;
      const d = cone
        ? -0.05 + noise(i * 5.1) * 0.26
        : -0.07 - noise(i * 5.1) * 0.36;
      const near = when > STRAFE - 1 && when < ASHORE;
      ashcloud(
        when,
        on(near ? Math.min(u, -0.12) - 0.1 : u, d),
        cone ? 1 : 1.5,
        [FLEET, ASH],
        i * 17.3
      );
    }
    for (const [u, d, s, tone] of [
      [0.35, -0.3, 1.5, 0.22],
      [-0.42, -0.26, 1.1, 0.3],
      [0.95, -0.5, 1.8, 0.2],
      [-0.86, -0.12, 0.8, 0.34],
    ] as const) {
      smoulder(on(u, d), s, tone, [FLEET, ASH]);
      fx.blaze(on(u, d), FLEET, ASH, s, {
        tone,
        lead: 34,
        every: 0.7,
        life: 34,
        flames: 0,
        rise: 0.62,
        spread: 0.012,
      });
    }

    const here = heading();
    const bullets = w(2);
    for (const [k, [lag, side]] of FLIGHT.entries())
      for (let i = 0; i < 22; i++) {
        const when = STRAFE + 0.15 + lag + i * 0.085;
        if (when > STRAFE + 1.3 + lag) continue;
        const p = fly(DIVE, when - lag, here);
        const from = at(0, side);
        const wing = i % 2 ? 0.0026 : -0.0026;
        const mx = p.x + from[0] + Math.cos(p.yaw) * wing;
        const mz = p.z + from[2] - Math.sin(p.yaw) * wing;
        const [u] = [
          p.x * 0.8526 - p.z * 0.5225 + 0.13 + noise(i * 3 + k) * 0.03,
        ];
        const goal = on(u, -0.024 - 0.014 * k - noise(i * 5 + k) * 0.01);
        fx.tracer(when, [mx, p.y, mz], goal, 0.62, bullets, {
          life: Math.hypot(goal[0] - mx, goal[2] - mz) / 0.62,
          size: 0.00009,
        });
        const land_ = when + Math.hypot(goal[0] - mx, goal[2] - mz) / 0.64;
        fx.add({
          kind: 0,
          birth: land_,
          life: 1.5,
          x: goal[0],
          y: goal[1],
          z: goal[2],
          vy: 0.007,
          drag: 2.2,
          size: 0.0007,
          grow: 0.0034,
          tone: 0.24,
          alpha: 0.75,
          from: bullets[0],
          to: bullets[1],
        });
      }

    const inside = w(3);
    for (let when = ABOARD - 0.5; when < ASHORE; when += 0.09) {
      const [x, y, z] = afloat(when).pos;
      const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(when * 1.9 + 0.6)) ** 2;
      for (const side of [-1, 1])
        fx.add({
          kind: 1,
          birth: when,
          life: 1.05,
          ...place(aboard([x, y, z], INLAND, 0, 0, [side * 1.2, 1.3, 3.7])),
          vx: Math.sin(INLAND) * 0.0035 + Math.cos(INLAND) * 0.0028 * side,
          vz: Math.cos(INLAND) * 0.0035 - Math.sin(INLAND) * 0.0028 * side,
          vy: 0.0028 + 0.0055 * pulse * noise(when * 13 + side),
          drag: 0.4,
          fall: 0.95,
          drift: 0.3,
          size: 0.00035,
          grow: 0.0019 * (0.4 + pulse),
          tone: 0.95,
          alpha: 0.75 * pulse,
          from: inside[0],
          to: inside[1],
        });
    }

    const beach = w(4);
    for (let when = ASHORE - 0.3; when < ASHORE + 2.4; when += 0.055) {
      const c = beaching(when);
      const wet = ramp(2.4, 1.2, when - ASHORE);
      for (const side of [-1, 1]) {
        const z = 3.4 - noise(when * 31 + side) * 6.6;
        fx.add({
          kind: 1,
          birth: when,
          life: 0.75,
          ...place(
            aboard(c.pos, INLAND, c.pitch, 0, [
              side * 1.62,
              0.6 + noise(when * 17 + side) * 0.9,
              z,
            ])
          ),
          vx: Math.cos(INLAND) * 0.0012 * side,
          vz: -Math.sin(INLAND) * 0.0012 * side,
          vy: 0.0006,
          drag: 0.3,
          fall: 1,
          drift: 0.2,
          size: 0.00007,
          grow: 0.00026,
          tone: 0.88,
          alpha: 0.5 * wet,
          from: beach[0],
          to: beach[1],
        });
      }
    }

    interface Runner {
      trail: Trail;
      start: number;
      speed: number;
      seed: number;
    }
    const squad: Runner[] = Array.from({ length: 12 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      const z0 = -3 + row * 0.62;
      const wide = 2.5 + 0.7 * noise(i * 3.7);
      const run = course([
        [side * 0.42, z0],
        [side * 0.4, -3.6],
        [side * 0.45, -5.6],
        [side * (1.5 + 0.3 * row * 0.3), -7 - 0.2 * row],
        [side * wide, -5.6],
        [side * (wide + 0.4), -1],
        [side * (wide + 1 + row * 0.5), 6],
        [side * (wide + 1.6 + row * 0.9), 26],
      ]);
      return {
        trail: {
          spot: (s) => {
            const [x, z] = run(s);
            return flat(at(BEACHED.u - x * M, BEACHED.d - z * M));
          },
          height: deck,
        },
        start: GATE + 0.75 + row * 0.36 + (i % 2) * 0.16,
        speed: 2.9 + 0.4 * noise(i * 5.1),
        seed: noise(i * 7.3),
      };
    });

    const climbers = Array.from({ length: 22 }, (_, i) => {
      const lead = i === 0;
      const file = i % 4;
      const u0 = lead
        ? -0.0005
        : -0.0022 - file * 0.0027 - noise(i * 3.1) * 0.001;
      const s0 = lead ? 5.6 : 14 - i * 1.05 + noise(i * 5.3) * 0.7;
      const drift = (noise(i * 9.1) - 0.5) * 0.1;
      const trail: Trail = {
        spot: (s) => flat(at(u0 + drift * s * M, -0.012 - s * M)),
        height: ground,
      };
      return {
        trail,
        s0,
        speed: 1.02 + noise(i * 7.9) * 0.16,
        seed: noise(i * 2.9),
      };
    });
    const slope = w(5);
    const prints: {
      at: number;
      x: number;
      y: number;
      z: number;
      yaw: number;
    }[] = [];
    for (const [i, man] of climbers.entries())
      for (const k of [0, 1])
        for (let n = -4; n < 24; n++) {
          const s = (n - k * 0.5 - man.seed + SLOG.duty / 2) * SLOG.stride;
          if (s < 0.4 || s > 19) continue;
          const when =
            ASH + (s - (SLOG.duty / 2) * SLOG.stride - man.s0) / man.speed;
          if (when > slope[1]) continue;
          const [x, z] = man.trail.spot(s);
          const wx = x + Math.cos(INLAND) * (k ? 0.1 : -0.1) * M;
          const wz = z - Math.sin(INLAND) * (k ? 0.1 : -0.1) * M;
          const y = ground(wx, wz);
          prints.push({ at: when, x: wx, y, z: wz, yaw: INLAND });
          if (i > 9 && i % 2) continue;
          if (when < slope[0] - 1.5) continue;
          for (let j = 0; j < (i ? 3 : 9); j++) {
            const a = noise(n * 13 + j * 3.7 + i) - 0.5;
            fx.add({
              kind: 3,
              birth: when + 0.12 + 0.3 * noise(j * 3.3 + n),
              life: 0.55,
              x: wx,
              y: y + 0.00003,
              z: wz,
              vx: Math.sin(SEAWARD + a * 2) * 0.0011,
              vz: Math.cos(SEAWARD + a * 2) * 0.0011,
              vy: 0.0008 + 0.001 * noise(j * 7 + n),
              drag: 0.4,
              fall: 0.8,
              drift: 0,
              size: 0.000008 + 0.000012 * noise(j * 5 + n),
              grow: 0,
              from: slope[0],
              to: slope[1],
            });
          }
          fx.add({
            kind: 0,
            birth: when + 0.05,
            life: 1.3,
            x: wx,
            y: y + 0.00006,
            z: wz,
            vx: Math.sin(SEAWARD) * 0.0007,
            vz: Math.cos(SEAWARD) * 0.0007,
            vy: 0.0002,
            drag: 1.4,
            size: 0.00012,
            grow: 0.0005,
            tone: 0.2,
            alpha: 0.32,
            from: slope[0],
            to: slope[1],
          });
        }

    const [nx, , nz] = at(NEST.u, NEST.d);
    const sill = ground(nx, nz) - 0.0001;
    const nest = (ahead: number, left: number, y: number): Triple => {
      const [x, , z] = at(NEST.u + ahead * M, NEST.d - left * M);
      return [x, sill + y * M, z];
    };
    den.position.set(...nest(-6.6, 0, 0));
    den.rotation.y = NORTHEAST;
    const lookout = w(6);
    {
      const [x, y, z] = nest(2.3, 1.02, 1.15);
      const f = at(1, 0);
      fx.flash(VOLLEY, [x, y, z], 0.22, 0.14);
      for (let i = 0; i < 26; i++) {
        const v = 0.006 + 0.03 * noise(i * 3.3);
        const a = noise(i * 5.1) - 0.5;
        fx.add({
          kind: 0,
          birth: VOLLEY + 0.02 * noise(i),
          life: 0.7 + 0.7 * noise(i * 2.2),
          x,
          y,
          z,
          vx: f[0] * v - f[2] * v * a * 0.7,
          vz: f[2] * v + f[0] * v * a * 0.7,
          vy: v * (noise(i * 7.1) - 0.35) * 0.4,
          drag: 4.5,
          rise: 0.0004,
          size: 0.0004,
          grow: 0.0024,
          heat: 0.9,
          cool: 0.12,
          tone: 0.5,
          alpha: 0.3,
          from: lookout[0],
          to: lookout[1],
        });
      }
    }
    for (const [when, u, d, s] of [
      [VOLLEY + 0.7, -0.66, -0.026, 1.7],
      [VOLLEY + 1.1, -0.48, -0.012, 1.8],
      [VOLLEY + 1.5, -0.72, 0.012, 1.3],
      [VOLLEY + 1.85, -0.56, -0.03, 1.8],
      [VOLLEY + 2.25, -0.4, -0.02, 2],
      [VOLLEY + 2.6, -0.63, -0.012, 1.7],
      [VOLLEY + 2.95, -0.5, 0.01, 1.6],
    ] as const) {
      if (d > 0) fx.splash(when, at(u, d), 0.8 * s, lookout, 0.75);
      else ashcloud(when, on(u, d), s, lookout, when * 7, 1);
      fx.flash(when, on(u, d, 0.003), 1.6, 0.2);
    }
    for (const [lag, u, d, s] of [
      [0.85, -0.775, -0.03, 0.42],
      [1.25, -0.715, -0.018, 0.5],
      [1.45, -0.79, -0.048, 0.4],
      [1.75, -0.685, -0.04, 0.6],
      [2.0, -0.755, -0.014, 0.4],
      [2.2, -0.64, -0.028, 0.6],
      [2.42, -0.79, -0.024, 0.44],
      [2.7, -0.7, -0.026, 0.55],
      [2.85, -0.745, -0.044, 0.45],
      [3.05, -0.6, -0.04, 0.7],
    ] as const) {
      ashcloud(VOLLEY + lag, on(u, d), s, lookout, lag * 31, 1);
      fx.flash(VOLLEY + lag, on(u, d, 0.0015), 0.6 * s, 0.12);
    }
    for (const [lag, u, d, along] of [
      [0.5, -0.8, -0.034, 0.05],
      [1.05, -0.75, -0.02, 0.055],
      [1.6, -0.79, -0.04, 0.06],
      [2.1, -0.72, -0.032, 0.05],
      [2.5, -0.785, -0.018, 0.055],
    ] as const)
      for (let i = 0; i < 13; i++) {
        const when = VOLLEY + lag + i * 0.075;
        const goal = on(
          u + (along * i) / 13,
          d + (noise(i * 3.7 + lag) - 0.5) * 0.004 + 0.0006 * i
        );
        if (i % 3 === 0)
          fx.tracer(
            when - 0.16,
            on(-0.865, -0.085 - 0.02 * noise(lag), 0.004),
            goal,
            0.62,
            lookout,
            { life: 0.16, size: 0.00012 }
          );
        fx.add({
          kind: 0,
          birth: when,
          life: 1.1,
          x: goal[0],
          y: goal[1] + 0.0002,
          z: goal[2],
          vy: 0.006,
          drag: 2.4,
          size: 0.0005,
          grow: 0.0026,
          tone: 0.2,
          alpha: 0.8,
          from: lookout[0],
          to: lookout[1],
        });
      }
    for (let k = 0; k < CRAWLERS.length; k++)
      for (let when = CAVE - 3; when < FIRE; when += 0.16) {
        const c = crawler(k, when);
        const [x, y, z] = on(
          c.u + (noise(when * 23 + k) - 0.5) * 0.003,
          c.d + 0.0042
        );
        if (c.d > -0.006) continue;
        fx.add({
          kind: 0,
          birth: when,
          life: 2.6,
          x,
          y: y + 0.0003,
          z,
          vy: 0.0012,
          drag: 1.2,
          rise: 0.0003,
          size: 0.0008,
          grow: 0.0052,
          tone: 0.26,
          alpha: 0.42,
          from: lookout[0],
          to: lookout[1],
        });
      }

    const storm = w(7);
    for (const [when, u, d, s] of HITS) {
      const p = d > 0 ? at(u, d, 0) : on(u, d);
      if (d > 0) fx.splash(when, p, 0.32 * s, storm, 0.75);
      else {
        shellburst(fx, when, p, s, storm, { snow: 0, soil: 0.1, linger: 0.8 });
        ashcloud(when, p, s * 0.42, storm, when * 11, 1);
      }
    }
    for (let i = 0; i < 12; i++)
      ashcloud(
        FIRE - 1.5 + i * 0.62,
        on(-0.2 - noise(i * 3.7) * 0.5, -0.02 - noise(i * 5.3) * 0.07),
        1.2,
        storm,
        i * 23.1,
        1
      );
    for (const [u, d, s, flames] of [
      [-0.0575, -0.0098, 0.13, 1],
      [-0.16, -0.004, 0.3, 0.6],
      [-0.33, -0.012, 0.5, 0.4],
    ] as const)
      fx.blaze(on(u, d, 0.0015), storm[0], storm[1], s, {
        tone: 0.05,
        lead: 16,
        every: 0.3,
        life: 15,
        flames,
        rise: 0.42,
        spread: 0.008,
      });

    const dim = w(8);
    for (const when of THUDS)
      for (let i = 0; i < 46; i++) {
        const z = 1.6 + noise(i * 3.1 + when) * 7;
        const x = (noise(i * 5.3 + when) - 0.5) * 1.1;
        const grain = i % 3 !== 0;
        fx.add({
          kind: grain ? 3 : 0,
          birth: when + 0.05 + noise(i * 7.7) * 0.7,
          life: grain ? 0.62 : 2.6,
          x: (x + sag(z)) * M,
          y: 1.86 * M,
          z: z * M,
          vy: grain ? 0 : -0.0004,
          drag: grain ? 0.1 : 0.4,
          fall: grain ? 1 : 0.02,
          drift: 0,
          size: grain ? 0.000009 : 0.00009,
          grow: grain ? 0 : 0.0005,
          tone: 0.3,
          alpha: grain ? 1 : 0.14,
          from: dim[0],
          to: dim[1],
        });
      }

    const strip = w(11);
    for (const [when, u, d, s] of MORTARS) {
      ashcloud(when, on(u, d), s, strip, when * 13, 1);
      fx.debris(when, on(u, d), s * 0.5, 10, strip);
    }
    for (let i = 0; i < 26; i++) {
      const when = TOUCHDOWN + (i < 14 ? 0.02 * i : 0.3 + (i - 14) * 0.16);
      const p = plane(when);
      for (const side of [-4.35, 4.35]) {
        const [x, y, z] = aboard(p.pos, p.yaw, 0, 0, [side, -2.9, 0]);
        fx.add({
          kind: 0,
          birth: when,
          life: 2.6,
          x,
          y: y + 0.0004,
          z,
          vx: (noise(i * 3 + side) - 0.5) * 0.004,
          vz: (noise(i * 5 + side) - 0.5) * 0.004,
          vy: 0.0012,
          drag: 1.6,
          rise: 0.0006,
          size: 0.0009,
          grow: 0.0042,
          tone: 0.5,
          alpha: 0.5 * (i < 14 ? 1 : 0.6),
          from: strip[0],
          to: strip[1],
        });
      }
    }

    function plane(t: number) {
      const p = fly(GLIDE, t, heading());
      const down = ramp(TOUCHDOWN - 0.7, TOUCHDOWN + 0.25, t);
      const left = Math.max(TOUCHDOWN - t, 0);
      const base = ground(p.x, p.z) + 0.00305;
      return {
        pos: [p.x, base + (1.2 * left + 3.2 * left * left) * M, p.z] as Triple,
        yaw: NORTHEAST + 0.02 * Math.sin(t * 1.1) * (1 - down),
        pitch:
          0.055 * (1 - ramp(TOUCHDOWN, TOUCHDOWN + 1.2, t)) - 0.02 * (1 - down),
        roll: 0.05 * Math.sin(t * 1.3 + 0.4) * (1 - down),
      };
    }

    function afloat(t: number, u = 0, lead = 0, seed = 0) {
      const d = 0.132 - 0.0042 * (t - ABOARD) + lead;
      const pos = at(u, d);
      const sway = seed * 1.7;
      pos[1] =
        -0.00062 +
        (Math.sin(t * 1.5 + sway) * 0.13 +
          Math.sin(t * 2.6 + sway * 2) * 0.06) *
          M;
      return {
        pos,
        pitch: 0.045 * Math.sin(t * 1.5 + sway + 1.1) + 0.02,
        roll: 0.035 * Math.sin(t * 1.12 + sway * 1.4),
      };
    }

    function beaching(t: number, u = BEACHED.u, shift = 0) {
      const d = nearing(t) - shift;
      const swim = -0.00092 + 0.00008 * Math.sin(t * 1.7 + u * 90);
      let sum = 0;
      let lean = 0;
      let square = 0;
      const beds: [k: number, y: number][] = [];
      for (let i = 0; i <= 8; i++) {
        const k = -2.8 + i * 0.7;
        const [x, , z] = at(u, d - k * M);
        const y = Math.max(isle.rough(x, z), swim);
        beds.push([k, y]);
        sum += y / 9;
        lean += k * y;
        square += k * k;
      }
      const tilt = lean / square;
      let gap = 0;
      for (const [k, y] of beds)
        if (y > swim) gap = Math.max(gap, sum + k * tilt - y);
      const pos = at(u, d, sum - Math.max(gap, 0.00004) - 0.00009);
      return { pos, d, pitch: Math.atan(tilt / M) };
    }

    function deck(x: number, z: number) {
      const c = beaching(GATE + 9);
      const dx = (x - c.pos[0]) / M;
      const dz = (z - c.pos[2]) / M;
      const s = Math.sin(INLAND);
      const k = Math.cos(INLAND);
      const ahead = dx * s + dz * k;
      const side = dx * k - dz * s;
      const base = ground(x, z);
      if (Math.abs(side) > 1.02 || ahead > 2.4 || ahead < -5.45) return base;
      const tilt = Math.tan(c.pitch);
      const floor = c.pos[1] + (0.76 + ahead * tilt) * M;
      if (ahead > -3.9) return floor;
      const edge = c.pos[1] + (0.76 - 3.9 * tilt) * M;
      const v = (-3.9 - ahead) / 1.55;
      return edge + (base - edge) * Math.min(1, v);
    }

    function sag(z: number) {
      return 0.7 * Math.sin((z / 17) * Math.PI * 1.4);
    }

    let look = -1;
    const lamps = LAMPS.uLamps.value;
    const lamp = (i: number, [x, y, z]: Triple, power: number) =>
      lamps[i]!.set(x, y, z, power);

    return (t) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      env.uTime.value = t;
      if (look !== index) {
        look = index;
        stage.mood(MOODS[index]!, 1);
        env.uCover.value = COVER[index]!;
        env.uSlab.value.set(1.8, 2.7);
        env.uGap.value = env.uHole.value = env.uShock.value = 0;
        env.uBurstLight.value.setRGB(0, 0, 0);
        fx.wind[0] = index === 8 ? 0 : 0.0016;
        fx.wind[1] = index === 8 ? 0 : 0.0044;
        const deep = index === 8;
        for (const mesh of land) mesh.visible = !deep;
        ocean.mesh.visible = !deep;
        shaft.visible = deep;
        den.visible = index === 6;
        for (const mesh of flagship) mesh.visible = index === 0;
        flags.first.mesh.visible = index === 9;
        flags.second.mesh.visible = index === 10;
        for (const mesh of words) mesh.visible = index === 12;
        super_.visible = wheels.visible = index === 11;
        grass.mesh.visible = index === 12;
        earth.uniforms.uGreen.value = index === 12 ? 1 : 0;
        earth.uniforms.uTrod.value = index === 12 ? 0.2 : 1;
        earth.uniforms.uWorn.value = index === 6 ? 1 : 0;
        for (const rut of earth.uniforms.uRuts.value) rut.set(0, 0, 0, 0);
        for (const v of lamps) v.set(0, -9, 0, 0);
      }

      ocean.update(t);
      wash.begin();
      for (const item of [...herds, ...props, ...cast, navy, treads])
        item.begin();
      let shake = 0;
      let glow = 0;

      if (index !== 8 && index !== 12) fleet(t, index >= 9);

      if (index === 0) {
        let kick = 0;
        for (const [when] of SALVOS)
          if (t > when) {
            kick += Math.exp(-(t - when) * 1.5) * Math.sin((t - when) * 3.4);
            shake += 0.0016 * Math.exp(-Math.max(0, t - when - 0.3) * 5);
          }
        const f = ship(t);
        const [x, , z] = f(0, 0, 0);
        const r = ocean.ride(x, z, SOUTHWEST, 0.18, 0.03);
        for (const mesh of flagship) {
          mesh.position.set(x, r.y * 0.4, z);
          mesh.rotation.set(
            -r.pitch * 0.5,
            SOUTHWEST,
            r.roll * 0.4 + kick * 0.006,
            "YXZ"
          );
        }
        wash.wake(x, z, SOUTHWEST, 0.185, 0.032, 0.75, 0.4);
        for (const [when, zz, y] of SALVOS)
          if (t > when) {
            wash.spot(
              ...flat(f(zz * M, 0.043, 0)),
              0.012 + 0.012 * ramp(0, 1.2, t - when),
              0.62 * (1 - ramp(0.2, 2.4, t - when))
            );
            const flash = 0.017 * Math.exp(-(t - when) / 0.12);
            if (flash > glow) {
              glow = flash;
              env.uBurstPos.value.set(...f(zz * M, 0.034, (y + 7) * M));
            }
          }
        stage.shadow(x, z, 0.12);
        center(shot, x, 0.02, z);
        upright(shot, f(0.012, 0, 0.024));
      } else if (index === 1) {
        convoy(t, 0);
        stage.shadow(...flat(at(0.03, 0.56)), 0.09);
        center(shot, ...at(0.06, 0.58 - 0.0045 * (t - WAVE), 0.002));
      } else if (index === 2) {
        convoy(t, -0.335);
        for (const [lag, side, high] of FLIGHT) {
          const p = fly(DIVE, t - lag, here);
          const shift = at(0, side);
          navy.put(
            p.x + shift[0],
            p.y + high,
            p.z + shift[2],
            p.yaw,
            p.pitch + 0.02,
            p.roll * 0.6 + 0.07 * Math.sin(t * 1.7 + lag * 5)
          );
        }
        stage.shadow(...flat(at(0.02, 0.05)), 0.16);
        center(shot, ...at(-0.05, 0, 0.012));
      } else if (index === 3) inHull(t, shot);
      else if (index === 4) landing(t, shot);
      else if (index === 5) climb(t, shot);
      else if (index === 6) {
        ambush(t, shot);
        const since = t - VOLLEY;
        if (since > 0) shake = 0.006 * Math.exp(-since * 5);
      } else if (index === 7) {
        underFire(t, shot);
        for (const [when, u, , s] of HITS)
          if (t > when + 0.05)
            shake +=
              0.0055 *
              s *
              ramp(-0.14, -0.02, u) *
              Math.exp(-(t - when - 0.05) * 4.5);
      } else if (index === 8) {
        tunnel(t);
        for (const when of THUDS)
          if (t > when) shake += 0.005 * Math.exp(-(t - when) * 4);
      } else if (index === 9) firstFlag(t, shot);
      else if (index === 10) secondFlag(t, shot);
      else if (index === 11) crippled(t, shot);
      else reunion(t, shot);

      for (const item of [...herds, ...props, ...cast, navy, treads])
        item.end();
      env.uBurstLight.value.setRGB(glow, glow * 0.62, glow * 0.28);
      if (index === 3) shake = 0.0008;
      frameShot(stage.camera, shot, t, shake);
      ocean.update(t);
      fx.update(t);

      mirror.on = index === 0;
      stage.exposure = [
        1.15, 1.15, 1.15, 1.2, 1.2, 1.35, 1.3, 1.3, 2.1, 1.08, 1.08, 1.12, 1.1,
      ][index]!;
      const still =
        index === 10
          ? ramp(SHUTTER, SHUTTER + 0.06, t) *
            ramp(SHUTTER + 1.25, SHUTTER + 0.85, t)
          : 0;
      stage.saturation =
        (index === 7 ? 0.98 : index === 8 ? 1.05 : 1.16) * (1 - still);
      stage.contrast = 1.32 + 0.12 * still;
      stage.vignette = index === 8 || index === 6 ? 0.34 : 0.2 + 0.12 * still;
      stage.bloom = index === 8 ? 0.06 : 0.03;
      stage.flash =
        index === 10 && t >= SHUTTER
          ? 0.5 * Math.exp(-(t - SHUTTER) / 0.05)
          : 0;
    };

    function fleet(t: number, late: boolean) {
      if (late) {
        for (let i = 0; i < 11; i++) {
          const [x, , z] = at(
            -0.66 + i * 0.13 + noise(i * 3.1) * 0.09,
            0.044 + noise(i * 7.3) * 0.05
          );
          landers.put(
            x,
            0.0002,
            z,
            INLAND + (noise(i * 5.3) - 0.5) * 0.5,
            0.012
          );
        }
        for (let i = 0; i < 9; i++) {
          const [x, , z] = at(-0.7 + i * 0.21, 0.35 + noise(i * 4.7) * 0.5);
          (i % 3 ? landers : escorts).put(
            x,
            0,
            z,
            NORTHEAST + (i % 2 ? 0.3 : Math.PI)
          );
        }
      }
      for (const [i, hull] of hulls.entries()) {
        const s = hull.speed * t;
        const [x, , z] = at(hull.u + (hull.yaw < 1 ? s : -s), hull.d);
        const yaw = NORTHEAST + hull.yaw;
        const drop = -(x * x + z * z) / 12742;
        const to =
          hull.kind === "escort"
            ? escorts
            : hull.kind === "lst"
              ? landers
              : cargo;
        to.put(x, drop, z, yaw, 0, 0.012 * Math.sin(t * 0.7 + i));
        if (t < WAVE && hull.kind === "escort" && i < 6)
          wash.wake(x, z, yaw, 0.114, 0.0105, 0.8, 0.6);
      }
    }

    function convoy(t: number, shift: number) {
      const front = shift === 0;
      const go = 0.0046 * (t - WAVE);
      const float = (
        u: number,
        d: number,
        seed: number,
        kind: Herd,
        wake: boolean
      ) => {
        const [x, , z] = at(u, d);
        const yaw = INLAND + (noise(seed * 3.3) - 0.5) * 0.07;
        const r = ocean.ride(x, z, yaw, 0.008, 0.0032);
        const y = r.y * 0.8 - 0.00094 + 0.00006 * Math.sin(t * 1.8 + seed * 3);
        kind.put(x, y, z, yaw, r.pitch * 0.7 + 0.03, r.roll * 0.8);
        if (wake) churn(x, z, yaw, 1, 0.09);
      };
      const near: [number, number][] = [
        [0.082, 0.606],
        [0.052, 0.588],
        [0.026, 0.594],
        [-0.004, 0.582],
        [-0.036, 0.59],
        [-0.07, 0.584],
        [-0.108, 0.592],
        [0.066, 0.53],
        [0.02, 0.52],
        [-0.03, 0.527],
        [-0.08, 0.522],
      ];
      for (const [i, [u, d]] of near.entries())
        float(u, d - go + shift, i, loaded, front);
      for (let i = 0; i < 26; i++)
        float(
          0.14 - i * 0.041,
          0.455 - go + shift + noise(i * 3.7) * 0.012,
          i + 20,
          loaded,
          !front && i < 12
        );
      for (let i = 0; i < 38; i++)
        float(
          0.24 - i * 0.036,
          0.395 - go + shift + noise(i * 5.1) * 0.01,
          i + 60,
          armed,
          front && i === 7
        );
    }

    function inHull(t: number, shot: Shot) {
      const c = afloat(t);
      const { pos, pitch, roll } = c;
      parked.put(...pos, INLAND, pitch, roll);
      gates.put(
        ...aboard(pos, INLAND, pitch, roll, [0, TAILGATE.y, TAILGATE.z]),
        INLAND,
        pitch,
        roll
      );
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1;
        const row = Math.floor(i / 2);
        const local: Triple = [
          side * (0.46 + 0.12 * noise(i * 3.3)),
          0.76,
          0.75 - row * 0.72 + (noise(i * 5.7) - 0.5) * 0.2,
        ];
        if (row === 5 && side < 0) continue;
        const [x, y, z] = aboard(pos, INLAND, pitch, roll, local);
        const pose = standing(t, i * 1.3, 0.15);
        const dip = 0.05 + 0.05 * noise(i * 7.1);
        pose.root[1] -= dip + 0.012 * Math.sin(t * 3 + i);
        pose.turn[0] = 0.06 - pitch * 0.7;
        pose.turn[2] = -roll * 0.8;
        pose.bend[0] = 0.12 + 0.05 * Math.sin(t * 1.5 + i);
        pose.head = [
          -0.05 + 0.08 * Math.sin(t * 0.9 + i * 2),
          (i % 3 === 0 ? 0.75 : 0.2) * Math.sin(t * 0.6 + i * 1.7) + 0.2,
          0,
        ];
        if (i % 3 !== 1)
          pose.held = {
            at: [-0.12, 1.12, 0.21],
            ahead: [0.22, 0.95, 0.12],
            up: [-0.3, 0.1, 0.9],
            chest: true,
          };
        else
          pose.hands = [
            { at: [-0.13, 1.16, 0.26], elbow: [-0.6, -0.6, 0] },
            { at: [0.1, 1.12, 0.28], elbow: [0.6, -0.6, 0] },
          ];
        const body = row > 1 ? close : many;
        body.put(
          x,
          y,
          z,
          INLAND + (noise(i * 9.1) - 0.5) * 0.3,
          pose,
          0.97 + 0.05 * noise(i),
          0.94 + 0.1 * noise(i * 2)
        );
      }
      for (const [k, [u, lead]] of [
        [-0.026, 0.002],
        [-0.058, -0.004],
        [-0.092, 0.003],
        [-0.13, -0.001],
        [-0.175, 0.002],
        [-0.23, 0],
        [-0.29, 0.003],
        [0.03, 0.001],
      ].entries()) {
        const o = afloat(t, u!, lead!, k + 1);
        o.pos[1] -= 0.0005;
        loaded.put(...o.pos, INLAND, o.pitch, o.roll);
        churn(o.pos[0], o.pos[2], INLAND, 1, 0.08);
      }
      churn(pos[0], pos[2], INLAND, 1, 0.08);
      for (let i = 0; i < 18; i++)
        armed.put(
          ...at(
            -0.03 - i * 0.045,
            0.045 + noise(i * 3.9) * 0.012 - 0.003 * (t - ABOARD),
            -0.0011
          ),
          INLAND,
          0.03
        );
      for (const k of [0, 1]) {
        const s = t - ABOARD;
        navy.put(
          ...at(
            -0.62 + 0.11 * s - k * 0.05,
            0.2 + k * 0.03,
            0.11 + 0.012 * s + k * 0.006
          ),
          NORTHEAST,
          0.12,
          -0.35
        );
      }
      const eye = aboard(
        pos,
        INLAND,
        pitch * 0.55,
        roll * 0.5,
        [-0.78, 2.66, -3.3]
      );
      const goal = aboard(
        pos,
        INLAND,
        pitch * 0.2,
        roll * 0.3,
        [5.6, 2.36, 1.1]
      );
      hold(shot, t, eye, goal);
      center(shot, ...aboard(pos, INLAND, 0, 0, [0, 2, -1]));
      stage.shadow(pos[0], pos[2], 0.011, 0.001);
    }

    function landing(t: number, shot: Shot) {
      const c = beaching(t);
      const travel = (0.05 - c.d) / M;
      tracked.put(...c.pos, INLAND, c.pitch);
      treads.run(...c.pos, INLAND, c.pitch, 0, travel);
      const open = 1.95 * ramp(GATE, GATE + 0.55, t) ** 1.7;
      const bounce =
        0.05 *
        Math.exp(-Math.max(0, t - GATE - 0.55) * 6) *
        Math.sin((t - GATE) * 22) *
        ramp(GATE + 0.5, GATE + 0.56, t);
      gates.put(
        ...aboard(c.pos, INLAND, c.pitch, 0, [0, TAILGATE.y, TAILGATE.z]),
        INLAND,
        c.pitch - open - bounce
      );
      const ruts = earth.uniforms.uRuts.value;
      ruts[0]!.set(BEACHED.u, c.d, ramp(0.004, -0.001, c.d), 0);
      const afloatNow = ramp(0.006, 0.014, c.d);
      if (afloatNow > 0) churn(c.pos[0], c.pos[2], INLAND, afloatNow, 0.06);
      const stopped = beaching(GATE + 9);
      for (const [i, man] of squad.entries()) {
        const s = Math.max(0, (t - man.start) * man.speed);
        const step = portArms(pace(DASH, man.trail, s, man.seed), t, i);
        const x = step.x - stopped.pos[0] + c.pos[0];
        const z = step.z - stopped.pos[2] + c.pos[2];
        const off = c.pos[1] - stopped.pos[1];
        const moving = t > man.start;
        const pose = moving ? step.pose : standing(t, i, 0.15);
        if (!moving) {
          pose.held = step.pose.held;
          pose.root[1] -= 0.06;
        }
        (i < 7 ? close : many).put(
          x,
          step.y + off,
          z,
          moving
            ? step.yaw
            : INLAND + Math.PI * ramp(GATE - 0.2, GATE + 0.6, t),
          pose,
          0.98 + 0.05 * noise(i * 3),
          0.92 + 0.12 * noise(i * 5)
        );
      }
      for (const [k, [u, shift]] of [
        [-0.032, 0.001],
        [-0.067, -0.003],
        [-0.108, 0.002],
        [-0.15, 0],
        [-0.2, 0.002],
      ].entries()) {
        const o = beaching(t - 0.5 - k * 0.25, u!, shift!);
        parked.put(...o.pos, INLAND + 0.04 * (k - 2), o.pitch);
        ruts[k + 1]!.set(u!, o.d, ramp(0.004, -0.001, o.d), 0);
        gates.put(
          ...aboard(o.pos, INLAND, o.pitch, 0, [0, TAILGATE.y, TAILGATE.z]),
          INLAND,
          o.pitch - 1.9 * ramp(GATE + 0.6 + k * 0.3, GATE + 1.2 + k * 0.3, t)
        );
        if (o.d > 0.004) churn(o.pos[0], o.pos[2], INLAND, 1, 0.06);
        for (let j = 0; j < 5; j++) {
          const s = 3 + j * 2.6 + Math.max(0, t - ASHORE - 1.4) * 2.6;
          if (t < ASHORE + 1.4 + j * 0.1) continue;
          const trail: Trail = {
            spot: (v) => flat(at(u! + 0.006 + (j % 2) * 0.004, 0.001 - v * M)),
            height: ground,
          };
          const step = portArms(
            pace(DASH, trail, Math.min(s, 40), j * 0.37 + k),
            t,
            j
          );
          (k ? distant : many).put(
            step.x,
            step.y,
            step.z,
            step.yaw,
            step.pose,
            1,
            0.95
          );
        }
      }
      for (const [k, u] of [-0.017, -0.05, -0.088, -0.128, -0.175].entries()) {
        const d = -0.0125 - 0.0006 * (t - ASHORE) - (k % 2) * 0.004;
        const [x, , z] = at(u, d);
        const slope_ =
          (isle.rough(...flat(at(u, d - 0.0025))) -
            isle.rough(...flat(at(u, d + 0.0025)))) /
          0.005;
        armed.put(
          x,
          isle.rough(x, z),
          z,
          INLAND + 0.1 * (k - 2),
          Math.atan(slope_),
          0
        );
      }
      const k = ramp(ASHORE, ASH, t);
      hold(
        shot,
        t,
        mix(at(0.0185, 0.0062, 0.0021), at(0.0142, -0.0002, 0.0026), k),
        mix(
          at(-0.001, 0.0035, 0.0014),
          at(-0.001, -0.0075, 0.0031),
          ramp(ASHORE + 0.4, ASHORE + 3.6, t)
        )
      );
      center(shot, c.pos[0], c.pos[1] + 0.0012, c.pos[2]);
      upright(
        shot,
        at(BEACHED.u - 0.0005, c.d + 0.0022 * k, c.pos[1] + 0.0013)
      );
      stage.shadow(...flat(at(0.001, -0.004)), 0.021, 0.001);
    }

    function climb(t: number, shot: Shot) {
      for (const [i, man] of climbers.entries()) {
        const s = man.s0 + (t - ASH) * man.speed;
        const step = portArms(pace(SLOG, man.trail, s, man.seed), t, i);
        (i < 7 ? close : many).put(
          step.x,
          step.y,
          step.z,
          step.yaw,
          step.pose,
          0.98 + 0.05 * noise(i * 3),
          0.92 + 0.12 * noise(i * 5)
        );
      }
      for (const p of prints)
        if (t > p.at + 0.25)
          wells.put(p.x, p.y - 0.000012, p.z, p.yaw, slopeAt(p.x, p.z));
      const k = ramp(ASH + 1.3, CAVE - 0.6, t);
      const go = 0.0008 * (t - ASH);
      hold(
        shot,
        t,
        mix(
          on(0.0031, -0.0181 - go * 0.9, 0.00046),
          on(0.0052, -0.0172, 0.0016),
          k
        ),
        mix(
          on(-0.0016, -0.0187 - go * 1.15, 0.0003),
          at(-0.0085, -0.0245, g(-0.006, -0.0245) + 0.0012),
          k
        )
      );
      center(shot, ...on(-0.003, -0.021, 0.0008));
      const lead = climbers[0]!;
      upright(
        shot,
        mix(
          on(-0.0009, -0.0122 - (lead.s0 + (t - ASH) * lead.speed) * M, 0.0009),
          on(-0.003, -0.0215, 0.0013),
          k
        )
      );
      stage.shadow(...flat(at(-0.002, -0.021)), 0.014, 0.0045);
    }

    function slopeAt(x: number, z: number) {
      const a = isle.rough(
        x + Math.sin(INLAND) * 0.0006,
        z + Math.cos(INLAND) * 0.0006
      );
      const b = isle.rough(
        x - Math.sin(INLAND) * 0.0006,
        z - Math.cos(INLAND) * 0.0006
      );
      return Math.atan2(a - b, 0.0012);
    }

    function crawler(k: number, t: number) {
      const [u, d, speed] = CRAWLERS[k]!;
      return { u, d: d - speed * (t - CAVE) };
    }

    function ambush(t: number, shot: Shot) {
      const since = t - VOLLEY;
      const back =
        since > 0
          ? 0.62 * ramp(0, 0.05, since) * (1 - ramp(0.12, 0.9, since))
          : 0;
      gun.set(...nest(0.2, 1.02, 0), NORTHEAST, 0, 0);
      tube.set(...nest(0.4 - back, 1.02, 1.08), NORTHEAST, -0.012);
      lamp(0, nest(0.9, -0.6, 2.2), 0.5e-6);
      lamp(1, nest(-3.6, 1.6, 2.4), 0.16e-6);
      for (let i = 0; i < 9; i++)
        rounds.set(
          ...nest(-2.4 - (i % 3) * 0.13, 1.7 - Math.floor(i / 3) * 0.13, 0.04),
          NORTHEAST,
          Math.PI / 2
        );
      const tone = 0.42;
      const drop = ramp(VOLLEY - 0.32, VOLLEY - 0.06, t);
      const chief = standing(t, 2.2, 0.16);
      chief.turn = [0.02, 0, 0];
      chief.bend = [0.06, 0.1, 0];
      chief.head = [0.03, 0.04 * Math.sin(t * 0.8), 0];
      chief.hands = [
        {
          at: [
            -0.3 - 0.08 * drop,
            1.86 - 1.02 * drop,
            0.16 + 0.3 * Math.sin(drop * Math.PI),
          ],
          elbow: [-0.8, -0.2, 0.2],
          loose: true,
        },
        { at: [0.24, 0.9, 0.12], elbow: [0.6, 0, -0.8] },
      ];
      crew.put(...nest(-0.15, -1.42, 0), NORTHEAST + 0.12, chief, 1, tone);
      const layer = crouched(t, 3);
      layer.held = undefined;
      layer.root = [0, 0.56, -0.05];
      layer.head = [-0.35, -0.15, 0];
      layer.hands = [
        { at: [-0.34, 0.98, 0.42], loose: true, elbow: [-0.5, -0.8, 0] },
        { at: [-0.04, 0.9, 0.46], loose: true, elbow: [0.6, -0.7, 0] },
      ];
      crew.put(...nest(-0.62, 1.62, 0), NORTHEAST - 0.2, layer, 1, tone);
      const flinch =
        since > 0 ? Math.exp(-since * 3) * ramp(0, 0.05, since) : 0;
      const loader = crouched(t, 5);
      loader.held = undefined;
      loader.root = [0, 0.54, -0.1];
      loader.bend = [0.3 + 0.25 * flinch, -0.2, 0];
      loader.head = [-0.3 + 0.5 * flinch, 0.2, 0];
      loader.hands = [
        { at: [-0.12, 0.86, 0.36], loose: true, elbow: [-0.7, -0.6, 0] },
        { at: [0.14, 0.86, 0.36], loose: true, elbow: [0.7, -0.6, 0] },
      ];
      crew.put(...nest(-1.75, 0.95, 0), NORTHEAST + 0.1, loader, 1, tone);
      rounds.set(...nest(-1.38, 0.92, 0.88), NORTHEAST + 0.1, 0.05);
      const guard = crouched(t, 8);
      guard.head = [-0.3, 0.15, 0];
      crew.put(...nest(-1.3, -1.6, 0), NORTHEAST + 0.05, guard, 1, tone);

      for (let k = 0; k < CRAWLERS.length; k++) {
        const c = crawler(k, t);
        const [x, , z] = at(c.u, c.d);
        const wet = isle.rough(x, z) < -0.0009;
        armed.put(
          x,
          wet ? -0.0009 : isle.rough(x, z),
          z,
          INLAND + 0.12 * Math.sin(t * 0.5 + k * 2),
          wet ? 0.03 : slopeAt(x, z)
        );
        if (c.d > 0.004) churn(x, z, INLAND, 1, 0.06);
      }
      for (let i = 0; i < 20; i++) {
        const u = -0.8 + i * 0.036 + noise(i * 3.7) * 0.02;
        const d = -0.004 - noise(i * 5.3) * 0.026;
        const [x, , z] = at(u, d);
        parked.put(
          x,
          isle.rough(x, z),
          z,
          INLAND + (noise(i * 7) - 0.5) * 0.9,
          slopeAt(x, z)
        );
      }
      for (let i = 0; i < 16; i++) {
        const u = -0.76 + i * 0.045 + noise(i * 4.1) * 0.02;
        const [x, , z] = at(
          u,
          0.05 + noise(i * 2.7) * 0.11 - 0.0044 * (t - CAVE)
        );
        loaded.put(x, -0.0011, z, INLAND, 0.03);
        if (i < 9) churn(x, z, INLAND, 1, 0.11);
      }
      for (let i = 0; i < 26; i++) {
        const u = -0.815 + noise(i * 2.7) * 0.2;
        const from = -0.004 - noise(i * 4.3) * 0.022;
        const start = CAVE - 2 + noise(i * 6.7) * 4.5;
        const drop = VOLLEY + 0.7 + noise(i * 8.9) * 1.8;
        const run = Math.max(0, Math.min(t, drop) - start) * 3.3;
        if (t > drop && i % 3) {
          const [x, , z] = at(u, from - run * M);
          distant.put(
            x,
            ground(x, z),
            z,
            INLAND,
            lying(slopeAt(x, z), t, i),
            1.05,
            0.9
          );
          continue;
        }
        const trail: Trail = {
          spot: (v) =>
            flat(at(u + 0.001 * Math.sin(v * 0.3 + i), from - v * M)),
          height: ground,
        };
        const step = pace(
          DASH,
          trail,
          Math.max(0, t - start) * 3.3,
          noise(i * 2.3)
        );
        distant.put(step.x, step.y, step.z, step.yaw, step.pose, 1.05, 0.9);
      }
      for (let i = 0; i < 56; i++) {
        const u = -0.83 + noise(i * 3.1) ** 1.5 * 0.4;
        const trail: Trail = {
          spot: (v) => flat(at(u, -0.006 - noise(i * 4.9) * 0.034 - v * M)),
          height: ground,
        };
        const step = pace(
          SLOG,
          trail,
          2 + (t - CAVE) * 0.9 + noise(i) * 3,
          noise(i * 7.7)
        );
        distant.put(step.x, step.y, step.z, step.yaw, step.pose, 1.05, 0.9);
      }
      const k =
        0.16 * ramp(CAVE, VOLLEY, t) + 0.84 * ramp(VOLLEY + 0.1, FIRE - 0.7, t);
      hold(
        shot,
        t,
        mix(nest(-4.7, 0.1, 2.02), nest(-1.5, -0.42, 2.0), k),
        mix(nest(6, -0.35, 1.5), nest(6, -0.75, 1.36), k)
      );
      center(shot, ...nest(0.2, 0, 1.1));
      stage.shadow(...flat(nest(-1, 0, 0)), 0.012, sill);
    }

    function lying(slope: number, t: number, seed: number) {
      const pose = prone(t, seed, 1);
      const fall = (z: number, y: number) => y + Math.tan(slope) * z;
      pose.turn[0] -= slope;
      pose.root[1] = fall(pose.root[2], pose.root[1]);
      for (const foot of pose.feet) foot.at[1] = fall(foot.at[2], foot.at[1]);
      for (const hand of pose.hands) hand.at[1] = fall(hand.at[2], hand.at[1]);
      if (pose.held) {
        pose.held.at[1] = fall(pose.held.at[2], pose.held.at[1]) + 0.02;
        pose.held.ahead[1] = Math.tan(slope) + 0.04;
      }
      return pose;
    }

    function underFire(t: number, shot: Shot) {
      for (let i = 0; i < 30; i++) {
        const u = 0.0005 - i * 0.0034 - noise(i * 3.3) * 0.0022;
        const d = -0.0186 - noise(i * 5.9) * 0.0042;
        const [x, , z] = at(u, d);
        const yaw = INLAND + (noise(i * 7.7) - 0.5) * 0.5;
        const lean = slopeAt(x, z);
        (i < 7 ? close : many).put(
          x,
          ground(x, z),
          z,
          yaw,
          lying(lean, t, i),
          0.98 + 0.05 * noise(i),
          0.9 + 0.12 * noise(i * 3)
        );
      }
      for (let i = 0; i < 12; i++) {
        const u = -0.006 - i * 0.0052;
        const start = FIRE - 1 + noise(i * 3.9) * 4.6;
        const run = Math.max(0, t - start) * 3.4;
        const from = 0.0005 - noise(i * 6.1) * 0.005;
        const span = 14.5 + noise(i * 8.3) * 2;
        if (run > span) {
          const [x, , z] = at(u, from - span * M);
          many.put(
            x,
            ground(x, z),
            z,
            INLAND,
            lying(slopeAt(x, z), t, i + 40),
            1,
            0.95
          );
          continue;
        }
        if (run === 0) {
          const [x, , z] = at(u, from);
          many.put(x, ground(x, z), z, INLAND + 0.2, crouched(t, i), 1, 0.95);
          continue;
        }
        const trail: Trail = {
          spot: (v) =>
            flat(at(u + 0.0004 * Math.sin(v * 0.5 + i), from - v * M)),
          height: ground,
        };
        const step = portArms(pace(DASH, trail, run, noise(i * 2.3)), t, i);
        many.put(step.x, step.y, step.z, step.yaw, step.pose, 1, 0.95);
      }
      const bear: Trail = {
        spot: (v) => {
          const a = v * M;
          return flat(at(-0.0036 - a * 0.16, -0.0186 + a));
        },
        height: ground,
      };
      const s = 1.2 + (t - FIRE) * 1.55;
      const ends = [s + 2.7, s].map((v, i) => {
        const step = pace(
          { ...WALK, lean: 0.16, hold: 0.9, sink: 0.05 },
          bear,
          v,
          i * 0.31
        );
        const away = i ? 0.3 : -0.16;
        step.pose.hands = [
          { at: [-0.29, 0.72, away], elbow: [-0.3, 0, -1], loose: true },
          { at: [0.29, 0.72, away], elbow: [0.3, 0, -1], loose: true },
        ];
        close.put(step.x, step.y, step.z, step.yaw, step.pose, 1, 1);
        return step;
      });
      const [a, b] = ends as [(typeof ends)[number], (typeof ends)[number]];
      const mid: Triple = [
        (a.x + b.x) / 2,
        (a.y + b.y) / 2 + 0.00074,
        (a.z + b.z) / 2,
      ];
      const yaw = Math.atan2(a.x - b.x, a.z - b.z);
      const tip = Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z));
      litter.put(...mid, yaw, tip);
      close.put(mid[0], mid[1] - 0.00004, mid[2], yaw, supine(t, tip), 1, 1);
      parked.put(...on(-0.0205, -0.0062, -0.0001), INLAND - 0.2, 0.12, 0.05);
      parked.put(...on(-0.0575, -0.0098, -0.0002), INLAND - 0.5, 0.18, -0.12);
      for (let i = 0; i < 14; i++) {
        const u = -0.09 - i * 0.034;
        const d = -0.003 - noise(i * 5.3) * 0.014;
        const [x, , z] = at(u, d);
        parked.put(
          x,
          isle.rough(x, z),
          z,
          INLAND + (noise(i * 7) - 0.5),
          slopeAt(x, z)
        );
      }
      for (const [k, u] of [-0.04, -0.075, -0.13].entries()) {
        const [x, , z] = at(u, -0.0165 - k * 0.002);
        armed.put(
          x,
          isle.rough(x, z),
          z,
          INLAND + 0.2 * (k - 1),
          slopeAt(x, z)
        );
      }
      const k = (t - FIRE) / (TUNNEL - FIRE);
      hold(
        shot,
        t,
        mix(on(0.0066, -0.0092, 0.0014), on(0.0044, -0.0104, 0.0017), k),
        mix(on(-0.0105, -0.0128, 0.0016), on(-0.012, -0.0118, 0.0017), k)
      );
      center(shot, ...on(-0.008, -0.0125, 0.001));
      stage.shadow(...flat(at(-0.013, -0.013)), 0.024, 0.003);
    }

    function supine(t: number, tip: number): Pose {
      const breath = Math.sin(t * 1.6);
      return {
        root: [0, 0.19, 0.02],
        turn: [-1.54 + tip, 0, 0],
        bend: [0.02 + 0.01 * breath, 0, 0],
        head: [0.12, 0.3 * Math.sin(t * 0.8), 0],
        feet: [
          { at: [-0.12, 0.16, 0.9], pitch: -1.3, knee: [0, 1, 0] },
          { at: [0.14, 0.12, 0.72], pitch: -0.9, knee: [0, 1, 0] },
        ],
        hands: [
          { at: [-0.05, 0.34, -0.2], loose: true, elbow: [-1, 0, 0] },
          { at: [0.26, 0.12, 0.06], loose: true, elbow: [1, 0, 0] },
        ],
      };
    }

    function seat(t: number, seed: number): Pose {
      const breath = Math.sin(t * 1.3 + seed);
      return {
        root: [0, 0.5, 0],
        turn: [0.05, 0, 0],
        bend: [0.34 + 0.01 * breath, 0, 0],
        head: [0.3, 0, 0],
        feet: [
          { at: [-0.14, 0.09, 0.44], knee: [-0.1, 1, 0.5] },
          { at: [0.15, 0.09, 0.4], knee: [0.1, 1, 0.5] },
        ],
        hands: [
          { at: [-0.12, 0.68, 0.36], loose: true, elbow: [-0.8, -0.4, 0] },
          { at: [0.16, 0.66, 0.34], loose: true, elbow: [0.8, -0.4, 0] },
        ],
      };
    }

    function tunnel(t: number) {
      let jolt = 0;
      for (const when of THUDS)
        if (t > when)
          jolt += Math.exp(-(t - when) * 2.2) * Math.sin((t - when) * 9);
      const flicker =
        1 +
        0.05 * Math.sin(t * 9.1) +
        0.04 * Math.sin(t * 14.7) -
        0.35 * Math.abs(jolt);
      const wx = sag(4.4);
      const facing = Math.PI / 2 - 0.35;
      const at3 = (x: number, y: number, z: number): Triple => [
        (x + sag(z)) * M,
        y * M,
        z * M,
      ];
      boxes.set(...at3(-0.5, 0, 4.4), facing);
      const scribe = seat(t, 1);
      const line = (t - TUNNEL) * 1.1;
      const pen = [
        0.05 - 0.07 * (line % 1),
        0.012 * Math.sin(t * 17),
        0.03 * Math.floor(line % 4),
      ] as const;
      const stop =
        ramp(0, 0.1, t - THUDS[0]!) * ramp(1.3, 0.9, t - THUDS[0]!) +
        ramp(0, 0.1, t - THUDS[1]!) * ramp(1.4, 1, t - THUDS[1]!);
      scribe.head = [0.42 - 0.75 * stop, 0.1 * stop, 0];
      scribe.hands[0] = {
        at: [pen[0] - 0.02, 0.695 + pen[1] * (1 - stop) * 0.4, 0.33 - pen[2]],
        loose: true,
        elbow: [-0.9, -0.3, -0.1],
        point: [0.5, -0.5, 0.6],
      };
      scribe.hands[1] = {
        at: [0.15, 0.645, 0.3],
        loose: true,
        elbow: [0.9, -0.3, -0.1],
        point: [-0.6, 0, 0.7],
      };
      const [sx, , sz] = at3(-0.42, 0, 4.4);
      below.put(sx, 0, sz, facing, scribe, 1, 1);
      const lap = turned(sx, sz, facing, [0.02, 0.625, 0.36]);
      papers.set(...lap, facing, 0.12);
      const nib = turned(sx, sz, facing, [pen[0] + 0.03, 0.645, 0.38 - pen[2]]);
      pencils.set(...nib, facing + 0.6, 0, -0.6);
      boxes.set(...at3(0.45, 0, 4.0), 0.15);
      lights.set(...at3(0.43, 0.4, 4.0), 0.3, 0, 0, 1.15);
      lamp(0, at3(0.4, 0.54, 4.0), 1.5e-6 * flicker);

      const other = seat(t, 4);
      other.root = [0, 0.13, 0];
      other.turn = [-0.25, 0, 0];
      other.bend = [0.35, 0, 0];
      other.head = [0.1 - 0.35 * stop, 0.3 * Math.sin(t * 0.5) - 0.2 * stop, 0];
      other.feet = [
        { at: [-0.16, 0.09, 0.5], knee: [-0.1, 1, 0.3] },
        { at: [0.17, 0.09, 0.62], knee: [0.1, 1, 0.3] },
      ];
      other.hands = [
        { at: [-0.1, 0.5, 0.42], loose: true, elbow: [-0.9, -0.2, 0] },
        { at: [0.13, 0.5, 0.42], loose: true, elbow: [0.9, -0.2, 0] },
      ];
      below.put(...at3(0.56, 0, 5.7), -Math.PI / 2 - 0.35, other, 1, 1);

      const trail: Trail = {
        spot: (s) => [(sag(13.5 - s) - 0.02) * M, (13.5 - s) * M],
        height: () => 0,
      };
      const step = pace(
        { ...WALK, lean: 0.3, hold: 0.9, stride: 1.1 },
        trail,
        1 + (t - TUNNEL) * 1.05,
        0.2
      );
      step.pose.hands[1] = {
        at: [0.3, 1.2 + 0.02 * Math.sin(t * 5), 0.4],
        loose: true,
        elbow: [0.7, -0.7, 0],
        point: [0.1, -0.5, 0.8],
      };
      below.put(step.x, 0, step.z, step.yaw, step.pose, 1, 1);
      const grip = turned(step.x, step.z, step.yaw, [0.31, 0.86, 0.47]);
      lights.set(
        ...grip,
        step.yaw,
        0.12 * Math.sin(t * 5.2) + 0.2 * jolt,
        0.08 * Math.sin(t * 4.1),
        1.1
      );
      lamp(1, [grip[0], grip[1] + 0.00012, grip[2]], 1.3e-6 * flicker);
      lamp(2, at3(0.2, 1.4, 1.4), 0.4e-6);
      env.uBurstLight.value.setRGB(0, 0, 0);
      center(shots[8]!, wx * M, 0.001, 4.4 * M);
      stage.shadow(0, 0.005, 0.01);
    }

    function turned(
      x: number,
      z: number,
      yaw: number,
      [lx, ly, lz]: Triple
    ): Triple {
      const s = Math.sin(yaw);
      const c = Math.cos(yaw);
      return [x + (lx * c + lz * s) * M, ly * M, z + (-lx * s + lz * c) * M];
    }

    interface Lifter {
      grip: number;
      depth: number;
      facing: 1 | -1;
      seed: number;
      release?: number;
      top?: number;
    }

    function hoist(
      base: { u: number; d: number },
      angle: number,
      long: number,
      pole: Herd,
      banner: ReturnType<typeof colours>,
      crew_: Lifter[],
      t: number
    ) {
      const foot = g(base.u, base.d) - 0.0001;
      const [bx, , bz] = at(base.u, base.d);
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      pole.put(bx, foot, bz, NORTHEAST, 0, 0);
      poleTilt(pole, bx, foot, bz, angle);
      const tip = at(base.u, base.d - long * c * M, foot + long * s * M);
      banner.uniforms.uTop.value.set(...tip);
      const down = at(0, c, -s);
      banner.uniforms.uDown.value.set(...down).normalize();
      banner.uniforms.uFly.value.set(...at(0.12, 1, 0.05)).normalize();
      for (const man of crew_) {
        const { facing, depth, seed } = man;
        const high = man.top ?? 1.78;
        const l = Math.min(man.grip, high / Math.max(0.2, s));
        const r = -l * c;
        const y = l * s;
        const low = 1 - ramp(0.75, 1.6, y);
        const reach = 0.36 + 0.1 * low;
        const own = r - facing * reach;
        const u = base.u + depth * M;
        const d = base.d + own * M;
        const [x, gy, z] = on(u, d);
        const lift = (foot - gy) / M;
        const feet = [0, 1].map((k): Foot => {
          const L = 0.4;
          const p = (own * facing) / L + k * 0.5 + seed;
          const n = Math.floor(p);
          const f = p - n;
          const e = ramp(0.45, 1, f);
          const spotted = L * (n + e - k * 0.5 - seed) - own * facing;
          return {
            at: [
              k ? 0.13 : -0.13,
              0.09 + 0.07 * Math.sin(Math.PI * e),
              spotted + 0.1 + (k ? 0.17 : -0.2) - 0.12 * low,
            ],
            pitch: (k ? 0.05 : 0.35) * (1 - e),
          };
        }) as [Foot, Foot];
        const free = man.release ? ramp(man.release, man.release + 0.5, t) : 0;
        const side = -depth * facing;
        const grab = (at_: number, off: number): Triple => {
          const q = Math.min(at_, high / Math.max(0.2, s));
          return [
            side + off,
            q * s + lift + 0.1 * free,
            (-q * c - own) * facing - 0.05 * free,
          ];
        };
        const pose: Pose = {
          root: [
            0,
            0.96 - 0.3 * low - 0.02 * Math.sin(t * 5 + seed * 9) * low,
            -0.06 - 0.12 * low,
          ],
          turn: [0.14 + 0.38 * low, 0, 0],
          bend: [0.1 + 0.48 * low, 0.04 * Math.sin(t * 3 + seed * 7), 0],
          head: [-0.32 - 0.3 * low, 0.12 * Math.sin(seed * 20), 0],
          feet,
          hands: [
            {
              at: grab(man.grip + 0.12, -0.05),
              elbow: [-0.8, -0.5, 0],
              loose: true,
            },
            {
              at: grab(man.grip - 0.14, 0.05),
              elbow: [0.8, -0.5, 0],
              loose: true,
            },
          ],
        };
        close.put(
          x,
          gy,
          z,
          facing > 0 ? SEAWARD : INLAND,
          pose,
          0.98 + 0.05 * noise(seed * 7),
          0.94 + 0.1 * noise(seed * 3)
        );
      }
      return tip;
    }

    function poleTilt(
      pole: Herd,
      x: number,
      y: number,
      z: number,
      angle: number
    ) {
      pole.begin();
      pole.put(x, y, z, INLAND, -(Math.PI / 2 - angle), 0);
    }

    function firstFlag(t: number, shot: Shot) {
      const { u, d } = PEAKS.first;
      const angle =
        ((58 + 29 * ramp(FIRST - 0.6, FIRST + 1.9, t)) * Math.PI) / 180;
      hoist(
        PEAKS.first,
        angle,
        5.2,
        shortPole,
        flags.first,
        [
          { grip: 1.15, depth: 0.2, facing: 1, seed: 0.3, top: 1.5 },
          { grip: 1.55, depth: -0.22, facing: 1, seed: 0.8, top: 1.7 },
          { grip: 0.8, depth: 0.05, facing: -1, seed: 0.55, top: 1.2 },
        ],
        t
      );
      const watch = (du: number, dd: number, yaw: number, pose: Pose) =>
        close.put(...on(u + du * M, d + dd * M), yaw, pose, 1, 0.97);
      watch(2.6, 2.4, SOUTHWEST - 0.9, look_(portStand(t, 1), -0.35));
      watch(1.1, -2.9, SOUTHWEST + 1.2, crouched(t, 4));
      watch(3.4, -1.2, NORTHEAST + 0.5, portStand(t, 6));
      watch(-0.8, 3.6, SEAWARD + 0.3, crouched(t, 7));
      const y = g(u, d);
      const v = t - FIRST;
      const eyes: [number, Triple][] = [
        [0, [-6.4, 1.6, 1.5]],
        [1.9, [-7.4, 1.4, 2.0]],
        [3.4, [-14, 0.2, 4.6]],
        [5.6, [-25, -2, 8.2]],
      ];
      const sight: [number, Triple][] = [
        [0, [0, -0.7, 2.9]],
        [1.9, [0, -0.2, 3.3]],
        [3.4, [1, 0.6, 2.7]],
        [5.6, [4, 2.6, 1.5]],
      ];
      const along = (keys: [number, Triple][]) => {
        let i = 0;
        while (i < keys.length - 2 && keys[i + 1]![0] <= v) i++;
        const f = Math.min(
          1,
          (v - keys[i]![0]) / (keys[i + 1]![0] - keys[i]![0])
        );
        const e =
          i === 0
            ? f * 0.9 + 0.1 * f * f
            : i === 1
              ? f * f * (1.6 - 0.6 * f)
              : f * (0.75 + 0.25 * f);
        const p = mix(keys[i]![1], keys[i + 1]![1], e);
        return at(u + p[0] * M, d + p[1] * M, y + p[2] * M);
      };
      hold(shot, t, along(eyes), along(sight));
      center(shot, ...at(u, d, y + 0.0025));
      stage.shadow(...flat(at(u, d)), v < 3 ? 0.011 : 0.03, y);
    }

    function portStand(t: number, seed: number) {
      const pose = standing(t, seed, 0.16);
      pose.held = {
        at: [-0.14, 1.1, 0.21],
        ahead: [0.8, 0.5, 0.28],
        up: [-0.45, 0.75, 0.45],
        chest: true,
      };
      return pose;
    }

    function look_(pose: Pose, up: number) {
      pose.head = [up, 0.1, 0];
      return pose;
    }

    function secondFlag(t: number, shot: Shot) {
      const { u, d } = PEAKS.second;
      const y = g(u, d);
      hoist(
        PEAKS.second,
        rise(t),
        6,
        poles,
        flags.second,
        [
          { grip: 0.62, depth: 0.02, facing: -1, seed: 0.1, top: 0.75 },
          { grip: 1.25, depth: -0.2, facing: 1, seed: 0.35, top: 1.3 },
          { grip: 1.62, depth: 0.24, facing: 1, seed: 0.72, top: 1.55 },
          { grip: 2.08, depth: -0.22, facing: 1, seed: 0.05, top: 1.72 },
          { grip: 2.42, depth: 0.22, facing: 1, seed: 0.5, top: 1.82 },
          {
            grip: 2.86,
            depth: -0.18,
            facing: 1,
            seed: 0.83,
            top: 1.88,
            release: SHUTTER - 0.3,
          },
        ],
        t
      );
      const p = (r: number, w_: number, h: number) =>
        at(u + w_ * M, d + r * M, y + h * M);
      const shooter = standing(t, 3, 0.17);
      shooter.bend = [0.05, 0, 0];
      shooter.head = [-0.06, 0, 0];
      shooter.hands = [
        {
          at: [-0.17, 1.5, 0.28],
          loose: true,
          elbow: [-0.8, -0.6, 0],
          point: [0.3, 0.6, 0.7],
        },
        {
          at: [0.16, 1.46, 0.29],
          loose: true,
          elbow: [0.8, -0.6, 0],
          point: [-0.3, 0.6, 0.7],
        },
      ];
      const [px, py, pz] = on(u - 6.3 * M, d - 2.7 * M);
      press.put(px, py, pz, NORTHEAST + 0.2, shooter, 0.95, 1);
      const [cx, , cz] = turned(px, pz, NORTHEAST + 0.2, [0, 0, 0.34]);
      stills.set(cx, py + 0.00142, cz, NORTHEAST + 0.2, 0.08);
      const film = standing(t, 5, 0.17);
      film.hands = [
        {
          at: [-0.14, 1.46, 0.27],
          loose: true,
          elbow: [-0.9, -0.4, 0],
          point: [0.2, 0.6, 0.7],
        },
        {
          at: [0.13, 1.42, 0.3],
          loose: true,
          elbow: [0.8, -0.6, 0],
          point: [-0.3, 0.6, 0.7],
        },
      ];
      const [qx, qy, qz] = on(u - 5.1 * M, d + 1.75 * M);
      press.put(qx, qy, qz, NORTHEAST - 0.12, film, 1, 1);
      const [fx_, , fz_] = turned(qx, qz, NORTHEAST - 0.12, [-0.02, 0, 0.33]);
      films.set(fx_, qy + 0.00144, fz_, NORTHEAST - 0.12, 0.06);
      const k = ramp(PHOTO + 0.2, SHUTTER - 0.4, t);
      const k2 = ramp(SHUTTER + 0.55, SHUTTER + 2.5, t);
      hold(
        shot,
        t,
        mix(
          mix(p(0.5, -10.4, 2.3), p(-0.3, -6.7, 1.15), k),
          p(0.1, -10.2, 1.0),
          k2
        ),
        mix(mix(p(-0.9, 0, 1.5), p(-1.35, 0, 2.15), k), p(-0.1, 0, 3.15), k2)
      );
      center(shot, ...p(-0.8, 0, 1.6));
      upright(shot, mix(p(-1.15, 0, 1.9), p(-0.6, 0, 2.7), k2));
      stage.shadow(...flat(at(u - 1.5 * M, d - 0.5 * M)), 0.009, y);
    }

    function crippled(t: number, shot: Shot) {
      const p = plane(t);
      super_.position.set(...p.pos);
      super_.quaternion.copy(aim(p.yaw, p.pitch, p.roll));
      wheels.position.set(
        ...aboard(p.pos, p.yaw, p.pitch, p.roll, [0, -3.05, 0])
      );
      wheels.quaternion.copy(aim(p.yaw, p.pitch, p.roll));
      const spotU = 0.158;
      const spotD = STRIP.d - 0.047;
      for (const [i, [turn, far, wave]] of [
        [-0.04, 12.5, 1],
        [0.1, 10.2, 0],
        [0.62, 14, 0],
        [0.98, 10.5, 1],
        [1.12, 11.4, 0],
      ].entries()) {
        const pos = on(
          spotU - Math.cos(turn!) * far! * M,
          spotD + Math.sin(turn!) * far! * M
        );
        const yaw = Math.atan2(p.pos[0] - pos[0], p.pos[2] - pos[2]);
        const pose = standing(t, i * 2.1, 0.16);
        const hi = Math.atan2(
          p.pos[1] - pos[1],
          Math.hypot(p.pos[0] - pos[0], p.pos[2] - pos[2])
        );
        pose.head = [-Math.min(0.6, hi * 0.9), 0.2 * Math.sin(i * 5), 0];
        if (wave && t > TOUCHDOWN - 0.6) {
          const k = ramp(TOUCHDOWN - 0.6, TOUCHDOWN, t);
          pose.hands[1] = {
            at: [0.34 + 0.12 * Math.sin(t * 7 + i), 0.9 + 0.95 * k, 0.14],
            elbow: [1, 0.1, -0.2],
            loose: true,
          };
        }
        close.put(...pos, yaw, pose, 1, 0.97);
      }
      for (let i = 0; i < 6; i++)
        lorries.put(
          ...on(0.075 - i * 0.045, STRIP.d + 0.052 + (i % 2) * 0.01, 0),
          SOUTHWEST + (i % 3 ? 0.2 : 1.4)
        );
      const eye = on(spotU, spotD, 0.0032);
      const lead = ramp(TOUCHDOWN + 0.4, TODAY + 0.4, t);
      const goal: Triple = [p.pos[0], p.pos[1] - 0.001, p.pos[2]];
      const rest = at(-0.02, STRIP.d + 0.014, eye[1] + 0.003);
      const wide = 1 - ramp(BOMBER, TOUCHDOWN, t);
      const start = at(-0.23, STRIP.d + 0.05, goal[1] - 0.006);
      hold(shot, t, eye, mix(mix(goal, start, wide * 0.7), rest, lead * 0.4));
      center(shot, ...p.pos);
      stage.shadow(p.pos[0], p.pos[2], 0.034, p.pos[1]);
    }

    function reunion(t: number, shot: Shot) {
      const { u, d } = STONE;
      const y = g(u, d);
      const v = t - TODAY;
      stone.put(...at(u, d, y - 0.00008), SEAWARD);
      for (const [i, mesh] of words.entries()) {
        const out = i ? -0.152 : 0.152;
        mesh.position.set(...at(u, d + out * M, y + 0.00128));
        mesh.rotation.set(-(i ? -1 : 1) * 0.0, i ? INLAND : SEAWARD, 0, "YXZ");
      }
      const meet = { u: u + 0.0033, d: d + 0.0036 };
      const shake_ =
        0.03 * Math.sin(t * 6.4) * ramp(1.7, 2, v) * ramp(4.6, 3.8, v);
      const near = ramp(0.2, 1.7, v);
      for (const s of [0, 1] as const) {
        const dir = s ? 1 : -1;
        const gap = 0.36 + 0.62 * (1 - near);
        const yaw = s ? SOUTHWEST : NORTHEAST;
        const trail: Trail = {
          spot: (q) => flat(at(meet.u + dir * (0.98 - q) * M, meet.d)),
          height: ground,
        };
        const step = pace(
          {
            ...WALK,
            stride: 0.66,
            lift: 0.04,
            lean: 0.03,
            hold: 0.975,
            bob: 0.008,
          },
          trail,
          0.98 - gap,
          0.25
        );
        const pose = settle(
          step.pose,
          standing(t, s + 1, 0.12),
          ramp(1.3, 2, v)
        );
        const arm = ramp(0.9, 1.7, v);
        pose.head = [0.12, 0.05 * Math.sin(t + s), 0];
        pose.bend[0] = 0.08 + 0.1 * arm;
        pose.hands[0] = {
          at: [
            -0.22 + 0.2 * arm,
            0.86 + 0.16 * arm + shake_,
            0.06 + 0.29 * arm,
          ],
          loose: true,
          elbow: [-0.6, -0.7, -0.4],
          point: [0.12, -0.05 - 0.6 * (1 - arm), 1],
          palm: [1, 0, 0],
        };
        if (s)
          pose.hands[1] = {
            at: [
              0.2 - 0.12 * arm,
              0.86 + 0.19 * arm + shake_,
              0.06 + 0.33 * arm,
            ],
            loose: true,
            elbow: [0.7, -0.7, -0.4],
            point: [-0.5, 0, 0.8],
          };
        suits[s]!.put(
          ...on(meet.u + dir * gap * M, meet.d),
          yaw,
          pose,
          s ? 0.94 : 0.98,
          1
        );
      }
      const guests: [number, number, number, number, number][] = [
        [2.5, 1.6, 2, 0.95, 0],
        [-0.9, 2.9, 3, 0.92, 1],
        [-4.4, 1.1, 2, 0.98, 2],
        [3.4, 0.5, 3, 0.94, 3],
        [0.3, 3.1, 1, 0.95, 4],
        [1.4, 2.8, 0, 0.99, 5],
        [-5.1, 1.9, 3, 0.75, 6],
      ];
      for (const [r, back, kind, size, seed] of guests) {
        const [x, gy, z] = on(meet.u + r * M, meet.d - back * M * 0.9 + 0.0003);
        const [mx, , mz] = at(meet.u, meet.d);
        const pose = standing(t, seed * 1.7, 0.1);
        pose.head = [0.06, 0.15 * Math.sin(t * 0.7 + seed), 0];
        if (seed % 2 === 0) {
          pose.hands = [
            { at: [-0.05, 0.92, 0.17], elbow: [-0.8, -0.2, -0.3] },
            { at: [0.05, 0.9, 0.19], elbow: [0.8, -0.2, -0.3] },
          ];
        }
        suits[kind]!.put(x, gy, z, Math.atan2(mx - x, mz - z), pose, size, 1);
      }
      const k = ramp(2.4, 7.5, v);
      const e = k * k * (1.5 - 0.5 * k);
      const gaze = at(u - 0.03, d + 0.0031, y + 0.0044);
      upright(
        shot,
        mix(
          at(meet.u, meet.d, y + 0.00105),
          at(u - 0.014, d - 0.0008, y + 0.0044),
          e
        )
      );
      hold(
        shot,
        t,
        mix(
          on(meet.u - 0.0009, meet.d + 0.0043, 0.0015),
          at(u + 0.026, d + 0.0135, y + 0.0066),
          e
        ),
        mix(at(meet.u - 0.00055, meet.d - 0.0008, y + 0.0012), gaze, e)
      );
      center(shot, ...at(u, d, y + 0.001));
      stage.shadow(...flat(at(u, d)), 0.013 + 0.02 * e, y);
    }
  },
};

function flat([x, , z]: Triple): [number, number] {
  return [x, z];
}

function place([x, y, z]: Triple) {
  return { x, y, z };
}

export default scene;
