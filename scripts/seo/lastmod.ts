/** Writes shared/lastmod.json: the last day the data behind each page changed, read from git blame. */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { regionIndex } from "../../shared/utils/places";

const days: Record<string, string> = {};
const note = (path: string, day: string) => {
  if (!days[path] || days[path] < day) days[path] = day;
};

const dayOf = (time: number) =>
  new Date(time).toLocaleDateString("en-CA", { timeZone: "America/Lima" });
const today = dayOf(Date.now());
const tracked = new Set(
  execFileSync("git", ["ls-files"], { encoding: "utf8" }).split("\n")
);

function blame(file: string): { text: string; day: string }[] {
  if (!tracked.has(file))
    return readFileSync(file, "utf8")
      .split("\n")
      .map((text) => ({ text, day: today }));
  const out = execFileSync("git", ["blame", "--line-porcelain", "--", file], {
    encoding: "utf8",
    maxBuffer: 512 * 1024 * 1024,
  });
  const rows: { text: string; day: string }[] = [];
  let day = "";
  for (const line of out.split("\n")) {
    if (line.startsWith("author-time "))
      day = dayOf(Number(line.slice(12)) * 1000);
    else if (line.startsWith("\t")) rows.push({ text: line.slice(1), day });
  }
  return rows;
}

function byId(file: string, indent: string): Map<string, string> {
  const found = new Map<string, string>();
  let id: string | undefined;
  let day = "";
  const close = () => {
    if (id) found.set(id, day);
    id = undefined;
    day = "";
  };
  for (const row of blame(file)) {
    if (row.text === `${indent}{`) close();
    const match =
      row.text.match(new RegExp(`^${indent}  "id": "([^"]+)"`)) ??
      row.text.match(new RegExp(`^${indent}"([^"]+)": \\{$`));
    if (match) {
      if (id) close();
      id = match[1];
    }
    if (row.day > day) day = row.day;
  }
  close();
  return found;
}

const fileDay = (file: string) =>
  blame(file).reduce((max, row) => (row.day > max ? row.day : max), "");
const latest = (values: Iterable<string>) => [...values].sort().pop() ?? "";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const regionOf = regionIndex(read("data/places.json").places);
const placeTitles = new Map<string, Set<string>>();
const eras: Record<string, string[]> = { ww1: [], interwar: [], ww2: [] };
for (const file of readdirSync("data/titles").filter(
  (name) => name.endsWith(".json") && !name.startsWith("._")
)) {
  const path = `data/titles/${file}`;
  const dates = byId(path, "    ");
  for (const title of read(path).titles as {
    id: string;
    era: string;
    journey: { place: string }[];
  }[]) {
    const day = dates.get(title.id);
    if (!day) throw new Error(`No date for ${title.id}`);
    note(`/films/${title.id}`, day);
    eras[title.era]?.push(day);
    for (const { place } of title.journey) {
      for (const id of [place, regionOf.get(place)]) {
        if (!id) continue;
        note(`/places/${id}`, day);
        placeTitles.set(id, (placeTitles.get(id) ?? new Set()).add(title.id));
      }
    }
  }
}
for (const [id, day] of byId("data/places.json", "    "))
  note(`/places/${id}`, day);

const films = latest(Object.values(eras).flat());
const eventDays = byId("data/events.json", "    ");
const events = latest(eventDays.values());

const CATALOG = "app/globe/setpieces/catalog.ts";
const sceneSources = [
  "i18n/locales/en.setpieces.json",
  "i18n/locales/es.setpieces.json",
].map((file) => byId(file, "      "));
sceneSources.push(byId("app/assets/scenes.json", "  "));
const sceneLines = ["en", "es"].flatMap((code) =>
  blame(`i18n/locales/${code}.events.json`)
);
const sceneDays = new Map<string, string>();
let sceneId = "";
for (const { text, day } of blame(CATALOG)) {
  if (text === "];") sceneId = "";
  sceneId = text.match(/^    id: "([a-z0-9-]+)",$/)?.[1] ?? sceneId;
  if (!sceneId) continue;
  const event = text.match(/^    event: "([^"]+)",$/)?.[1];
  sceneDays.set(
    sceneId,
    latest([
      sceneDays.get(sceneId) ?? "",
      day,
      (event && eventDays.get(event)) ?? "",
    ])
  );
}
for (const [id, day] of sceneDays)
  note(
    `/events/${id}`,
    latest([
      day,
      ...sceneSources.map((source) => source.get(id) ?? ""),
      ...sceneLines
        .filter(({ text }) => text.startsWith(`      "${id}": "`))
        .map((line) => line.day),
    ])
  );
const scenes = latest(
  [...sceneDays.keys()].map((id) => days[`/events/${id}`]!)
);
const shorts = latest([
  fileDay("app/pages/curiosities.vue"),
  ...(read("data/shorts.json") as { publishedAt: string }[]).map((short) =>
    short.publishedAt.slice(0, 10)
  ),
]);
for (const [era, list] of Object.entries(eras))
  note(`/era/${era}`, latest(list));
note("/films", films);
note("/places", films);
note("/timeline", events);
note("/events", latest([scenes, fileDay("data/answers.json")]));
note("/curiosities", shorts);
note(
  "/",
  latest([films, events, scenes, shorts, fileDay("app/pages/index.vue")])
);
note("/about", fileDay("app/pages/about.vue"));
note("/privacy", fileDay("app/pages/privacy.vue"));

const sorted = Object.fromEntries(
  Object.entries(days)
    .filter(
      ([path]) =>
        !path.startsWith("/places/") ||
        (placeTitles.get(path.slice(8))?.size ?? 0) >= 2
    )
    .sort(([a], [b]) => a.localeCompare(b))
);
writeFileSync("shared/lastmod.json", `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`lastmod: ${Object.keys(sorted).length} pages`);
