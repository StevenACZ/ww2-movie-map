// Usage: bun scripts/geo/build-locator.ts   (regenerate the coastline used by PlaceLocator)
import { join } from "node:path";
import { merge, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import borders from "../../public/geo/borders-1938.json";

type Pt = [number, number];

const OUT = join(
  import.meta.dir,
  "../../public/img/globe/coast-1938-20261223.svg"
);
const TOLERANCE = 0.08;
const MIN_SIDE = 0.18;

const topology = borders as unknown as Topology<{
  countries: GeometryCollection;
}>;
const countries = topology.objects.countries;

function simplify(points: Pt[]): Pt[] {
  if (points.length < 3) return points;
  const [ax, ay] = points[0]!;
  const [bx, by] = points[points.length - 1]!;
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]!;
    const gap = length
      ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length
      : Math.hypot(px - ax, py - ay);
    if (gap > far) [far, index] = [gap, i];
  }
  if (far <= TOLERANCE) return [points[0]!, points[points.length - 1]!];
  return [
    ...simplify(points.slice(0, index + 1)).slice(0, -1),
    ...simplify(points.slice(index)),
  ];
}

const round = (value: number) => Math.round(value * 100) / 100;

function path(points: Pt[], close: boolean): string {
  let [x, y] = [round(points[0]![0]), round(-points[0]![1])];
  let d = `M${x} ${y}l`;
  const steps: string[] = [];
  for (const [lon, lat] of points.slice(1)) {
    const [nx, ny] = [round(lon), round(-lat)];
    const [dx, dy] = [round(nx - x), round(ny - y)];
    if (dx || dy) steps.push(`${dx} ${dy}`);
    [x, y] = [nx, ny];
  }
  d += steps
    .join(" ")
    .replace(/ -/g, "-")
    .replace(/\b0\./g, ".")
    .replace(/(\.\d+) (?=\.)/g, "$1");
  return steps.length ? d + (close ? "z" : "") : "";
}

function side(ring: Pt[]): number {
  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  return Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys)
  );
}

const land = merge(topology, countries.geometries as never)
  .coordinates.flat()
  .filter((ring) => side(ring as Pt[]) > MIN_SIDE)
  .map((ring) => path(simplify(ring as Pt[]), true))
  .join("");
const lines = mesh(topology, countries as never, (a, b) => a !== b)
  .coordinates.map((line) => path(simplify(line as Pt[]), false))
  .join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-180 -90 360 180" width="3600" height="1800"><path d="${land}" fill="#2e3426" stroke="#8b8a6c" stroke-width=".06" stroke-linejoin="round"/><path d="${lines}" fill="none" stroke="#8b8a6c" stroke-opacity=".5" stroke-width=".04"/></svg>\n`;
await Bun.write(OUT, svg);
console.log(`${OUT} ${(svg.length / 1024).toFixed(1)} KB`);
