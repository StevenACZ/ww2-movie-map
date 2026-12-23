import { type BufferGeometry, type Object3D } from "three";
import type { SoundCue } from "../audio";
import { chute } from "./airborne";
import {
  bench,
  Chalk,
  CREW,
  hoseReel,
  lantern,
  MEN,
  nozzle,
  pavement,
  remnant,
  shelterDoor,
  TODAY_DRESS,
  WOMEN,
} from "./berlin-kit";
import {
  ASHES,
  BAY,
  BLAZE,
  DECK,
  END,
  EXPOSURE,
  HURT,
  MOODS,
  RAID,
  REFUGE,
  shots,
  SNAP,
  STREET,
  TODAY,
  TOWER,
} from "./berlin-plan";
import { Convoy } from "./convoy";
import { Fx, type Window } from "./fx";
import { chunks, dustwave } from "./havoc";
import { cookie, firestick, lancaster } from "./lancaster";
import { Airfield, EDGE, Stars } from "./night";
import { Beams, Overcast } from "./overcast";
import { Crowd, type Dress, figure, seated } from "./people";
import { Flight } from "./planes";
import { Quarter, shell, type Site } from "./ruins";
import type { CineDef } from "./scene";
import { frameShot, noise, ramp, type Shot, shotIndex } from "./shots";
import { type Plume, Plumes } from "./smoke";
import { LAMPS, Snowfall, Snowfield, Yard } from "./snow";
import { birch, rubble, tram } from "./steppe";
import { Streaks } from "./streaks";
import {
  bicycle,
  bulb,
  cellar,
  Estate,
  flakTower,
  gunBarrels,
  gunMount,
  handcart,
  hollowTooth,
  memorial,
  newBelfry,
  newChurch,
  officeBlock,
  type Plot,
  ROOF,
  SPIRE,
  spire,
  suitcase,
  tenement,
  TRUNNION,
  watchOffice,
} from "./west";

const M = 0.001;
const SMOKE = 0;
const SPRAY = 1;
const GLOW = 2;
const SPECK = 3;
const G = 0.00981;

type Triple = [number, number, number];

const CRUISE = 0.09;
const LOW = 0.2;
const LIFT = 2.5;
const CHURCH = -0.2;
const DROP = BAY + 1.1;
const STICKS = BAY + 1.45;
const HIT = HURT + 0.75;
const CLOUDS = 0.9;
const FLOOR = 48.25;
const THUDS = [REFUGE + 1.1, REFUGE + 2.7, REFUGE + 4.3];
const GUN: Triple = [0.0275, ROOF * M, 0.0247];
const AIM = { yaw: 0.72, up: 0.98 };
const SALVOES: [at: number, corner: number][] = [
  [TOWER + 0.75, 0],
  [TOWER + 1.75, 1],
  [TOWER + 2.5, 3],
  [TOWER + 3.25, 0],
  [TOWER + 4.35, 1],
  [TOWER + 4.8, 0],
];
const CORNERS: Triple[] = [
  GUN,
  [0.0247, GUN[1], -0.0247],
  [-0.0247, GUN[1], -0.0247],
  [-0.0247, GUN[1], 0.0247],
];
const DOOR = { x: -0.0167, z: 0.0035 };
const WALL = { x: 0.0128, z: 0.005, yaw: -Math.PI / 2 + 0.55 };

const cue = (
  at: number,
  kind: SoundCue["kind"],
  level: number,
  more: Partial<SoundCue> = {}
): SoundCue => ({ at, kind, level, ...more });

const takeoff = (t: number): Triple => {
  const s = Math.max(0, t - LIFT);
  return [0, 0.0039 + 0.0025 * s * s, -0.142 + 0.034 * t + 0.00075 * t * t];
};

const sink = (t: number): Triple => {
  const s = Math.max(0, t - HIT - 0.35);
  return [
    -0.0012 * s * s,
    0.2 - 0.0058 * s * s,
    CRUISE * (t - HURT) - 0.0011 * s * s,
  ];
};

const scene: CineDef = {
  heavy: 30,
  shots,
  labels: [
    {
      text: "Avro Lancaster",
      from: 1.6,
      to: 4.4,
      at: (t, out) => {
        const [x, y, z] = takeoff(t);
        out.set(x, y + 0.006, z);
      },
    },
  ],
  cues: [
    cue(0, "lancaster", 0.8, { length: DECK + 0.32, fade: [0, 0.6] }),
    cue(0, "wind", 0.4, { length: DECK + 0.3, offset: 1, fade: [0.5, 0.5] }),
    cue(0, "heavy-prop", 0.3, {
      length: 4.8,
      offset: 3,
      distance: 0.9,
      pan: -0.4,
      fade: [0.3, 1.6],
    }),
    cue(DECK - 0.28, "heavy-prop", 0.85, {
      length: 6.53,
      offset: 1,
      rate: 1.05,
      distance: 0.12,
      fade: [0.25, 0.4],
    }),
    cue(DECK - 0.28, "wind", 0.6, {
      length: 6.48,
      offset: 6,
      rate: 1.12,
      fade: [0.4, 0.4],
    }),
    cue(STREET, "raid-siren", 0.5, {
      length: 6.1,
      distance: 0.35,
      pan: 0.35,
      fade: [0, 0.6],
    }),
    cue(STREET - 0.28, "walk", 0.8, {
      length: 6.48,
      fade: [0.25, 0.4],
    }),
    cue(STREET + 4.7, "far", 0.34, { distance: 1, pan: -0.5 }),
    cue(TOWER - 0.28, "heavy-prop", 0.34, {
      length: 5.88,
      offset: 9,
      rate: 0.92,
      distance: 0.85,
      fade: [0.25, 0.4],
    }),
    cue(TOWER - 0.28, "fire", 0.22, {
      length: 5.88,
      offset: 4,
      distance: 0.8,
      fade: [0.2, 0.4],
    }),
    ...SALVOES.flatMap(([at, corner], i) =>
      corner
        ? [
            cue(at + 0.06, "cannon", 0.42, {
              distance: 0.5,
              pan: corner === 3 ? -0.5 : 0.5,
              length: 0.7,
              fade: [0, 0.5],
            }),
          ]
        : [
            cue(at, "cannon", 0.95, {
              distance: 0.05,
              pan: 0.1,
              rate: 0.86 + 0.05 * i,
            }),
            cue(at + 0.05, "cannon", 0.6, { distance: 0.12, rate: 0.74 }),
            cue(at + 0.02, "boom", 0.5, { distance: 0.3, length: 1.1 }),
          ]
    ),
    cue(TOWER + 2.15, "hull", 0.2, { rate: 1.5, length: 0.3, pan: 0.2 }),
    cue(TOWER + 4.1, "hull", 0.16, { rate: 1.75, length: 0.3, pan: -0.1 }),
    cue(RAID - 0.28, "heavy-prop", 0.48, {
      length: 7.88,
      offset: 5,
      rate: 0.97,
      distance: 0.15,
      fade: [0.3, 0.4],
    }),
    cue(RAID - 0.28, "wind", 0.36, {
      length: 7.88,
      offset: 2,
      rate: 1.08,
      fade: [0.3, 0.4],
    }),
    ...(
      [
        [0.92, "flak-b", 0.95, 0.2, 0.1, 1.06],
        [2.5, "flak-c", 0.8, -0.5, 0.3, 0.86],
        [3.9, "flak-a", 1.05, 0.3, 0.06, 1],
        [5.55, "flak-b", 0.74, -0.2, 0.4, 0.8],
        [6.85, "flak-c", 1.6, 0.35, 0.02, 1.1],
      ] as const
    ).map(([after, kind, level, pan, distance, rate]) =>
      cue(RAID + after, kind, level, { distance, pan, rate })
    ),
    ...(
      [
        [0.4, 0.4, -0.6],
        [1.55, 0.3, 0.6],
        [3.1, 0.36, -0.4],
        [4.75, 0.42, 0.7],
        [6.2, 0.3, -0.7],
      ] as const
    ).map(([after, level, pan]) =>
      cue(RAID + after, "far", level, { distance: 0.9, pan, length: 1.4 })
    ),
    cue(BAY - 0.28, "heavy-prop", 0.95, {
      length: 3.88,
      offset: 10,
      distance: 0.05,
      fade: [0.25, 1.5],
    }),
    cue(BAY - 0.28, "wind", 0.45, {
      length: 2.58,
      offset: 8,
      fade: [0.25, 1],
    }),
    cue(DROP - 0.03, "hull", 0.6, { rate: 1.35, length: 0.42 }),
    cue(DROP + 0.12, "hull", 0.3, { rate: 1.9, length: 0.3, fade: [0, 0.2] }),
    cue(STICKS, "latch", 0.7, { distance: 0.15, pan: 0.1 }),
    cue(STICKS + 0.3, "wind", 1.4, {
      length: 3.5,
      offset: 11,
      rate: 1.4,
      fade: [0.8, 0.4],
    }),
    cue(BAY + 3.6, "far", 0.36, { distance: 1, pan: -0.3 }),
    cue(HURT - 0.28, "heavy-prop", 0.8, {
      length: 1.63,
      offset: 2,
      distance: 0.1,
      fade: [0.25, 0.6],
    }),
    cue(HIT - 0.1, "blast", 0.95, {
      distance: 0.05,
      pan: 0.1,
      length: 1.5,
      fade: [0, 0.9],
    }),
    cue(HIT + 0.25, "heavy-prop", 0.62, {
      length: 4.6,
      offset: 7,
      rate: 0.86,
      distance: 0.2,
      fade: [0.5, 2.6],
    }),
    cue(HIT + 0.3, "fire", 0.9, {
      length: 4.5,
      offset: 5,
      rate: 1.12,
      fade: [0.4, 0.8],
    }),
    cue(HURT - 0.2, "wind", 0.6, {
      length: 5.8,
      offset: 4,
      rate: 1.15,
      fade: [0.4, 0.4],
    }),
    cue(BLAZE - 0.28, "fire", 0.95, {
      length: FLOOR - BLAZE + 0.28,
      offset: 9,
      fade: [0.18, 0.4],
    }),
    cue(BLAZE - 0.28, "fire", 0.55, {
      length: FLOOR - BLAZE + 0.28,
      offset: 2,
      rate: 0.68,
      distance: 0.4,
      fade: [0.18, 0.4],
    }),
    cue(BLAZE, "hose", 0.6, {
      length: FLOOR - BLAZE,
      offset: 3,
      pan: -0.35,
      fade: [0.3, 0.4],
    }),
    cue(FLOOR - 0.4, "fire", 0.55, {
      length: REFUGE - FLOOR + 0.6,
      offset: 2,
      fade: [0.35, 0.35],
    }),
    cue(FLOOR - 0.4, "hose", 0.36, {
      length: REFUGE - FLOOR + 0.6,
      offset: 10,
      pan: -0.35,
      fade: [0.35, 0.35],
    }),
    cue(BLAZE + 1.4, "far", 0.4, { distance: 0.8, pan: 0.5 }),
    cue(SNAP + 0.02, "hull", 0.6, { distance: 0.12, rate: 0.8 }),
    cue(SNAP + 0.95, "hull", 0.42, { distance: 0.2, rate: 0.66, pan: -0.15 }),
    cue(SNAP + 1.75, "collapse", 0.5, {
      distance: 0.3,
      rate: 0.94,
      length: 2.35,
      fade: [0, 0.6],
    }),
    cue(SNAP + 3.55, "masonry", 1.15, {
      distance: 0.12,
      length: 0.72,
      fade: [0, 0.24],
    }),
    cue(SNAP + 3.55, "boom", 0.5, {
      distance: 0.7,
      rate: 0.85,
      length: 0.75,
      fade: [0, 0.35],
    }),
    cue(REFUGE - 0.28, "town", 0.5, {
      length: 6.38,
      offset: 5,
      rate: 0.8,
      distance: 1.35,
      fade: [0.4, 0.5],
    }),
    cue(REFUGE - 0.28, "fire", 0.2, {
      length: 6.38,
      offset: 11,
      rate: 0.6,
      distance: 1.3,
      fade: [0.4, 0.4],
    }),
    ...THUDS.map((at, i) =>
      cue(at, "boom", [1, 1.3, 0.95][i]!, {
        distance: 2.65,
        rate: [0.92, 0.8, 1][i]!,
        pan: [-0.4, 0.2, 0.5][i]!,
        length: [0.85, 1.15, 0.95][i]!,
        fade: [0, 0.7],
      })
    ),
    cue(THUDS[1]! + 0.3, "grit", 0.6, { distance: 0.5, pan: 0.15 }),
    cue(THUDS[2]! + 0.42, "grit", 0.3, {
      distance: 0.8,
      rate: 0.84,
      pan: 0.4,
      length: 1.2,
      fade: [0, 0.5],
    }),
    cue(ASHES - 0.28, "wind", 0.85, {
      length: 7.48,
      offset: 9,
      rate: 0.88,
      fade: [0.2, 0.6],
    }),
    cue(ASHES, "cart", 0.62, {
      length: 5.6,
      offset: 3,
      distance: 0.2,
      pan: -0.25,
      fade: [0.12, 2.2],
    }),
    cue(ASHES, "walk", 0.55, {
      length: 6.4,
      offset: 5,
      rate: 0.74,
      distance: 0.35,
      pan: -0.2,
      fade: [0.15, 2.4],
    }),
    cue(ASHES + 0.95, "chalk", 0.6, { distance: 0.1, pan: 0.45 }),
    cue(TODAY - 0.28, "town", 0.85, {
      length: 9.88,
      offset: 5,
      fade: [0.22, 3.4],
    }),
    cue(TODAY, "wind", 0.3, {
      length: 9.4,
      offset: 3,
      fade: [0.2, 3],
    }),
    cue(TODAY + 1.8, "toll", 0.34, { distance: 0.6, pan: 0.2, length: 6.6 }),
  ],
  async build(stage) {
    const { env, scene: root, mobile } = stage;
    const sets: Object3D[][] = shots.map(() => []);
    const only = <T extends Object3D>(mesh: T, ...at: number[]): T => {
      for (const i of at) sets[i]!.push(mesh);
      return mesh;
    };
    const fx = new Fx(stage, mobile ? 1500 : 2600);
    scene.floor = (x, z, t) => (shotIndex(shots, t) === 3 ? 0.04 : 0);
    const streaks = new Streaks(stage, 420);
    const beams = new Beams(stage, 14);
    const stars = new Stars(stage);
    const field = new Airfield(stage);
    only(field.mesh, 0);
    const deck = new Overcast(stage);
    only(deck.mesh, 1, 2, 3, 4, 5, 6, 7);
    await stage.breathe();

    const yard = new Yard(0, 0, 0.3);
    layStreet(yard);
    const texture = yard.texture(stage);
    const snow = new Snowfield(stage, texture);
    snow.place(yard, texture, 0);
    snow.uniforms.uThaw.value = 1;
    only(snow.mesh, 2, 3, 7, 9, 10);
    const ash = new Snowfall(stage, mobile ? 900 : 2200);
    await stage.breathe();

    const estates: Estate[] = [];
    const estate = (
      geometry: BufferGeometry,
      plots: Plot[],
      ...at: number[]
    ) => {
      const made = new Estate(stage, geometry, plots);
      estates.push(made);
      only(made.mesh, ...at);
      return made;
    };
    const homes: Estate[] = [];
    for (const k of [1, 2, 3, 4]) {
      homes.push(
        estate(
          tenement(k),
          STREET_PLOTS.filter((_, i) => i % 4 === k - 1),
          2,
          7,
          9
        )
      );
      await stage.breathe();
    }
    const back = estate(tenement(6, true), BEYOND, 2, 7, 9);
    const town = [7, 8].map((seed, k) =>
      estate(
        tenement(seed, true),
        DISTRICT.filter((_, i) => i % 2 === k),
        3
      )
    );
    await stage.breathe();
    const church = estate(memorial(), [{ x: 0, z: CHURCH, yaw: 0 }], 2, 7, 9);
    const helm = estate(
      spire(),
      [{ x: 0, y: SPIRE * M, z: CHURCH, yaw: 0 }],
      2,
      7
    );
    const tower = estate(flakTower(), [{ x: 0, z: 0, yaw: 0 }], 3);
    const watch = estate(watchOffice(), [{ x: -0.062, z: -0.06, yaw: 1 }], 0);
    await stage.breathe();
    const tooth = estate(hollowTooth(), [{ x: 0, z: 0, yaw: 0 }], 10);
    const modern = [
      estate(newChurch(), [{ x: -0.036, z: 0.012, yaw: 0 }], 10),
      estate(newBelfry(), [{ x: 0.03, z: 0.008, yaw: 0 }], 10),
    ];
    const offices = [6, 8].map((floors, k) =>
      estate(
        officeBlock(k + 1, floors),
        OFFICES.filter((_, i) => i % 2 === k),
        10
      )
    );
    await stage.breathe();
    [3, 14].forEach((seed, k) => {
      const geometry = shell({
        seed,
        bays: 6,
        deep: 4,
        floors: 5,
        wall: 0x857a68,
        loss: 0.42,
      });
      only(
        new Quarter(
          stage,
          geometry,
          GUTTED.filter((_, i) => i % 2 === k)
        ).mesh,
        9
      );
    });
    await stage.breathe();

    const props = (
      geometry: BufferGeometry,
      sites: Site[],
      ...at: number[]
    ) => {
      const mesh = new Convoy(stage, geometry, sites.length, { frost: 0 });
      mesh.begin();
      for (const { x, y = 0, z, yaw, size = 1 } of sites)
        mesh.put(x, y, z, yaw, 0, 0, size);
      mesh.end();
      only(mesh.mesh, ...at);
      return mesh;
    };
    props(pavement(), KERBS, 2, 7, 9);
    props(lantern(), POSTS, 2, 7, 9);
    props(shelterDoor(), [{ ...DOOR, yaw: Math.PI / 2 }], 2);
    props(hoseReel(), HOSES, 7);
    props(remnant(), [WALL], 9);
    props(tram(), [{ x: -0.004, z: -0.034, yaw: 0.12 }], 9);
    [2, 7].forEach((seed, k) =>
      props(
        rubble(seed),
        HEAPS.filter((_, i) => i % 2 === k),
        9
      )
    );
    props(birch(1), TREES, 10);
    props(lantern(), LAMPPOSTS, 10);
    props(bench(), BENCHES, 10);
    props(cellar(), [{ x: 0, z: 0, yaw: 0 }], 8);
    await stage.breathe();

    const movers = <T extends Record<string, [BufferGeometry, number]>>(
      list: T
    ) =>
      Object.fromEntries(
        Object.entries(list).map(([key, [geometry, count]]) => [
          key,
          new Convoy(stage, geometry, count, { frost: 0 }),
        ])
      ) as unknown as Record<keyof T, Convoy>;
    const things = movers({
      mount: [gunMount(), 4],
      barrels: [gunBarrels(), 4],
      lamp: [bulb(), 1],
      cart: [handcart(), 2],
      bike: [bicycle(), 2],
      bag: [suitcase(), 24],
      dark: [suitcase(0x33302e), 16],
      cookie: [cookie(), 1],
      stick: [firestick(), 170],
      chute: [chute(), 3],
      nozzle: [nozzle(), 3],
    });
    await stage.breathe();
    const crowd = (geometry: BufferGeometry, count: number) => {
      const made = new Crowd(stage, geometry, count);
      made.uniforms.uFrost.value = 0;
      return made;
    };
    const people = (dresses: Dress[], count: number) =>
      dresses.map((dress) => crowd(figure(dress), count));
    const women = people(WOMEN, 12);
    const men = people(MEN, 12);
    const crew = crowd(figure(CREW), 16);
    const reach = crowd(figure({ ...CREW, hug: true }), 8);
    await stage.breathe();
    const writer = crowd(figure({ ...WOMEN[1]!, hug: true }), 1);
    const benches = [...WOMEN, ...MEN].map((dress) => crowd(seated(dress), 12));
    const today = people(TODAY_DRESS, 6);
    const rider = crowd(seated(TODAY_DRESS[2]!), 2);
    const crowds = [
      ...women,
      ...men,
      crew,
      reach,
      writer,
      ...benches,
      ...today,
      rider,
    ];
    await stage.breathe();
    const clean = new Flight(stage, lancaster(), 26);
    const loaded = new Flight(stage, lancaster({ open: true }), 1);
    const wheels = new Flight(stage, lancaster({ gear: true }), 6);
    const flights = [clean, loaded, wheels];
    const chalk = new Chalk(stage, "Wir leben", 0.0036, 0.0009);
    only(chalk.mesh, 9);
    const face: Triple = [Math.sin(WALL.yaw), 0, Math.cos(WALL.yaw)];
    const side: Triple = [Math.cos(WALL.yaw), 0, -Math.sin(WALL.yaw)];
    chalk.mesh.position.set(
      WALL.x + face[0] * 0.00023 - side[0] * 0.0009,
      0.00158,
      WALL.z + face[2] * 0.00023 - side[2] * 0.0009
    );
    chalk.mesh.rotation.y = WALL.yaw;
    await stage.breathe();

    const plumes = (list: Plume[], soot: number, ...at: number[]) => {
      const made = new Plumes(env, stage.lens, list, soot);
      stage.after.add(made.mesh);
      return { made, at };
    };
    const columns = [
      plumes(CITY_SMOKE, 0x241a16, 3),
      plumes(STREET_SMOKE, 0x2a1d17, 7),
      plumes(ASH_SMOKE, 0x4a4540, 9),
    ];
    runway(fx);
    battery(fx);
    barrage(fx);
    wounded(fx);
    inferno(fx);
    falling(fx);
    const chalkEnd = ASHES + 5.2;

    const shine = (i: number, x: number, y: number, z: number, power: number) =>
      LAMPS.uLamps.value[i]!.set(x, y, z, power);
    const pool = (i: number, x: number, z: number, r: number, power: number) =>
      deck.uniforms.uPools.value[i]!.set(x, z, r, power);
    const spark = (
      at: Triple,
      size: number,
      tint: Triple,
      power: number,
      long = size * 0.4
    ) =>
      streaks.put(
        [at[0], at[1] - long, at[2]],
        [at[0], at[1] + long, at[2]],
        size,
        tint,
        power
      );

    let last = -1;
    return (t: number) => {
      const index = shotIndex(shots, t);
      const shot = shots[index]!;
      env.uTime.value = t;
      if (index !== last) {
        last = index;
        const shown = new Set(sets[index]);
        for (const set of sets)
          for (const mesh of set) mesh.visible = shown.has(mesh);
        stage.mood(MOODS[index]!, 0.05);
        Quarter.frost.value = 0;
        Quarter.ember.value = 0;
        const above = index === 1 || (index > 3 && index < 7);
        deck.uniforms.uBase.value = above ? 0 : CLOUDS;
        deck.uniforms.uTall.value = above ? 0.16 : 0.14;
        for (const { uniforms } of estates) {
          uniforms.uFire.value = 0;
          uniforms.uLit.value = 0;
          uniforms.uSoot.value = 0;
          uniforms.uBlue.value = 0.04;
        }
        for (const { uniforms } of [...homes, back]) {
          uniforms.uFire.value = index === 7 ? 0.5 : 0;
          uniforms.uSoot.value = index === 7 ? 0.35 : index === 9 ? 1 : 0;
        }
        church.uniforms.uFire.value = index === 7 ? 0.95 : 0;
        church.uniforms.uSoot.value = index === 9 ? 0.9 : 0;
        homes.forEach((home, k) =>
          STREET_PLOTS.filter((_, i) => i % 4 === k).forEach((plot, i) =>
            home.set(
              i,
              index === 9 && RAZED.has(plot) ? { ...plot, size: 0.00001 } : plot
            )
          )
        );
        for (const { uniforms } of town) uniforms.uFire.value = 0.1;
        watch.uniforms.uLit.value = 0.5;
        for (const { uniforms } of offices) uniforms.uLit.value = 0.55;
        tooth.uniforms.uLit.value = 1;
        ash.set(
          index === 9 ? 0.8 : 0,
          0.03,
          [0.0005, -0.0004, 0.0003],
          0.000011
        );
        ash.uniforms.uGlow.value = 0.45;
      }
      streaks.begin();
      beams.begin();
      deck.clear();
      for (const glint of LAMPS.uLamps.value) glint.w = 0;
      for (const item of crowds) item.begin();
      for (const item of Object.values(things)) item.begin();
      for (const item of flights) item.begin();
      for (const { made, at } of columns)
        made.update(t, at.includes(index) ? 1 : 0);
      let shake = 0;
      env.uBurstLight.value.setRGB(0, 0, 0);
      const flicker =
        0.86 + 0.14 * Math.sin(t * 11.3) * Math.sin(t * 7.1 + 1.3);

      if (index === 0) {
        const [x, y, z] = takeoff(t);
        const climb = Math.max(0, t - LIFT);
        wheels.put(x, y, z, 0, 0.022 * Math.min(climb, 3) * 1.6, 0);
        exhaust(x, y, z, 0.9);
        wheels.put(0.0035, 0.0039, -0.33, 0.35, 0.09);
        for (let i = 0; i < 3; i++)
          wheels.put(
            -0.066,
            0.0039,
            -0.055 - i * 0.046 - 0.0035 * t,
            Math.PI,
            0.09
          );
        for (let i = -9; i < 9; i++)
          for (const hand of [-1, 1]) {
            const lz = i * EDGE.every;
            spark([hand * EDGE.x, 0.00045, lz], 0.00022, [1, 0.66, 0.3], 7);
          }
        CREWMEN.forEach(([px, pz, yaw, up], i) =>
          (up ? reach : crew).put(px, 0, pz, yaw + 0.25 * ramp(3.5, 6, t), {
            stoop: up ? -0.12 : 0.02,
            swing: 0.02 + 0.02 * Math.sin(t + i),
          })
        );
        hold(
          shot,
          t,
          [0.0292, 0.0016, 0.0795 - 0.0004 * t],
          [
            0.006 * (1 - ramp(3, 6, t)),
            0.0035 + (y - 0.002) * ramp(1.5, 5, t),
            z + 0.004,
          ]
        );
        shake = 0.0016 * ramp(3.6, 5.6, t);
      } else if (index === 1) {
        const s = t - DECK;
        const run = CRUISE * s;
        STREAM.forEach(([x, y, z], i) =>
          clean.put(
            x + 0.0006 * Math.sin(t * 0.5 + i * 2),
            LOW + y + 0.0008 * Math.sin(t * 0.7 + i),
            z + run,
            0.01 * Math.sin(i),
            0.012,
            0.035 * Math.sin(t * 0.6 + i * 1.7)
          )
        );
        exhaust(0, LOW, run, 0.7);
        hold(
          shot,
          t,
          [
            -0.047 + 0.0022 * s,
            LOW + 0.0045 + 0.0016 * s,
            run + 0.043 - 0.0075 * s,
          ],
          [0.004, LOW - 0.003, run + 0.001 - 0.0022 * s]
        );
        follow(shot, t, [0, LOW - 0.001, run]);
      } else if (index === 2) {
        FAMILIES.forEach(([arrive, angle, kind, bag, pace], i) => {
          const left = Math.max(-0.0002, pace * (arrive - t));
          if (left <= 0) return;
          const bend = 0.12 * Math.sin(i * 2.3);
          const x = DOOR.x + 0.0007 + Math.cos(angle) * left;
          const z = DOOR.z + Math.sin(angle) * left;
          const yaw = Math.atan2(-Math.cos(angle), -Math.sin(angle)) + bend;
          const child = kind === 4;
          const wear = child ? women[1]! : [...women, ...men][kind]!;
          wear.put(x, 0, z, yaw, {
            walked: 0.03 - left + i * 0.0004,
            swing: 0.5,
            stoop: 0.12,
            size: child ? 0.64 : 1,
          });
          if (bag)
            (i % 2 ? things.bag : things.dark).put(
              x + 0.00033 * Math.cos(yaw),
              0.00028,
              z - 0.00033 * Math.sin(yaw),
              yaw,
              0.08 * Math.sin(t * 7 + i)
            );
        });
        crew.put(DOOR.x + 0.0016, 0, DOOR.z - 0.0026, 1.9, { swing: 0.02 });
        shine(0, DOOR.x + 0.0012, 0.0021, DOOR.z, 2.2e-6);
        env.uBurstPos.value.set(0.12, 0.42, 0.3);
        env.uBurstLight.value.setRGB(0.017, 0.022, 0.031);
        SEARCH.slice(0, 6).forEach((lamp, i) => searchlight(lamp, t, i));
        shot.eye = [
          [STREET, -0.0024, 0.00155, 0.0262],
          [TOWER, -0.0036, 0.00175, 0.0215],
        ];
        shot.look = [
          [STREET, -0.0082, 0.0032, 0],
          [STREET + 3, -0.0078, 0.0046, 0],
          [TOWER, -0.0052, 0.0108, 0],
        ];
        shot.follow = [
          [STREET, -0.0096, 0.0028, 0],
          [TOWER, -0.0066, 0.009, 0],
        ];
        for (let i = 0; i < 5; i++) {
          const beat = STREET + 1.7 + i * 0.9 + 0.3 * noise(i);
          pool(8, -0.5 + i * 0.3, -2 - 0.3 * i, 0.3, 0);
          if (t > beat && t < beat + 0.5)
            pool(
              8,
              -0.5 + i * 0.3,
              -2 - 0.3 * i,
              0.25,
              0.9 * Math.exp(-(t - beat) * 9)
            );
        }
      } else if (index === 3) {
        const s = t - TOWER;
        CORNERS.forEach(([x, y, z], i) => {
          const fired = SALVOES.filter(([at, k]) => k === i && at <= t).at(-1);
          const age = fired ? t - fired[0] : 9;
          const kick = 0.0011 * Math.exp(-age * 5) * (1 - Math.exp(-age * 60));
          const yaw = AIM.yaw + (i ? 0.2 * i : 0.05 * Math.sin(s * 0.5));
          things.mount.put(x, y, z, yaw);
          things.barrels.put(
            x - Math.sin(yaw) * Math.cos(AIM.up) * kick,
            y + TRUNNION * M - Math.sin(AIM.up) * kick,
            z - Math.cos(yaw) * Math.cos(AIM.up) * kick,
            yaw,
            AIM.up
          );
        });
        GUNNERS.forEach(([dx, dz, yaw, up, drift], i) => {
          const walk = drift * Math.max(0, Math.min(s, 1.8));
          (up ? reach : crew).put(
            GUN[0] + dx * M + Math.sin(yaw) * walk,
            GUN[1],
            GUN[2] + dz * M + Math.cos(yaw) * walk,
            yaw,
            {
              walked: walk,
              swing: drift && s < 1.8 ? 0.4 : 0.03,
              stoop: 0.1 + 0.1 * noise(i),
            }
          );
          if (up)
            things.stick.put(
              GUN[0] + dx * M + Math.sin(yaw) * 0.00045,
              GUN[1] + 0.00115,
              GUN[2] + dz * M + Math.cos(yaw) * 0.00045,
              yaw + 1.2,
              0.3,
              0,
              1.15
            );
        });
        SEARCH.slice(6).forEach((lamp, i) => searchlight(lamp, t, i));
        let flash = 0;
        for (const [at, k] of SALVOES) {
          const age = t - at;
          if (age < 0) continue;
          const burst = Math.exp(-age / 0.09);
          flash += burst * (k ? 0.35 : 1);
          if (!k) {
            shine(0, 0.031, GUN[1] + 0.0085, 0.028, 0.0005 * burst);
            shake += 0.0085 * Math.exp(-age * 4.5);
          } else shake += 0.002 * Math.exp(-age * 5);
          pool(9 + (k % 3), 0.35 * k - 0.1, 0.6 + 0.2 * k, 0.5, 0.55 * burst);
        }
        for (let i = 0; i < 9; i++) {
          const at = TOWER + 0.2 + i * 0.61 + 0.4 * noise(i * 3);
          if (t > at)
            spark(
              [0.9 + 0.7 * noise(i * 5), 0.025, 0.4 + 1.1 * noise(i * 7)],
              0.012,
              [1, 0.72, 0.42],
              5 * Math.exp(-(t - at) / 0.06)
            );
        }
        shine(1, 0.024, GUN[1] + 0.003, 0.0205, 5e-6);
        env.uBurstPos.value.set(0.05, 0.12, 0.05);
        env.uBurstLight.value.setRGB(
          0.05 * flash,
          0.034 * flash,
          0.018 * flash
        );
        fires(0.55);
      } else if (index === 4) {
        const s = t - RAID;
        const run = CRUISE * s;
        PACK.forEach(([x, y, z], i) =>
          clean.put(
            x + 0.001 * Math.sin(t * 0.6 + i * 2),
            0.46 + y + 0.0012 * Math.sin(t * 0.8 + i),
            z + run,
            0.02 * Math.sin(i * 3),
            0.012,
            0.05 * Math.sin(t * 0.7 + i * 1.7)
          )
        );
        exhaust(0, 0.46, run, 1);
        city(0, t);
        markers(t);
        hold(
          shot,
          t,
          [0.034 - 0.0028 * s, 0.4865 + 0.0008 * s, run - 0.062 + 0.0016 * s],
          [-0.016, 0.437 + 0.0006 * s, run + 0.07]
        );
        follow(shot, t, [-0.004, 0.448, run + 0.04]);
        for (const [at, x, y, z, size] of FLAK)
          if (t > at) {
            const near = Math.hypot(x - 0.02, y - 0.48, z - run + 0.06);
            shake += (0.00016 * size * Math.exp(-(t - at) * 5)) / near;
          }
        shake = Math.min(0.006, shake) + 0.0005;
      } else if (index === 5) {
        const s = t - BAY;
        const run = CRUISE * s;
        const lift = 0.0016 * ramp(DROP, DROP + 1.6, t);
        loaded.put(0, 0.46 + lift, run, 0, 0.012, 0.01 * Math.sin(t));
        exhaust(0, 0.46 + lift, run, 1);
        PACK.slice(1, 7).forEach(([x, y, z]) =>
          clean.put(x * 1.6 - 0.05, 0.47 + y, z + run - 0.05, 0, 0.012, 0)
        );
        const age = Math.max(0, t - DROP);
        const fall = 0.5 * G * age * age;
        things.cookie.put(
          0,
          0.46 - 0.00142 - fall,
          run + 0.0004 - 0.0005 * age * age,
          0,
          0.05 * age
        );
        for (let i = 0; i < 150; i++) {
          const at = STICKS + Math.floor(i / 15) * 0.13;
          const a = Math.max(0, t - at - 0.02 * noise(i * 3));
          const row = Math.floor(i / 15);
          const spread = a > 0 ? 0.0011 * a : 0;
          things.stick.put(
            (((i % 5) - 2) * 0.19 + 0.05 * noise(i)) * M +
              (noise(i * 5) - 0.5) * 2 * spread,
            0.46 -
              0.00135 +
              lift * (a > 0 ? 0 : 1) -
              Math.floor((i % 15) / 5) * 0.1 * M -
              0.5 * G * a * a * (0.92 + 0.12 * noise(i * 7)),
            run +
              (row < 5 ? 3.9 - row * 0.62 : -1.6 - (row - 5) * 0.62) * M -
              0.0011 * a * a +
              (noise(i * 11) - 0.5) * 2 * spread,
            a * (noise(i * 13) - 0.5) * 5,
            a * (noise(i * 17) - 0.5) * 6
          );
        }
        city(0.95, t);
        for (const [i, [fx0, fz, r, power]] of UNDER.entries())
          deck.uniforms.uFires.value[i]!.set(fx0, fz, r, power);
        env.uBurstPos.value.set(0.05, 0.2, run + 0.12);
        env.uBurstLight.value.setRGB(0.011, 0.0052, 0.002);
        const drop = ramp(DROP + 0.1, DROP + 2.4, t);
        hold(
          shot,
          t,
          [
            0.0205 + 0.001 * drop,
            0.4632 + 0.001 * drop,
            run + 0.0165 - 0.0035 * s,
          ],
          [
            -0.001,
            0.4573 - 0.9 * fall * drop - 0.001 * drop,
            run + 0.0008 - 0.0012 * drop,
          ]
        );
        shake = 0.0009;
      } else if (index === 6) {
        const [x, y, z] = sink(t);
        const s = Math.max(0, t - HIT - 0.35);
        clean.put(x, y, z, 0.03 * s, 0.012 - 0.05 * s, 0.075 * s);
        exhaust(x, y, z, 0.6);
        PACK.slice(1, 9).forEach(([px, py, pz]) =>
          clean.put(
            px * 1.4,
            0.3 + py,
            pz + CRUISE * (t - HURT) - 0.2,
            0,
            0.012,
            0
          )
        );
        BAIL.forEach((at, i) => {
          const age = t - at;
          if (age < 0) return;
          const [bx, by, bz] = sink(at);
          const slow = (1 - Math.exp(-2.6 * age)) / 2.6;
          const open = 0.12 + 0.88 * ramp(0.25, 1.1, age);
          things.chute.put(
            bx + 0.0014 * (i - 1) * slow + 0.0012 * age,
            by - 0.003 - 0.0052 * age - 0.004 * slow,
            bz + CRUISE * 0.8 * slow,
            i * 1.3,
            0.2 * Math.sin(age * 1.7 + i) * Math.exp(-age * 0.25),
            0.14 * Math.sin(age * 1.3 + i * 2),
            open
          );
        });
        const run = CRUISE * (t - HURT);
        if (t > HIT) {
          env.uBurstPos.value.set(x - 0.0035, y + 0.003, z - 0.004);
          env.uBurstLight.value.setRGB(
            0.009 * flicker,
            0.0044 * flicker,
            0.0015 * flicker
          );
        }
        city(0.55, t);
        const late = t - HURT;
        hold(
          shot,
          t,
          [
            0.043 - 0.002 * late,
            0.2085 - 0.0088 * ramp(1, 5.5, late) - 0.01 * ramp(2, 5.5, late),
            run - 0.052 - 0.0125 * Math.max(0, late - 1.2),
          ],
          [
            x * 0.8,
            y - 0.0025 + 0.002 * ramp(1, 4, late),
            z - 0.006 * ramp(1.8, 4, late),
          ]
        );
        follow(shot, t, [x, y, z]);
        shake =
          0.0006 + 0.004 * Math.exp(-Math.abs(t - HIT) * 6) * (t > HIT ? 1 : 0);
      } else if (index === 7) {
        const s = t - SNAP;
        const lean = s > 0 ? Math.min(2.6, 0.045 * s + 0.34 * s ** 2.4) : 0;
        const gone = Math.max(0, s - 1.05);
        helm.set(
          0,
          {
            x: -0.004 * gone,
            y: SPIRE * M - 0.5 * G * 0.9 * gone * gone,
            z: CHURCH,
            yaw: 0,
          },
          lean,
          -Math.PI / 2 + 0.35
        );
        BLAZING.forEach(([x, z, r, p], i) =>
          deck.uniforms.uFires.value[i]!.set(x, z, r, p)
        );
        FIREMEN.forEach(([x, z, yaw, kind], i) => {
          const sway = 0.03 * Math.sin(t * 1.3 + i * 2);
          (kind ? reach : crew).put(x, 0, z, yaw + sway * 0.5, {
            stoop: kind ? 0.12 : 0.08,
            swing: 0.03,
          });
        });
        JETS.forEach(({ from, aim }, i) => {
          jet(from, aim, t, i);
          const yaw = Math.atan2(aim[0], aim[2]);
          things.nozzle.put(
            from[0],
            from[1],
            from[2],
            yaw,
            Math.atan2(aim[1], Math.hypot(aim[0], aim[2])) +
              0.02 * Math.sin(t * 2 + i)
          );
        });
        for (let i = 0; i < 6; i++) {
          const run = 0.0021 * (t - BLAZE);
          const x = [-0.0052, -0.0044, 0.0066, 0.0074, 0.0061, -0.0049][i]!;
          const z = [0.012, 0.0112, -0.004, -0.0046, -0.0055, 0.0136][i]! + run;
          (i % 3 === 0 ? men[0]! : women[i % 2]!).put(
            x,
            0,
            z,
            0.06 * Math.sin(i),
            {
              walked: run + i * 0.0005,
              swing: 0.52,
              stoop: 0.2,
              size: i === 1 || i === 4 ? 0.66 : 1,
            }
          );
        }
        shine(0, -0.0115, 0.0075, 0.024, 3e-5 * flicker);
        shine(1, 0.0115, 0.0085, 0.004, 3.4e-5 * (1.7 - flicker));
        shine(2, -0.0115, 0.009, -0.03, 4.6e-5 * flicker);
        shine(3, 0.004, 0.012, -0.085, 0.00012 * flicker);
        env.uBurstPos.value.set(0, 0.05, -0.14);
        env.uBurstLight.value.setRGB(
          0.016 * flicker,
          0.0068 * flicker,
          0.0022 * flicker
        );
        if (s > 2.4) shake = 0.0026 * Math.exp(-(s - 2.4) * 1.6);
      } else if (index === 8) {
        let swing = 0.05 * Math.sin((t - REFUGE) * 3.1);
        let dim = 1;
        for (const at of THUDS) {
          const age = t - at;
          if (age < 0) continue;
          swing += 0.3 * Math.exp(-age * 0.5) * Math.sin(age * 3.6);
          shake += 0.007 * Math.exp(-age * 4.2);
          dim *=
            1 -
            0.8 * Math.exp(-age * 5) * (Math.sin(age * 41) > -0.2 ? 1 : 0.2);
        }
        const lx = 0.72 * Math.sin(swing) * M;
        const ly = (2.5 - 0.72 * Math.cos(swing)) * M;
        things.lamp.put(0, 0.0025, 0.0005, 0, 0, swing);
        shine(0, lx, ly, 0.0005, 4.6e-6 * dim);
        spark([lx, ly, 0.0005], 0.00011, [1, 0.74, 0.42], 5 * dim);
        SHELTER.forEach(([x, z, yaw, wear, size], i) => {
          let duck = 0;
          for (const at of THUDS)
            if (t > at)
              duck +=
                0.2 *
                ramp(0, 0.16, t - at) *
                Math.exp(-(t - at - 0.16) * 1.5) *
                (0.6 + 0.6 * noise(i));
          benches[wear]!.put(x, 0.00046 * (size < 1 ? 1.02 : 1), z, yaw, {
            pitch: 0.05 + 0.08 * noise(i * 3) + duck,
            roll: size < 1 ? 0.16 : 0.03 * Math.sin(i),
            size,
          });
        });
        BAGGAGE.forEach(([x, z, yaw], i) =>
          (i % 2 ? things.bag : things.dark).put(x, 0, z, yaw)
        );
      } else if (index === 9) {
        const s = t - ASHES;
        for (const { x, z, pace, group, cart } of TREKS) {
          const run = pace * s;
          if (cart) things.cart.put(x, 0, z + run - 0.0004, 0);
          group.forEach(([dx, dz, wear, size, bag], i) => {
            [...women, ...men][wear]!.put(x + dx * M, 0, z + dz * M + run, 0, {
              walked: run + i * 0.0006,
              swing: 0.3,
              stoop: 0.14 + (cart && i === 0 ? 0.08 : 0),
              size,
            });
            if (bag)
              (i % 2 ? things.bag : things.dark).put(
                x + (dx + 0.34) * M,
                0.00028,
                z + dz * M + run,
                0,
                0.06 * Math.sin(t * 5 + i)
              );
          });
        }
        const drawn = ramp(ASHES + 0.9, chalkEnd, t);
        const line = (ASHES + 0.9 - t) / (ASHES + 0.9 - chalkEnd);
        const sweep = Math.max(0, Math.min(1, line));
        chalk.show.value = 0.02 + 0.9 * sweep;
        const step = 0.0009 * ramp(chalkEnd + 0.1, chalkEnd + 1.3, t);
        const along = (-1.5 + 3.05 * sweep) * M * 0.92 - 0.0009 + 0.0003 + step;
        const off = 0.00068 + 0.0002 * ramp(chalkEnd, chalkEnd + 1, t);
        (drawn < 1 ? writer : women[1]!).put(
          WALL.x + face[0] * off + side[0] * along,
          0,
          WALL.z + face[2] * off + side[2] * along,
          WALL.yaw + Math.PI + 0.18,
          {
            walked: along,
            swing: 0.05,
            stoop: 0.02 * Math.sin(t * 5.3),
          }
        );
        const turnTo = ramp(ASHES + 1.5, ASHES + 5, t);
        hold(
          shot,
          t,
          [
            0.0046 + 0.0036 * ramp(0.6, 6.4, s),
            0.00155,
            0.0142 - 0.0052 * ramp(0.6, 6.4, s),
          ],
          [
            0.0028 + 0.0092 * turnTo,
            0.0022 - 0.0006 * turnTo,
            -0.004 + 0.0092 * turnTo,
          ]
        );
        follow(shot, t, [
          0.0028 + 0.0092 * turnTo,
          0.0022 - 0.0007 * turnTo,
          -0.004 + 0.0092 * turnTo,
        ]);
      } else {
        const s = t - TODAY;
        WALKERS.forEach(([x, z, yaw, size, pace, wear], i) => {
          const run = pace * s;
          today[wear]!.put(
            x + Math.sin(yaw) * run,
            0,
            z + Math.cos(yaw) * run,
            yaw,
            { walked: run + i * 0.0004, swing: pace ? 0.36 : 0.02, size }
          );
        });
        [
          [0.0105, 0.071, -Math.PI / 2 - 0.12, 0.0036, 0.05],
          [-0.034, 0.047, Math.PI / 2, 0.0032, 0],
        ].forEach(([x, z, yaw, pace]) => {
          const run = pace! * s;
          const px =
            x! + 0.022 * (pace! > 0.0034 ? 1 : 0) + Math.sin(yaw!) * run;
          const pz = z! + Math.cos(yaw!) * run;
          things.bike.put(px, 0, pz, yaw!);
          rider.put(
            px - Math.sin(yaw!) * 0.00022,
            0.00092,
            pz - Math.cos(yaw!) * 0.00022,
            yaw!,
            { pitch: 0.12 }
          );
          spark(
            [
              px + Math.sin(yaw!) * 0.0006,
              0.0009,
              pz + Math.cos(yaw!) * 0.0006,
            ],
            0.00006,
            [1, 0.95, 0.85],
            4
          );
        });
        LAMPPOSTS.forEach(({ x, z }, i) => {
          spark([x, 0.00468, z], 0.00026, [1, 0.72, 0.4], 6);
          if (i < 4) shine(i, x, 0.0044, z, 4e-5);
        });
        const dusk = ramp(TODAY, TODAY + 7, t);
        for (const { uniforms } of modern)
          uniforms.uBlue.value = 0.26 + 0.34 * dusk;
      }

      for (const item of crowds) item.end();
      for (const item of Object.values(things)) item.end();
      for (const item of flights) item.end();
      streaks.end();
      beams.end();
      const [sx, sz, wide, sy = 0] = shade(index, t);
      stage.shadow(sx, sz, wide, sy);
      frameShot(stage.camera, shot, t, shake);
      const eye = stage.camera.position;
      if (index === 0) field.update(eye.x, eye.z);
      snow.update(eye.x, eye.z);
      deck.update(eye.x, eye.z);
      stars.update(t, STARS[index]!);
      ash.update(t);
      fx.update(t);
      stage.exposure = EXPOSURE[index]!;
      stage.saturation = index === 9 ? 0.86 : 1.14;
      stage.vignette = index > 1 && index < 9 ? 0.3 : 0.22;
      stage.bloom = index > 1 && index < 8 ? 0.05 : 0.035;
      stage.flash = 0;
    };

    function exhaust(x: number, y: number, z: number, power: number) {
      for (const [ex, ey] of [
        [-3.55, -0.42],
        [3.55, -0.42],
        [-7.35, 0.12],
        [7.35, 0.12],
      ] as const)
        for (const hand of [-1, 1])
          streaks.put(
            [x + (ex + hand * 0.56) * M, y + (ey + 0.05) * M, z + 0.0012],
            [x + (ex + hand * 0.5) * M, y + (ey + 0.12) * M, z + 0.0033],
            0.00009,
            [1, 0.42, 0.16],
            0.9 * power
          );
    }

    function searchlight(
      [x, z, tx, tz, sweep, rate]: Lamp,
      t: number,
      i: number
    ) {
      const a = Math.sin(t * rate + i * 1.9);
      const b = Math.cos(t * rate * 0.7 + i * 2.7);
      const px = tx + sweep * a;
      const pz = tz + sweep * b;
      beams.put([x, 0.004, z], [px, CLOUDS - 0.02, pz], [0.0022, 0.03], 0.16);
      pool(i, px, pz, 0.085, 1.15);
    }

    function jet(from: Triple, aim: Triple, t: number, k: number) {
      const at = (u: number): Triple => {
        const push = 1 + 0.012 * Math.sin(t * 9 - u * 7 + k * 2);
        return [
          from[0] + aim[0] * u * push,
          from[1] + aim[1] * u * push - 0.5 * G * u * u,
          from[2] + aim[2] * u * push,
        ];
      };
      for (let i = 0; i < 22; i++) {
        const u = 0.05 + i * 0.056;
        const lump = 0.7 + 0.6 * noise(Math.floor(i * 1.7 - t * 21) + k * 40);
        streaks.put(
          at(u),
          at(u + 0.075),
          0.00005 + 0.00021 * u,
          [1, 0.8, 0.6],
          (0.62 - 0.3 * u) * lump
        );
      }
    }

    function fires(power: number) {
      FIRES.forEach(([x, z, r, p], i) =>
        deck.uniforms.uFires.value[i]!.set(x, z, r, p * power)
      );
    }

    function city(near: number, t: number) {
      FIRES_BELOW.forEach(([x, z, r, p], i) =>
        deck.uniforms.uFires.value[i]!.set(x, z - near, r, p * 0.8)
      );
      POOLS.forEach(([x, z, sweep, rate], i) =>
        pool(
          i,
          x + sweep * Math.sin(t * rate + i * 2),
          z - near + sweep * Math.cos(t * rate * 0.8 + i),
          0.1 + 0.02 * (i % 3),
          0.72 + 0.2 * Math.sin(i * 5)
        )
      );
      BLOWS.forEach(([at, x, z, r], i) => {
        const age = t - at;
        if (age > 0 && age < 0.9)
          pool(9 + (i % 3), x, z - near, r, 1.5 * Math.exp(-age / 0.16));
      });
    }

    function markers(t: number) {
      FLARES.forEach(([at, x, y, z, green], i) => {
        const age = t - at;
        if (age < 0) return;
        const power = ramp(0, 0.5, age) * (0.9 + 0.1 * Math.sin(t * 23 + i));
        const py = y - 0.007 * age;
        const tint: Triple = green ? [0.2, 1, 0.4] : [1, 0.16, 0.08];
        for (let k = 0; k < 7; k++) {
          const dx = 0.012 * (noise(i * 7 + k) - 0.5);
          const dz = 0.012 * (noise(i * 11 + k) - 0.5);
          spark(
            [x + dx, py - k * 0.0045 - 0.002 * noise(k + i), z + dz],
            0.0019,
            tint,
            5 * power,
            0.0017
          );
        }
        spark([x, py - 0.004, z], 0.0045, tint, 0.3 * power, 0.022);
        const spot = green
          ? deck.uniforms.uGreen.value[i % 4]
          : deck.uniforms.uRed.value[i % 6];
        spot!.set(
          x,
          Math.max(0.07, py - 0.2),
          z,
          (green ? 0.0044 : 0.0068) * power
        );
      });
    }
  },
};

type Lamp = readonly [
  x: number,
  z: number,
  tx: number,
  tz: number,
  sweep: number,
  rate: number,
];

const SEARCH: Lamp[] = [
  [-0.12, -0.5, -0.36, -1.5, 0.12, 0.5],
  [0.06, -0.62, 0.1, -1.75, 0.16, 0.42],
  [0.18, -0.55, -0.1, -1.35, 0.14, 0.36],
  [-0.28, -0.9, -0.62, -2.3, 0.2, 0.4],
  [0.02, -0.95, -0.22, -2.6, 0.2, 0.46],
  [0.34, -1.1, 0.35, -2.7, 0.22, 0.38],
  [0.42, 0.3, 0.7, 0.95, 0.12, 0.44],
  [0.24, 0.55, 0.5, 1.4, 0.16, 0.38],
  [0.6, 0.72, 1.15, 1.2, 0.18, 0.5],
  [0.9, 0.42, 1.6, 0.9, 0.2, 0.36],
  [0.5, 1.1, 0.8, 2.1, 0.22, 0.42],
  [1.1, 1, 1.9, 1.8, 0.2, 0.46],
];

const STARS = [0.35, 0.6, 0.5, 0.4, 1, 1, 1, 0, 0, 0, 0.25];

const FIRES: [x: number, z: number, r: number, power: number][] = [
  [1.2, 1.4, 0.9, 0.9],
  [-0.4, -2.4, 1.1, 0.8],
  [0.8, -1.4, 0.8, 0.5],
  [2.2, 0.6, 1, 0.6],
  [0.2, 2.4, 1.1, 0.6],
];

const BLAZING: [x: number, z: number, r: number, power: number][] = [
  [0.05, -1.7, 1.1, 2],
  [-0.9, -2.2, 1.1, 1.3],
  [1, -2.1, 1.1, 1.3],
  [0, -0.8, 0.7, 1],
];

const FIRES_BELOW: [x: number, z: number, r: number, power: number][] = [
  [-0.5, 1.5, 0.75, 0.95],
  [0.75, 2.1, 0.95, 0.8],
  [-0.15, 2.9, 1.1, 0.9],
  [-1.5, 2.6, 0.9, 0.6],
  [0.15, 0.7, 0.55, 0.5],
];

const UNDER: [x: number, z: number, r: number, power: number][] = [
  [-0.55, 0.05, 0.6, 0.8],
  [-1.5, -0.2, 0.9, 0.85],
  [-0.2, 0.5, 0.6, 0.7],
  [-2.6, 0.2, 1.1, 0.7],
  [0.3, 0.1, 0.4, 0.4],
];

const POOLS: [x: number, z: number, sweep: number, rate: number][] = [
  [-0.34, 0.55, 0.1, 0.5],
  [0.32, 0.8, 0.12, 0.4],
  [-0.02, 1.2, 0.14, 0.45],
  [0.62, 1.35, 0.12, 0.5],
  [-0.75, 1.3, 0.14, 0.42],
  [-0.35, 1.9, 0.16, 0.36],
  [0.3, 2.2, 0.16, 0.4],
  [1.1, 1.9, 0.14, 0.38],
  [-1.1, 2.2, 0.16, 0.44],
];

const BLOWS: [at: number, x: number, z: number, r: number][] = [
  [RAID + 0.9, 0.2, 1.6, 0.3],
  [RAID + 1.8, -0.5, 1.9, 0.36],
  [RAID + 2.6, 0.7, 2.2, 0.32],
  [RAID + 3.3, -0.1, 1.4, 0.34],
  [RAID + 4.4, -0.8, 2.4, 0.4],
  [RAID + 5.1, 0.35, 1.9, 0.36],
  [RAID + 6.3, -0.3, 2.3, 0.4],
  [RAID + 6.9, 0.5, 1.5, 0.3],
  [BAY + 1.5, 0.3, 1.3, 0.3],
  [BAY + 2.9, -0.2, 0.9, 0.3],
  [BAY + 3.9, 0.15, 0.55, 0.3],
  [HURT + 1.2, 0.2, 1.1, 0.3],
  [HURT + 2.3, -0.4, 1.4, 0.34],
  [HURT + 3.8, 0.1, 1.2, 0.3],
];

const FLARES: [at: number, x: number, y: number, z: number, green?: 1][] = [
  [RAID - 6, 0.12, 0.42, 0.75],
  [RAID - 4, -0.2, 0.43, 0.95, 1],
  [RAID - 3, -0.06, 0.45, 1.25],
  [RAID + 0.6, 0.05, 0.47, 0.6, 1],
  [RAID + 1.6, 0.3, 0.46, 1.1],
  [RAID + 2.6, -0.14, 0.47, 0.85],
  [RAID + 3.6, 0.1, 0.46, 1.4, 1],
  [RAID + 4.6, -0.34, 0.45, 1.3],
];

const FLAK: [at: number, x: number, y: number, z: number, size: number][] = [
  ...Array.from(
    { length: 30 },
    (_, i): [number, number, number, number, number] => {
      const at = RAID + 0.2 + i * 0.25;
      const near = i % 6 === 2;
      return [
        at,
        (noise(i * 3.1) - 0.5) * (near ? 0.12 : 0.7),
        0.455 + (noise(i * 5.3) - 0.45) * (near ? 0.03 : 0.1),
        CRUISE * (at - RAID) +
          (near ? 0.07 + 0.05 * noise(i) : 0.2 + 0.7 * noise(i * 7.7)),
        near ? 1 : 1.2 + 0.5 * noise(i * 9),
      ];
    }
  ),
];

const STREAM: Triple[] = [
  [0, 0, 0],
  [0.085, 0.012, -0.055],
  [0.05, -0.012, 0.09],
  [0.19, 0.02, 0.05],
  [0.16, -0.01, -0.17],
  [0.31, 0.006, -0.07],
  [0.27, 0.024, 0.19],
  [0.44, -0.008, 0.06],
  [0.41, 0.018, -0.26],
  [0.6, 0.012, -0.12],
  [0.56, -0.006, 0.24],
  [0.78, 0.022, 0.02],
  [0.74, 0, -0.38],
  [0.95, 0.014, 0.2],
  [1.05, 0.006, -0.2],
];

const PACK: Triple[] = [
  [0, 0, 0],
  [-0.075, -0.012, 0.085],
  [0.062, -0.02, 0.15],
  [-0.02, -0.034, 0.26],
  [-0.17, -0.006, 0.24],
  [0.17, -0.016, 0.33],
  [0.05, -0.03, 0.43],
  [-0.13, -0.034, 0.47],
  [0.3, -0.01, 0.52],
  [-0.33, -0.014, 0.42],
  [-0.03, -0.024, 0.66],
  [0.19, -0.03, 0.74],
  [-0.24, -0.022, 0.72],
];

const BAIL = [HIT + 1, HIT + 1.65, HIT + 2.35];

const CREWMEN: [x: number, z: number, yaw: number, up: number][] = [
  [0.0297, 0.0672, Math.PI + 0.35, 0],
  [0.0304, 0.0664, Math.PI + 0.45, 1],
  [0.0315, 0.0668, Math.PI + 0.4, 0],
  [0.0344, 0.0652, Math.PI + 0.55, 0],
];

const GUNNERS: [
  dx: number,
  dz: number,
  yaw: number,
  up: number,
  pace: number,
][] = [
  [-2.7, 0.9, 1.9, 0, 0],
  [2.9, -0.7, -1.2, 0, 0],
  [-3.6, -2.6, 0.75, 1, 0.0007],
  [-1.6, -4.2, 0.4, 1, 0.0008],
  [-5, -4.4, 0.8, 0, 0],
  [1.4, -4.8, -0.2, 0, 0],
  [4.6, 1.4, -1.7, 0, 0],
];

const FAMILIES: [
  arrive: number,
  angle: number,
  kind: number,
  bag: number,
  pace: number,
][] = [
  [STREET + 0.9, 0.5, 2, 1, 0.0019],
  [STREET + 1.6, 0.66, 0, 1, 0.0018],
  [STREET + 1.9, 0.6, 4, 0, 0.0018],
  [STREET + 2.7, -0.5, 1, 1, 0.0019],
  [STREET + 3.1, -0.42, 3, 1, 0.0019],
  [STREET + 4, 0.92, 0, 1, 0.0018],
  [STREET + 4.3, 0.84, 4, 0, 0.0018],
  [STREET + 4.5, 0.99, 2, 1, 0.0018],
  [STREET + 5.2, 0.1, 1, 1, 0.0021],
  [STREET + 5.9, 1.05, 3, 1, 0.0019],
  [STREET + 6.4, 0.86, 1, 1, 0.0018],
  [STREET + 6.7, 0.79, 4, 0, 0.0018],
  [STREET + 7.4, 0.34, 0, 1, 0.002],
  [STREET + 7.9, -0.7, 2, 1, 0.002],
  [STREET + 8.6, 0.62, 3, 1, 0.0019],
  [STREET + 9, -0.3, 1, 1, 0.0019],
  [STREET + 9.4, 0.12, 0, 1, 0.0019],
];

const FIREMEN: [x: number, z: number, yaw: number, kind: number][] = [
  [-0.0038, 0.0272, -0.9 + Math.PI, 1],
  [-0.0033, 0.0279, -0.9 + Math.PI, 1],
  [0.0068, 0.0165, 1 + Math.PI / 2, 1],
  [0.0062, 0.0171, 1 + Math.PI / 2, 1],
  [0.0012, 0.0232, Math.PI - 0.2, 0],
  [-0.0062, 0.0212, Math.PI + 0.7, 0],
];

const JETS: { from: Triple; aim: Triple }[] = [
  { from: [-0.0041, 0.00132, 0.0268], aim: [-0.0128, 0.0162, -0.0142] },
  { from: [0.0071, 0.00132, 0.0161], aim: [0.0108, 0.0168, -0.0168] },
];

const SHELTER: [
  x: number,
  z: number,
  yaw: number,
  wear: number,
  size: number,
][] = Array.from({ length: 22 }, (_, i) => {
  const hand = i % 2 ? 1 : -1;
  const row = Math.floor(i / 2);
  const child = i === 3 || i === 6 || i === 13;
  return [
    hand * 0.00222,
    0.0041 - row * 0.00079 - 0.0002 * noise(i * 3),
    -hand * (Math.PI / 2) + 0.3 * (noise(i * 5) - 0.5),
    Math.floor(noise(i * 2.7 + 1) * 3.99),
    child ? 0.68 : 0.97 + 0.06 * noise(i),
  ];
});

const BAGGAGE: [x: number, z: number, yaw: number][] = Array.from(
  { length: 11 },
  (_, i) => [
    (i % 2 ? 1 : -1) * (0.00155 + 0.0001 * noise(i)),
    0.0036 - i * 0.00078,
    0.3 * (noise(i * 7) - 0.5),
  ]
);

const TREKS: {
  x: number;
  z: number;
  pace: number;
  cart?: boolean;
  group: [dx: number, dz: number, wear: number, size: number, bag: number][];
}[] = [
  {
    x: 0.0024,
    z: -0.0042,
    pace: 0.00105,
    cart: true,
    group: [
      [0, 1.75, 2, 1, 0],
      [-0.95, -0.9, 0, 1, 1],
      [-0.4, -1.5, 1, 0.64, 0],
    ],
  },
  {
    x: -0.0028,
    z: -0.0125,
    pace: 0.00095,
    group: [
      [0, 0, 1, 1, 1],
      [0.8, -0.3, 3, 1, 1],
      [-0.7, -1.1, 0, 0.66, 0],
    ],
  },
  {
    x: 0.0062,
    z: -0.021,
    pace: 0.001,
    group: [
      [0, 0, 3, 1, 1],
      [0.75, -0.7, 0, 1, 1],
    ],
  },
];

const WALKERS: [
  x: number,
  z: number,
  yaw: number,
  size: number,
  pace: number,
  wear: number,
][] = [
  [0.0455, 0.0792, Math.PI + 0.62, 1, 0.0011, 0],
  [0.0463, 0.0787, Math.PI + 0.62, 0.95, 0.0011, 1],
  [0.0478, 0.0722, -0.75, 1, 0.001, 3],
  [0.0385, 0.0755, 1.15, 0.98, 0.0009, 2],
  [0.0325, 0.0655, Math.PI + 0.6, 0.66, 0.001, 3],
  [0.0332, 0.065, Math.PI + 0.6, 1, 0.001, 2],
  [0.0208, 0.056, 0.7, 1, 0.0011, 0],
  [0.012, 0.037, 1.3, 1, 0.001, 3],
  [0.0052, 0.0215, Math.PI, 1, 0, 1],
  [0.0061, 0.0211, Math.PI + 0.2, 0.97, 0, 0],
  [-0.009, 0.034, 1.4, 1, 0.0011, 2],
  [0.0235, 0.026, -1.5, 1, 0.0011, 1],
  [-0.021, 0.036, 1.2, 0.96, 0.001, 3],
  [0.029, 0.044, -1.9, 1, 0.0012, 2],
];

const row = (hand: number, from: number, count: number): Plot[] =>
  Array.from({ length: count }, (_, i) => ({
    x: hand * 0.017,
    z: from - i * 0.0197,
    yaw: hand > 0 ? -Math.PI / 2 : Math.PI / 2,
    tall: 0.96 + 0.09 * noise(i * 3 + hand),
    fire: 0.55 + 0.7 * noise(i * 5 + hand * 3),
  }));

const STREET_PLOTS: Plot[] = [...row(-1, 0.05, 11), ...row(1, 0.05, 11)];

const BEYOND: Plot[] = [
  ...Array.from({ length: 22 }, (_, i): Plot => {
    const u = i - 10.5;
    return {
      x: u * 0.0197,
      z: CHURCH - 0.115 - 0.02 * (i % 2),
      yaw: 0,
      tall: 0.9 + 0.3 * noise(i * 3),
      fire: 0.9,
    };
  }),
  ...[-1, 1].flatMap((hand) =>
    Array.from({ length: 5 }, (_, i): Plot => ({
      x: hand * (0.036 + 0.0197 * i),
      z: -0.158,
      yaw: Math.PI,
      tall: 0.95 + 0.1 * noise(i),
      fire: 0.8,
    }))
  ),
];

const DISTRICT: Plot[] = Array.from({ length: 90 }, (_, i): Plot => {
  const a = -0.35 + 2.3 * noise(i * 3.7);
  const r = 0.24 + 0.95 * noise(i * 5.9) ** 0.8;
  return {
    x: Math.sin(a) * r,
    z: Math.cos(a) * r,
    yaw: Math.floor(noise(i * 7) * 4) * (Math.PI / 2) + 0.3,
    tall: 0.8 + 0.5 * noise(i * 11),
    size: 1.2,
    fire: noise(i * 13) > 0.7 ? 5 : 0.3,
  };
});

const OFFICES: Plot[] = [
  { x: -0.075, z: -0.045, yaw: 0.5 },
  { x: -0.03, z: -0.088, yaw: 0.05 },
  { x: 0.015, z: -0.1, yaw: 0 },
  { x: 0.058, z: -0.082, yaw: -0.1 },
  { x: 0.095, z: -0.055, yaw: -0.5, tall: 1.5 },
  { x: -0.11, z: -0.01, yaw: 1.1 },
  { x: -0.012, z: -0.15, yaw: 0.1, tall: 2.6 },
  { x: 0.075, z: -0.16, yaw: 0, tall: 2 },
];

const RAZED = new Set([2, 4, 7, 14, 16, 18].map((i) => STREET_PLOTS[i]!));

const GUTTED: Site[] = [...RAZED].map(({ x, z, yaw }) => ({
  x: x * 1.36,
  z,
  yaw,
}));

const KERBS: Site[] = [-1, 1].flatMap((hand) =>
  Array.from({ length: 11 }, (_, i): Site => ({
    x: hand * 0.0147,
    z: 0.05 - i * 0.0197,
    yaw: hand > 0 ? Math.PI : 0,
  }))
);

const POSTS: Site[] = [-1, 1]
  .flatMap((hand) =>
    Array.from({ length: 5 }, (_, i): Site => ({
      x: hand * 0.0128,
      z: 0.0125 - i * 0.032 + (hand > 0 ? 0.014 : 0),
      yaw: hand > 0 ? Math.PI : 0,
    }))
  )
  .filter(({ x, z }) => !(x > 0 && z > 0.008));

const HOSES: Site[] = [
  { x: -0.0036, z: 0.0275, yaw: 0.4 + Math.PI },
  { x: 0.0058, z: 0.0178, yaw: Math.PI - 0.3 },
];

const HEAPS: Site[] = Array.from({ length: 22 }, (_, i): Site => {
  const hand = i % 2 ? 1 : -1;
  return {
    x: hand * (0.0112 + 0.004 * noise(i * 3)),
    z: 0.012 - Math.floor(i / 2) * 0.011 - 0.005 * noise(i * 5),
    yaw: i * 1.7,
    size: 0.4 + 0.55 * noise(i * 7),
  };
}).filter(({ x, z }) => !(x > 0 && z > -0.006));

const TREES: Site[] = [
  [-0.052, 0.03],
  [-0.047, 0.045],
  [-0.058, 0.055],
  [0.052, 0.012],
  [0.058, 0.03],
  [0.062, 0.046],
  [-0.064, 0.018],
  [0.0505, 0.0655],
  [0.0265, 0.0745],
].map(([x, z], i) => ({
  x: x!,
  z: z!,
  yaw: i * 2,
  size: 0.8 + 0.2 * noise(i),
}));

const LAMPPOSTS: Site[] = [
  { x: 0.034, z: 0.053, yaw: 0 },
  { x: 0.0165, z: 0.038, yaw: 0 },
  { x: -0.016, z: 0.037, yaw: 0 },
  { x: 0.041, z: 0.026, yaw: 0 },
  { x: -0.052, z: 0.024, yaw: 0 },
  { x: 0.002, z: -0.036, yaw: 0 },
];

const BENCHES: Site[] = [
  { x: 0.0255, z: 0.0405, yaw: Math.PI - 0.5 },
  { x: 0.0085, z: 0.0315, yaw: Math.PI },
];

const CITY_SMOKE: Plume[] = [
  [0.5, 0.75, 0.24],
  [0.95, 0.55, 0.3],
  [0.3, 1.2, 0.34],
  [1.2, 1.1, 0.4],
].map(([x, z, height]) => ({
  x: x!,
  y: 0,
  z: z!,
  height: height!,
  width: 0.05,
  lean: [0.4, 0.1] as [number, number],
  fire: 1.7,
  density: 0.7,
}));

const STREET_SMOKE: Plume[] = [
  {
    x: 0.03,
    y: 0.01,
    z: -0.29,
    height: 0.22,
    width: 0.03,
    lean: [0.35, 0.05],
    fire: 2,
    density: 0.8,
  },
  {
    x: -0.06,
    y: 0.01,
    z: -0.27,
    height: 0.26,
    width: 0.04,
    lean: [0.35, 0.05],
    fire: 2,
    density: 0.8,
  },
  {
    x: 0.1,
    y: 0.01,
    z: -0.3,
    height: 0.3,
    width: 0.05,
    lean: [0.35, 0.05],
    fire: 2,
    density: 0.8,
  },
];

const ASH_SMOKE: Plume[] = [
  {
    x: -0.05,
    y: 0,
    z: -0.12,
    height: 0.12,
    width: 0.016,
    lean: [0.5, 0.05],
    fire: 0.2,
    density: 0.5,
  },
  {
    x: 0.06,
    y: 0,
    z: -0.17,
    height: 0.16,
    width: 0.02,
    lean: [0.5, 0.05],
    fire: 0.2,
    density: 0.5,
  },
];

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

function follow(shot: Shot, t: number, at: Triple) {
  shot.follow = [
    [t, ...at],
    [t + 1, ...at],
  ];
}

function shade(
  index: number,
  t: number
): [x: number, z: number, reach: number, y?: number] {
  switch (index) {
    case 0:
      return [0, 0.02, 0.09];
    case 1:
      return [0, CRUISE * (t - DECK), 0.06, LOW];
    case 2:
      return [-0.006, 0.004, 0.04];
    case 3:
      return [GUN[0], GUN[2], 0.02, GUN[1]];
    case 4:
      return [0, CRUISE * (t - RAID), 0.06, 0.46];
    case 5:
      return [0, CRUISE * (t - BAY), 0.03, 0.46];
    case 6:
      return [0, CRUISE * (t - HURT), 0.06, 0.18];
    case 7:
      return [0, 0, 0.06];
    case 8:
      return [0, 0, 0.01];
    case 9:
      return [0.004, -0.004, 0.032];
    default:
      return [0.015, 0.03, 0.075];
  }
}

function layStreet(yard: Yard) {
  yard.ruts(
    [
      [-0.0014, 0.3],
      [-0.0014, -0.3],
    ],
    0.00012,
    "rgba(60,30,0,0.8)"
  );
}

function runway(fx: Fx) {
  const [from, to]: Window = [0, DECK];
  for (let t = -0.6; t < LIFT + 0.8; t += 0.05) {
    const [x, , z] = takeoff(t);
    for (const side of [-3.5, 3.5])
      fx.add({
        kind: SPRAY,
        birth: t,
        life: 1.6 + noise(t * 31 + side),
        x: x + side * M,
        y: 0.0006,
        z: z - 0.006,
        vx: 0.004 * (noise(t * 17 + side) - 0.5),
        vy: 0.0014,
        vz: 0.012,
        drag: 1.6,
        size: 0.0011,
        grow: 0.0052,
        tone: 0.34,
        alpha: 0.16,
        from,
        to,
      });
  }
}

function battery(fx: Fx) {
  const [from, to]: Window = [TOWER, RAID];
  for (const [at, k] of SALVOES) {
    const [cx, cy, cz] = CORNERS[k]!;
    const yaw = AIM.yaw + (k ? 0.2 * k : 0);
    const out: Triple = [
      Math.sin(yaw) * Math.cos(AIM.up),
      Math.sin(AIM.up),
      Math.cos(yaw) * Math.cos(AIM.up),
    ];
    for (const side of [-0.62, 0.62]) {
      const x = cx + out[0] * 0.0082 + side * M * Math.cos(yaw);
      const y = cy + TRUNNION * M + out[1] * 0.0082;
      const z = cz + out[2] * 0.0082 - side * M * Math.sin(yaw);
      fx.add({
        kind: GLOW,
        birth: at,
        life: 0.2,
        x: x + out[0] * 0.0012,
        y: y + out[1] * 0.0012,
        z: z + out[2] * 0.0012,
        size: 0.0032,
        grow: 0.002,
        heat: 0.9,
        cool: 0.3,
        alpha: 0.6,
        from,
        to,
      });
      for (let i = 0; i < 12; i++) {
        const n = noise(i * 3.1 + at + side);
        const wide = 0.006;
        fx.add({
          kind: SMOKE,
          birth: at,
          life: 0.9 + 1.5 * noise(i * 5 + at),
          x: x + out[0] * i * 0.0003,
          y: y + out[1] * i * 0.0003,
          z: z + out[2] * i * 0.0003,
          vx: out[0] * 0.034 * n + wide * (noise(i * 7 + at) - 0.5),
          vy: out[1] * 0.034 * n + wide * (noise(i * 9 + at) - 0.5),
          vz: out[2] * 0.034 * n + wide * (noise(i * 11 + at) - 0.5),
          drag: 4,
          rise: 0.0006,
          size: 0.0009,
          grow: 0.0042,
          heat: 1,
          cool: 0.09,
          tone: 0.3,
          alpha: 0.6,
          from,
          to,
        });
      }
    }
  }
}

function burst(
  fx: Fx,
  at: number,
  [x, y, z]: Triple,
  s: number,
  [from, to]: Window
) {
  fx.add({
    kind: GLOW,
    birth: at,
    life: 0.13,
    x,
    y,
    z,
    size: 0.0038 * s,
    grow: 0.004 * s,
    heat: 0.86,
    cool: 0.5,
    from,
    to,
  });
  for (let i = 0; i < 9; i++) {
    const a = noise(at * 7 + i * 3) * Math.PI * 2;
    const v = 0.022 * s * (0.4 + noise(at + i * 5));
    const inner = i < 6;
    fx.add({
      kind: inner ? SMOKE : SPECK,
      birth: at,
      life: inner ? 6 + 5 * noise(i + at) : 0.45,
      x,
      y,
      z,
      vx: Math.cos(a) * v * (inner ? 0.6 : 2.6),
      vz: Math.sin(a) * v * (inner ? 0.6 : 2.6),
      vy: (noise(at * 3 + i * 7) - 0.5) * v * (inner ? 1.3 : 4),
      drag: inner ? 3.4 : 2,
      size: inner ? 0.0023 * s : 0.00022 * s,
      grow: inner ? 0.0072 * s : 0,
      heat: 1,
      cool: inner ? 0.16 : 0.6,
      tone: 0.045,
      alpha: 0.85,
      from,
      to,
    });
  }
}

function barrage(fx: Fx) {
  const window: Window = [RAID, BAY];
  for (const [at, x, y, z, size] of FLAK)
    burst(fx, at, [x, y, z], size, window);
  for (let i = 0; i < 16; i++)
    burst(
      fx,
      RAID - 3.5 + i * 0.22,
      [
        (noise(i * 3.7) - 0.5) * 0.6,
        0.46 + 0.07 * (noise(i * 5.1) - 0.5),
        0.25 + 0.7 * noise(i * 7.3),
      ],
      1.3,
      window
    );
  for (let i = 0; i < 12; i++) {
    const at = BAY + 0.3 + i * 0.4;
    burst(
      fx,
      at,
      [
        (i % 2 ? 1 : -1) * (0.05 + 0.2 * noise(i * 3)),
        0.44 + 0.05 * noise(i * 5),
        CRUISE * (at - BAY) - 0.1 - 0.25 * noise(i * 7),
      ],
      1.1,
      [BAY, HURT]
    );
  }
}

function wounded(fx: Fx) {
  const [from, to]: Window = [HURT, BLAZE];
  const [hx, hy, hz] = sink(HIT);
  burst(fx, HIT, [hx - 0.0085, hy - 0.004, hz + 0.004], 0.75, [from, to]);
  for (let i = 0; i < 9; i++) {
    const at = HURT + 0.2 + i * 0.55;
    burst(
      fx,
      at,
      [
        (i % 2 ? 1 : -1) * (0.04 + 0.1 * noise(i * 3)),
        0.22 + 0.05 * noise(i * 5),
        CRUISE * (at - HURT) + 0.05 + 0.3 * noise(i * 7),
      ],
      1.1,
      [from, to]
    );
  }
  for (let t = HIT; t < BLAZE; t += 0.012) {
    const [x, y, z] = sink(t);
    const n = noise(t * 61);
    const roll = 0.075 * Math.max(0, t - HIT - 0.35);
    const ex = -3.55 * M;
    const grown = ramp(HIT, HIT + 1, t);
    fx.add({
      kind: SMOKE,
      birth: t,
      life: 0.3 + 0.34 * n,
      x: x + ex + 0.0008 * (n - 0.5),
      y: y - 0.0002 - ex * roll * 0.6,
      z: z + 0.001 - 0.002 * noise(t * 37),
      vz: CRUISE * 0.62,
      vy: 0.001,
      drag: 1.4,
      size: 0.0006 + 0.0004 * grown,
      grow: 0.0011 + 0.001 * grown,
      heat: 1,
      cool: 0.6,
      tone: 0.04,
      alpha: 0.9,
      from,
      to,
    });
    if (n > 0.55)
      fx.add({
        kind: SMOKE,
        birth: t + 0.18,
        life: 3.4 + 2 * n,
        x: x + ex,
        y: y + 0.0004,
        z: z - 0.007,
        vz: CRUISE * 0.3,
        vy: 0.0015,
        drag: 2.2,
        size: 0.0011,
        grow: 0.0066,
        heat: 0.4,
        cool: 0.3,
        tone: 0.09,
        alpha: 0.55,
        from,
        to,
      });
  }
}

function flames(
  fx: Fx,
  [x, y, z]: Triple,
  size: number,
  [from, to]: Window,
  end = to,
  smoky = true
) {
  const seed = x * 700 + y * 900 + z * 300;
  for (let t = from - 1.6; t < end; t += 0.05)
    fx.add({
      kind: SMOKE,
      birth: t,
      life: 0.7 + 0.7 * noise(t * 31 + seed),
      x: x + 0.0034 * size * (noise(t * 17 + seed) - 0.5) * 2,
      y,
      z: z + 0.0034 * size * (noise(t * 19 + seed) - 0.5) * 2,
      vx: 0.002 * (noise(t * 13) - 0.3),
      vy: (0.0075 + 0.009 * noise(t * 23 + seed)) * Math.sqrt(size),
      drag: 0.5,
      size: 0.0034 * size,
      grow: 0.0036 * size,
      heat: 1,
      cool: 0.8,
      tone: 0.05,
      alpha: 0.9,
      from,
      to,
    });
  for (let t = smoky ? from - 5 : end; t < end; t += 0.42)
    fx.add({
      kind: SMOKE,
      birth: t,
      life: 4.6 + 1.6 * noise(t * 7 + seed),
      x: x + 0.004 * size * (noise(t * 11 + seed) - 0.5),
      y: y + 0.007 * size,
      z,
      vy: 0.009,
      drag: 0.3,
      rise: 0.004,
      size: 0.0045 * size,
      grow: 0.017 * size,
      heat: 0.5,
      cool: 1,
      tone: 0.13,
      alpha: 0.4,
      from,
      to,
    });
}

function inferno(fx: Fx) {
  const window: Window = [BLAZE, REFUGE];
  const [from, to] = window;
  for (const [x, y, z, size] of [
    [-0.0225, 0.0225, 0.012, 1],
    [0.0235, 0.0225, -0.006, 1.15],
    [-0.0235, 0.0225, -0.045, 1.3],
    [0.024, 0.023, -0.07, 1.5],
    [-0.024, 0.023, -0.1, 1.6],
    [0.03, 0.022, -0.15, 1.7],
    [0.008, 0.026, CHURCH - 0.04, 1.8],
  ] as const)
    flames(fx, [x, y, z], size, window);
  flames(fx, [0.005, 0.0708, CHURCH + 0.0045], 0.95, window, to, false);
  flames(fx, [-0.005, 0.0708, CHURCH + 0.0045], 0.95, window, to, false);
  flames(fx, [0.0036, 0.079, CHURCH + 0.0045], 0.75, window, SNAP + 0.6, false);
  flames(fx, [-0.0028, 0.088, CHURCH + 0.0036], 0.6, window, SNAP + 0.5, false);
  flames(fx, [0.0016, 0.097, CHURCH + 0.0026], 0.45, window, SNAP + 0.4, false);
  const land = SNAP + 3.6;
  chunks(fx, SNAP + 0.2, [0, 0.072, CHURCH + 0.004], 2.2, 40, window, {
    hot: 0.8,
    speed: 0.008,
  });
  dustwave(fx, land, [-0.03, 0.02, CHURCH + 0.03], [0.03, 0.02], window, {
    count: 26,
    tone: 0.2,
    tall: 0.014,
  });
  for (let i = 0; i < 90; i++) {
    const at = SNAP + 0.1 + 1.8 * noise(i * 3.1);
    fx.add({
      kind: SPECK,
      birth: at,
      life: 1.6 + 1.4 * noise(i * 5),
      x: 0.012 * (noise(i * 7) - 0.5),
      y: 0.07 + 0.012 * noise(i * 9),
      z: CHURCH + 0.006,
      vx: -0.012 * noise(i * 11),
      vy: 0.012 * noise(i * 13),
      drag: 0.6,
      fall: 0.35,
      size: 0.00014 + 0.00014 * noise(i * 17),
      grow: 0,
      heat: 0.8,
      cool: 3.5,
      from,
      to,
    });
  }
  for (let i = 0; i < 230; i++)
    fx.add({
      kind: SPECK,
      birth: from - 4 + (i / 230) * (to - from + 4),
      life: 3.6 + 2.4 * noise(i),
      x: (noise(i * 3) - 0.5) * 0.032,
      y: 0.001 + 0.016 * noise(i * 5),
      z: 0.045 - 0.11 * noise(i * 7),
      vx: 0.002,
      vz: 0.0035,
      vy: 0.0042 * noise(i * 11),
      drag: 0.4,
      rise: 0.0008,
      drift: 1.2,
      size: 0.00003 + 0.00005 * noise(i * 9),
      grow: 0,
      heat: 0.95,
      cool: 5,
      from,
      to,
    });
  JETS.forEach(({ from: [x, y, z], aim: [vx, vy, vz] }, k) => {
    const long = Math.hypot(vx, vy, vz);
    for (let t = from - 1.5; t < to; t += 0.03) {
      const n = noise(t * 71 + k);
      const lead = 0.0009 / long;
      fx.add({
        kind: SPRAY,
        birth: t,
        life: 1.35,
        x: x + vx * lead,
        y: y + vy * lead,
        z: z + vz * lead,
        vx: vx * (0.97 + 0.06 * n),
        vy: vy * (0.97 + 0.06 * noise(t * 53 + k)),
        vz: vz * (0.97 + 0.06 * noise(t * 37 + k)),
        drag: 0.08,
        fall: 1,
        drift: 0.05,
        size: 0.00007,
        grow: 0.0011,
        tone: 0.95,
        alpha: 0.5,
        from,
        to,
      });
    }
  });
}

function falling(fx: Fx) {
  const [from, to]: Window = [REFUGE, ASHES];
  for (const at of THUDS)
    for (let i = 0; i < 64; i++) {
      const n = noise(i * 3.3 + at);
      const beam = i % 3 === 0;
      fx.add({
        kind: beam ? SPRAY : SPECK,
        birth: at + 0.05 + 0.5 * noise(i * 5 + at),
        life: beam ? 2.2 + n : 0.9,
        x: (noise(i * 7 + at) - 0.5) * 0.0046,
        y: 0.00238,
        z: 0.0035 - 0.0075 * noise(i * 9 + at),
        vy: beam ? -0.0006 : 0,
        drag: beam ? 0.6 : 0.3,
        fall: beam ? 0.03 : 0.8,
        drift: 0,
        size: beam ? 0.00012 : 0.000012 + 0.00001 * n,
        grow: beam ? 0.0005 : 0,
        tone: 0.8,
        alpha: beam ? 0.4 : 0.9,
        from,
        to,
      });
    }
}

export default scene;
