// Usage: bun scripts/checks/operations.ts            (fails when a sea route touches land)
//        bun scripts/checks/operations.ts --table    (active operations by quarter and theater)
//        bun scripts/checks/operations.ts --route "7.88,54.18 4,57.5" [1914]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Vector3 } from "three";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { LonLat, Operation, OperationsFile } from "../../types/data";
import { densify, toLonLat, toVec3 } from "../../app/globe/geo";
import { formatMonth, toMonths } from "../../shared/utils/time";

const ROOT = join(import.meta.dir, "..", "..");
const read = <T>(path: string): T =>
  JSON.parse(readFileSync(join(ROOT, path), "utf8")) as T;

const STEP_DEG = 0.06;
const STEP_KM = 6;
const RAD = Math.PI / 180;
const SEA = new Set(["ship", "carrier", "submarine"]);
const AIR = new Set(["fighter", "bomber"]);
const WARS: [string, string][] = [
  ["1914-08", "1918-11"],
  ["1939-09", "1945-08"],
];

type Ring = LonLat[];
interface Land {
  bbox: [number, number, number, number];
  rings: Ring[];
}

const { sets } = read<{ sets: Record<string, { from: string; to: string }> }>(
  "data/geo/countries.json"
);
const lands = new Map<string, Land[]>();

function landOf(set: string): Land[] {
  const known = lands.get(set);
  if (known) return known;
  const topology = read<Topology<{ countries: GeometryCollection }>>(
    `public/geo/borders-${set}.json`
  );
  const list: Land[] = [];
  for (const f of feature(topology, topology.objects.countries).features) {
    const g = f.geometry;
    const polygons =
      g?.type === "Polygon"
        ? [g.coordinates]
        : g?.type === "MultiPolygon"
          ? g.coordinates
          : [];
    for (const rings of polygons as Ring[][]) {
      const xs = rings[0]!.map((p) => p[0]);
      const ys = rings[0]!.map((p) => p[1]);
      list.push({
        bbox: [
          Math.min(...xs),
          Math.min(...ys),
          Math.max(...xs),
          Math.max(...ys),
        ],
        rings,
      });
    }
  }
  lands.set(set, list);
  return list;
}

function insideRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

function onLand([x, y]: LonLat, set: string): boolean {
  return landOf(set).some(
    ({ bbox, rings }) =>
      x >= bbox[0] &&
      x <= bbox[2] &&
      y >= bbox[1] &&
      y <= bbox[3] &&
      insideRing(x, y, rings[0]!) &&
      !rings.slice(1).some((hole) => insideRing(x, y, hole))
  );
}

/** Straight legs in longitude and latitude, the same way the globe draws them. */
function sample(path: LonLat[]): { at: LonLat; leg: number }[] {
  const out: { at: LonLat; leg: number }[] = [{ at: path[0]!, leg: 0 }];
  for (let i = 1; i < path.length; i++)
    for (const [lon, lat] of densify([path[i - 1]!, path[i]!], STEP_DEG).slice(
      1
    ))
      out.push({ at: [((lon + 540) % 360) - 180, lat], leg: i });
  return out;
}

/** The rounded course a vessel sails: keep in step with app/globe/rails.ts. */
function course(path: LonLat[]): LonLat[] {
  const first = path[0]!;
  const last = path[path.length - 1]!;
  const closed =
    Math.abs(first[0] - last[0]) < 0.01 && Math.abs(first[1] - last[1]) < 0.01;
  let points = densify(path, 0.25).map(([lon, lat]) => toVec3(lon, lat));
  if (closed) points.pop();
  const n = points.length;
  const total = points.reduce(
    (sum, p, i) =>
      i || closed ? sum + points[(i - 1 + n) % n]!.angleTo(p) : sum,
    0
  );
  const reach = Math.max(
    1,
    Math.round(Math.min(0.55, (total / RAD) * 0.07) * 4)
  );
  for (let pass = 0; pass < 3; pass++)
    points = points.map((_, i) => {
      const r = closed ? reach : Math.min(reach, i, n - 1 - i);
      const sum = new Vector3();
      for (let j = -r; j <= r; j++) sum.add(points[(i + j + n) % n]!);
      return sum.normalize();
    });
  if (closed) points.push(points[0]!);
  return points.map((p) => toLonLat(p));
}

function crossings(path: LonLat[], set: string): string[] {
  const hits: string[] = [];
  let open: { leg: number; from: LonLat; to: LonLat; n: number } | null = null;
  const close = () => {
    if (!open) return;
    const p = (q: LonLat) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`;
    hits.push(
      `leg ${open.leg}: ${p(open.from)} to ${p(open.to)} (~${open.n * STEP_KM} km)`
    );
    open = null;
  };
  for (const { at, leg } of sample(path)) {
    if (!onLand(at, set)) {
      close();
      continue;
    }
    if (open && open.leg !== leg) close();
    if (open) {
      open.to = at;
      open.n++;
    } else open = { leg, from: at, to: at, n: 1 };
  }
  close();
  return hits;
}

const THEATERS = [
  "North Atlantic",
  "Central and South Atlantic",
  "Arctic",
  "North Sea and Channel",
  "Baltic",
  "Mediterranean",
  "Black Sea",
  "Indian Ocean",
  "China seas and Japan",
  "Pacific",
  "Inland Europe",
  "Inland Asia",
] as const;
type Theater = (typeof THEATERS)[number];

function theaterOf([lon, lat]: LonLat): Theater {
  if (lat >= 66 || (lon >= 32 && lon <= 45 && lat >= 63.5)) return "Arctic";
  if (lon >= 21.8 && lon <= 60 && lat >= 47.3 && lat < 57)
    return "Inland Europe";
  if (lon >= 10.5 && lon <= 30.5 && lat >= 53.6) return "Baltic";
  if (lon >= 9.7 && lon <= 10.5 && lat >= 53.9 && lat <= 56) return "Baltic";
  if (lon >= -5 && lon <= -2.7 && lat >= 51.2 && lat <= 58.4)
    return "North Atlantic";
  if (lon >= -5 && lon <= -1 && lat >= 43.4 && lat < 49.2)
    return "North Atlantic";
  if (lon >= -5 && lon <= 10.5 && lat >= 49.2 && lat <= 62)
    return "North Sea and Channel";
  if (lon >= 27.5 && lon <= 42 && lat >= 40.9 && lat <= 47.3)
    return "Black Sea";
  if (lon >= -5.6 && lon <= 36.5 && lat >= 30 && lat <= 45.8)
    return "Mediterranean";
  if (lon >= 47 && lon <= 67 && lat >= 22 && lat <= 31) return "Indian Ocean";
  if (lon >= 60 && lon < 100 && lat >= 24) return "Inland Asia";
  if (lon >= 100 && lon <= 110 && lat >= 23) return "Inland Asia";
  if (lon > -60 && lon < 20 && lat > 62) return "North Atlantic";
  if (lon > -5 && lon < 60 && lat >= 30) return "Inland Europe";
  if (lon >= 20 && lon < 100) return "Indian Ocean";
  if (lon >= 100 && lon < 116 && lat < -9) return "Indian Ocean";
  if (lon >= 100 && lon <= 142 && lat >= 0) return "China seas and Japan";
  if (lon >= 100 || lon < -100) return "Pacific";
  if (lon < -82 && lat < 14) return "Pacific";
  if (lon < -70 && lat < 8) return "Pacific";
  return lat >= 35 ? "North Atlantic" : "Central and South Atlantic";
}

const files = ["europe", "world"].map((name) => `data/operations/${name}.json`);
const operations = files.flatMap((f) => read<OperationsFile>(f).operations);

const reach = new Map<string, Set<Theater>>();
for (const op of operations) {
  const found = new Set<Theater>();
  for (const { at } of sample(op.path)) found.add(theaterOf(at));
  reach.set(op.id, found);
}

function activeIn(from: number, to: number, kinds: Set<string>) {
  const by = new Map<Theater, string[]>();
  for (const op of operations) {
    if (!kinds.has(op.unit)) continue;
    if (toMonths(op.start) >= to || toMonths(op.end) + 1 / 31 <= from) continue;
    for (const theater of reach.get(op.id)!)
      by.set(theater, [...(by.get(theater) ?? []), op.id]);
  }
  return by;
}

function setsOf(op: Operation): string[] {
  const from = op.start.slice(0, 7);
  const to = op.end.slice(0, 7);
  return Object.entries(sets)
    .filter(([, range]) => from <= range.to && to >= range.from)
    .map(([id]) => id);
}

const args = process.argv.slice(2);

if (args[0] === "--route") {
  const path = args[1]!
    .trim()
    .split(/\s+/)
    .map((p) => p.split(",").map(Number) as LonLat);
  for (const set of args[2] ? [args[2]] : Object.keys(sets))
    console.log(set, crossings(path, set));
  process.exit(0);
}

if (args[0] === "--table") {
  console.log(`| Quarter | ${THEATERS.join(" | ")} |`);
  console.log(`| --- |${THEATERS.map(() => " --- |").join("")}`);
  for (let t = 6; t < toMonths("1945-10"); t += 3) {
    const sea = activeIn(t, t + 3, SEA);
    const air = activeIn(t, t + 3, AIR);
    const cells = THEATERS.map((theater) => {
      const s = sea.get(theater)?.length ?? 0;
      const a = air.get(theater)?.length ?? 0;
      return s + a ? `${s}+${a}` : "";
    });
    console.log(
      `| ${1914 + Math.floor(t / 12)} Q${Math.floor((t % 12) / 3) + 1} | ${cells.join(" | ")} |`
    );
  }
  process.exit(0);
}

const errors: string[] = [];
for (const op of operations) {
  if (!SEA.has(op.unit)) continue;
  const sailed = course(op.path);
  for (const set of setsOf(op)) {
    for (const hit of crossings(op.path, set))
      errors.push(`${op.id}: sea route on land (${set}) ${hit}`);
    for (const hit of crossings(sailed, set))
      errors.push(`${op.id}: rounded course on land (${set}) ${hit}`);
  }
}

for (const [from, to] of WARS)
  for (let t = toMonths(from); t <= toMonths(to); t++) {
    const theaters = [...activeIn(t, t + 1, SEA).keys()];
    if (theaters.length < 2)
      errors.push(
        `${formatMonth(t, "en")}: ships in ${theaters.join(", ") || "no theater"}, needs 2+`
      );
  }

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`operations: ${errors.length} errors`);
  process.exit(1);
}
const naval = operations.filter((op) => SEA.has(op.unit)).length;
console.log(`operations: ${naval} sea routes off land, ships in 2+ theaters`);
