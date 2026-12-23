import type { WorldData } from "~~/types/view";
import type { CraftId } from "~~/shared/crafts";
import type { MapModel } from "./arsenal/map";

/** Edge drawn around the crafts of each side, light enough for any ground. */
const EDGES: Record<string, number> = {
  allies: 0xa9d4ff,
  entente: 0xa9d4ff,
  axis: 0xffd58a,
  central: 0xffd58a,
  soviet: 0xff8f78,
  republican: 0xff8f78,
  nationalist: 0xffd58a,
  neutral: 0xe6e0cc,
};

const SOVIET = /^(i16|yak9|la5|il2|pe2)$/;

export function edgeOf(faction: string): number {
  return EDGES[faction] ?? EDGES.neutral!;
}

/** Edge of whoever fights against a side. */
export function rivalEdge(faction: string, foe?: MapModel): number {
  if (foe && SOVIET.test(foe)) return EDGES.soviet!;
  return /^(axis|central|nationalist)$/.test(faction)
    ? EDGES.allies!
    : EDGES.axis!;
}

export type Operation = WorldData["operations"][number];

export interface Cast {
  main: MapModel;
  escort?: MapModel;
  foe?: MapModel;
}

const month = (year: number, m = 1) => (year - 1914) * 12 + m - 1;

function inPacific(op: Operation): boolean {
  const lon = op.path[Math.floor(op.path.length / 2)]![0];
  return lon > 92 || lon < -120;
}

function fighter(op: Operation, t: number): CraftId {
  const axis = op.faction === "axis" || op.faction === "nationalist";
  if (t < month(1919)) {
    if (op.faction === "central")
      return t < month(1915, 7)
        ? "taube"
        : t < month(1916, 11)
          ? "eindecker"
          : t < month(1917, 8)
            ? "albatrosD3"
            : t < month(1918, 5)
              ? "fokkerDr1"
              : "fokkerD7";
    return t < month(1916)
      ? "be2"
      : t < month(1917, 6)
        ? "nieuport11"
        : op.faction === "entente" && op.path[0]![1] < 49.5
          ? "spad13"
          : "sopwithCamel";
  }
  if (axis && inPacific(op)) return "zero";
  if (axis) return t < month(1942, 6) ? "bf109" : "fw190";
  if (op.faction === "soviet") return t < month(1941, 6) ? "i16" : "yak9";
  if (op.faction === "republican") return "i16";
  if (inPacific(op))
    return t < month(1942) ? "p40" : t < month(1943, 9) ? "wildcat" : "hellcat";
  return t < month(1942, 7)
    ? "spitfireMk1"
    : t < month(1944, 5)
      ? "spitfireMk9"
      : "p51d";
}

function bomber(op: Operation, t: number): CraftId {
  if (t < month(1919))
    return op.faction === "central"
      ? t < month(1917, 3)
        ? "zeppelin"
        : "gothaG4"
      : "handleyPage";
  if (op.faction === "axis" && inPacific(op))
    return t < month(1940) ? "ki21" : "betty";
  if (op.faction === "axis" || op.faction === "nationalist")
    return t < month(1937) ? "ju52" : "he111";
  if (op.faction === "soviet") return t < month(1941, 6) ? "pe2" : "il2";
  if (inPacific(op)) return t < month(1944, 6) ? "b24" : "b29";
  return t < month(1942, 3)
    ? "wellington"
    : t < month(1942, 8)
      ? "lancaster"
      : "b17";
}

function ship(op: Operation, t: number): CraftId {
  const early = t < month(1919);
  if (op.loop)
    return op.faction === "axis" && inPacific(op) ? "maru" : "merchant";
  if (early) return "dreadnought";
  if (op.faction === "axis") return inPacific(op) ? "cruiser" : "cruiser";
  return "battleship";
}

function vessel(op: Operation, t: number): CraftId {
  if (op.unit === "carrier")
    return op.faction === "axis"
      ? "carrierIjn"
      : inPacific(op)
        ? "carrierUs"
        : "carrierUk";
  if (op.unit === "submarine")
    return t < month(1919)
      ? "uboatWw1"
      : op.faction === "axis"
        ? inPacific(op)
          ? "iboat"
          : "uboatVii"
        : inPacific(op)
          ? "gato"
          : "sClass";
  return ship(op, t);
}

function guard(op: Operation, main: CraftId, t: number): CraftId | undefined {
  if (op.unit === "submarine" || op.unit === "fighter" || op.unit === "bomber")
    return undefined;
  if (/^(destroyer|corvette|landing)/.test(main)) return undefined;
  if (t < month(1919)) return "destroyerWw1";
  if (op.faction === "axis" && inPacific(op)) return "destroyerIjn";
  return main === "merchant" && op.faction === "allies" && t >= month(1940, 6)
    ? "corvette"
    : "destroyer";
}

/** Same craft in the paint and shape of the date. */
function dated(id: CraftId, t: number): MapModel {
  if (id === "bf109" && t >= month(1941, 3)) return "bf109late";
  if (id === "zero" && t >= month(1943, 7)) return "zeroLate";
  return id;
}

/** Who appears for an operation: its own fields first, then date and side. */
export function castOf(op: Operation, t: number): Cast {
  if (op.unit === "tank")
    return { main: t < month(1919) ? "rhomboid" : "tank" };
  if (op.unit === "infantry") return { main: "infantry" };
  const main =
    op.craft ??
    (op.unit === "fighter"
      ? fighter(op, t)
      : op.unit === "bomber"
        ? bomber(op, t)
        : vessel(op, t));
  const escort = op.escort ?? guard(op, main, t);
  return {
    main: dated(main, t),
    ...(escort ? { escort: dated(escort, t) } : {}),
    ...(op.foe ? { foe: dated(op.foe, t) } : {}),
  };
}
