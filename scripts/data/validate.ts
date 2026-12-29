// Usage: bun scripts/data/validate.ts            (all data files)
//        bun scripts/data/validate.ts data/titles/ww1.json data/operations/europe.json
// Exits 1 on any error; warnings are printed but do not fail.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import type {
  EventsFile,
  FrontsFile,
  Locale,
  Localized,
  OperationsFile,
  PlacesFile,
  Title,
  TitlesFile,
} from "../../types/data";
import type {
  FilmingFile,
  GuidesFile,
  WatchFile,
  WatchOffer,
  WatchSources,
} from "../../types/watch";
import {
  AIR_CRAFTS,
  CARRIER_CRAFTS,
  CRAFT_IDS,
  SHIP_CRAFTS,
  SUBMARINE_CRAFTS,
  type CraftId,
} from "../../shared/crafts";

const ROOT = join(import.meta.dir, "../..");
const ERA = ["ww1", "interwar", "ww2"];
const THEATERS = [
  "western-europe",
  "eastern-europe",
  "mediterranean",
  "atlantic",
  "pacific",
  "asia",
  "americas",
];
const TAGS = [
  "combat",
  "holocaust",
  "resistance",
  "espionage",
  "air",
  "naval",
  "home-front",
  "prisoners",
  "civil-war",
  "politics",
  "biography",
  "true-story",
  "animation",
  "documentary",
  "comedy",
  "romance",
];
const STOP_KINDS = [
  "battle",
  "city",
  "front",
  "camp",
  "sea",
  "landing",
  "base",
  "home",
  "journey",
];
const CATEGORIES = [
  "war",
  "battle",
  "politics",
  "diplomacy",
  "holocaust",
  "home-front",
  "technology",
  "naval",
  "air",
];
const FACTIONS = [
  "entente",
  "central",
  "allies",
  "axis",
  "soviet",
  "republican",
  "nationalist",
  "neutral",
];
const UNITS = [
  "tank",
  "infantry",
  "ship",
  "carrier",
  "submarine",
  "fighter",
  "bomber",
];
const UNIT_CRAFTS: Partial<Record<string, readonly CraftId[]>> = {
  ship: SHIP_CRAFTS,
  carrier: CARRIER_CRAFTS,
  submarine: SUBMARINE_CRAFTS,
  fighter: AIR_CRAFTS,
  bomber: AIR_CRAFTS,
};
const ERA_RANGE: Record<string, [string, string]> = {
  ww1: ["1914-06", "1919-06"],
  interwar: ["1917-01", "1939-09"],
  ww2: ["1937-07", "1945-12"],
};

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`${where}: ${msg}`);
const warn = (where: string, msg: string) => warnings.push(`${where}: ${msg}`);

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE = /^(\d{4})(-(0[1-9]|1[0-2]))?(-(0[1-9]|[12]\d|3[01]))?$/;

function monthKey(date: string): string {
  const [y, m = "01"] = date.split("-");
  return `${y}-${m}`;
}

function checkDate(where: string, value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) {
    err(where, `invalid date ${JSON.stringify(value)}`);
    return false;
  }
  const year = Number(value.slice(0, 4));
  if (year < 1900 || year > 1950)
    warn(where, `date ${value} outside 1900-1950`);
  return true;
}

function checkText(where: string, value: unknown, min: number, max: number) {
  if (typeof value !== "string" || value.trim().length === 0) {
    err(where, "missing text");
    return;
  }
  if (value.length < min) warn(where, `short text (${value.length} < ${min})`);
  if (value.length > max) warn(where, `long text (${value.length} > ${max})`);
  if (/\s{2,}|^\s|\s$/.test(value)) warn(where, "stray whitespace");
}

function checkLocalized(where: string, value: any, min: number, max: number) {
  if (!value || typeof value !== "object") {
    err(where, "missing {en, es}");
    return;
  }
  checkText(`${where}.en`, value.en, min, max);
  checkText(`${where}.es`, value.es, min, max);
  if (value.en && value.en === value.es && value.en.length > 20)
    warn(where, "Spanish text equals English text");
}

function checkCoords(where: string, value: unknown) {
  if (
    !Array.isArray(value) ||
    value.length !== 2 ||
    !value.every((n) => typeof n === "number" && Number.isFinite(n))
  ) {
    err(where, `invalid coordinates ${JSON.stringify(value)}`);
    return;
  }
  const [lon, lat] = value as [number, number];
  if (lon < -180 || lon > 180) err(where, `longitude ${lon} out of range`);
  if (lat < -85 || lat > 85) err(where, `latitude ${lat} out of range`);
}

function checkUrl(
  where: string,
  value: unknown,
  prefix: string,
  required: boolean
) {
  if (value == null) {
    if (required) err(where, "missing URL");
    return;
  }
  if (typeof value !== "string" || !value.startsWith(prefix))
    err(where, `URL must start with ${prefix}`);
}

function readJson<T>(path: string): T | undefined {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch (e) {
    err(path, `invalid JSON: ${(e as Error).message}`);
    return undefined;
  }
}

const seenIds = new Map<string, string>();
const seenTmdb = new Map<string, string>();

function checkTitle(file: string, t: Title) {
  const w = `${file} ${t.id ?? "?"}`;
  if (!t.id || !/^[a-z0-9]+(-[a-z0-9]+)*-\d{4}$/.test(t.id))
    err(w, "id must be kebab-case ending in the release year");
  if (seenIds.has(t.id)) err(w, `duplicate id (also in ${seenIds.get(t.id)})`);
  seenIds.set(t.id, file);
  if (!["film", "series"].includes(t.kind)) err(w, "kind must be film|series");
  checkText(`${w}.title`, t.title, 1, 120);
  checkText(`${w}.titleEs`, t.titleEs, 1, 140);
  if (!Number.isInteger(t.year) || t.year < 1915 || t.year > 2026)
    err(w, `year ${t.year} out of range`);
  if (t.id && t.year && !t.id.endsWith(String(t.year)))
    err(w, "id year must match release year");
  if (t.endYear != null && t.endYear < t.year) err(w, "endYear < year");
  if (t.kind === "series" && t.seasons == null)
    warn(w, "series without seasons");
  if (!ERA.includes(t.era)) err(w, `era ${t.era}`);
  if (
    checkDate(`${w}.period.start`, t.period?.start) &&
    checkDate(`${w}.period.end`, t.period?.end)
  ) {
    if (monthKey(t.period.start) > monthKey(t.period.end))
      err(w, "period start after end");
    const range = ERA_RANGE[t.era];
    if (
      range &&
      (monthKey(t.period.end) < range[0] || monthKey(t.period.start) > range[1])
    )
      warn(
        w,
        `period ${t.period.start}..${t.period.end} does not overlap era ${t.era}`
      );
  }
  if (!Array.isArray(t.theaters) || t.theaters.length === 0)
    err(w, "theaters empty");
  t.theaters?.forEach(
    (x) => THEATERS.includes(x) || err(w, `unknown theater ${x}`)
  );
  if (!Array.isArray(t.tags) || t.tags.length === 0) err(w, "tags empty");
  t.tags?.forEach((x) => TAGS.includes(x) || err(w, `unknown tag ${x}`));
  if (typeof t.gold !== "boolean") err(w, "gold must be boolean");
  if (t.gold) checkLocalized(`${w}.goldReason`, t.goldReason, 20, 220);
  if (!t.directors?.length) err(w, "directors empty");
  if (!t.countries?.length) err(w, "countries empty");
  t.countries?.forEach(
    (c) => /^[A-Z]{2}$/.test(c) || err(w, `country ${c} must be ISO alpha-2`)
  );
  if (!t.languages?.length) err(w, "languages empty");
  t.languages?.forEach(
    (l) => /^[a-z]{2,3}$/.test(l) || err(w, `language ${l} must be ISO 639`)
  );
  if (!Number.isInteger(t.ids?.tmdb) || t.ids.tmdb <= 0)
    err(w, "ids.tmdb must be a positive integer");
  if (!["movie", "tv"].includes(t.ids?.tmdbType))
    err(w, "ids.tmdbType must be movie|tv");
  if (t.kind === "series" && t.ids?.tmdbType !== "tv")
    warn(w, "series usually has tmdbType tv");
  if (!/^tt\d{7,8}$/.test(t.ids?.imdb ?? ""))
    err(w, "ids.imdb must look like tt1234567");
  if (t.ids?.wikidata && !/^Q\d+$/.test(t.ids.wikidata))
    err(w, "ids.wikidata must look like Q123");
  const tmdbKey = `${t.ids?.tmdbType}:${t.ids?.tmdb}`;
  if (seenTmdb.has(tmdbKey))
    err(w, `duplicate TMDB ${tmdbKey} (also ${seenTmdb.get(tmdbKey)})`);
  seenTmdb.set(tmdbKey, t.id);
  checkUrl(
    `${w}.links.wikipediaEn`,
    t.links?.wikipediaEn,
    "https://en.wikipedia.org/wiki/",
    true
  );
  checkUrl(
    `${w}.links.wikipediaEs`,
    t.links?.wikipediaEs,
    "https://es.wikipedia.org/wiki/",
    false
  );
  checkUrl(`${w}.links.fandom`, t.links?.fandom, "https://", false);
  checkUrl(`${w}.links.official`, t.links?.official, "https://", false);
  checkLocalized(`${w}.synopsis`, t.synopsis, 80, 420);
  const h = t.history;
  if (!h || !Array.isArray(h.en) || !Array.isArray(h.es) || h.en.length === 0) {
    err(w, "history needs en[] and es[]");
  } else {
    if (h.en.length !== h.es.length)
      err(w, "history en/es paragraph counts differ");
    if (h.en.length > 3) warn(w, "more than 3 history paragraphs");
    h.en.forEach((p, i) => checkText(`${w}.history.en[${i}]`, p, 150, 900));
    h.es.forEach((p, i) => checkText(`${w}.history.es[${i}]`, p, 150, 1000));
  }
  if (!Array.isArray(t.journey) || t.journey.length === 0) {
    err(w, "journey empty");
    return;
  }
  const primaries = t.journey.filter((s) => s.primary).length;
  if (primaries !== 1)
    err(w, `journey needs exactly one primary stop (has ${primaries})`);
  let prev = "";
  t.journey.forEach((s, i) => {
    const sw = `${w}.journey[${i}]`;
    if (!s.place || !KEBAB.test(s.place)) err(sw, "place must be kebab-case");
    checkLocalized(`${sw}.name`, s.name, 2, 80);
    checkCoords(`${sw}.coordinates`, s.coordinates);
    if (checkDate(`${sw}.date`, s.date)) {
      const m = monthKey(s.date);
      if (prev && m < prev)
        warn(sw, `date ${s.date} earlier than previous stop`);
      prev = m;
    }
    if (!STOP_KINDS.includes(s.kind)) err(sw, `unknown kind ${s.kind}`);
    checkLocalized(`${sw}.story`, s.story, 30, 320);
    if (s.history) checkLocalized(`${sw}.history`, s.history, 30, 320);
  });
}

function checkTitles(path: string) {
  const data = readJson<TitlesFile>(path);
  if (!data) return;
  if (!Array.isArray(data.titles)) return err(path, "missing titles[]");
  data.titles.forEach((t) => checkTitle(path, t));
  console.log(`${path}: ${data.titles.length} titles`);
}

function checkEvents(path: string) {
  const data = readJson<EventsFile>(path);
  if (!data) return;
  const ids = new Set<string>();
  data.events.forEach((e) => {
    const w = `${path} ${e.id}`;
    if (!KEBAB.test(e.id ?? "")) err(w, "id must be kebab-case");
    if (ids.has(e.id)) err(w, "duplicate id");
    ids.add(e.id);
    checkDate(`${w}.date`, e.date);
    if (e.endDate) checkDate(`${w}.endDate`, e.endDate);
    if (!ERA.includes(e.era)) err(w, `era ${e.era}`);
    if (!CATEGORIES.includes(e.category)) err(w, `category ${e.category}`);
    checkLocalized(`${w}.title`, e.title, 3, 90);
    checkLocalized(`${w}.summary`, e.summary, 60, 480);
    if (e.coordinates) checkCoords(`${w}.coordinates`, e.coordinates);
    if (e.place) checkLocalized(`${w}.place`, e.place, 2, 80);
    checkUrl(
      `${w}.wikipediaEn`,
      e.wikipediaEn,
      "https://en.wikipedia.org/wiki/",
      true
    );
    checkUrl(
      `${w}.wikipediaEs`,
      e.wikipediaEs,
      "https://es.wikipedia.org/wiki/",
      false
    );
    e.sources?.forEach((source, i) => {
      checkUrl(`${w}.sources[${i}]`, source, "https://", true);
      if (source.includes("wikipedia.org"))
        err(w, "sources are for references other than Wikipedia");
    });
  });
  console.log(`${path}: ${data.events.length} events`);
}

function checkOperations(path: string) {
  const data = readJson<OperationsFile>(path);
  if (!data) return;
  const ids = new Set<string>();
  data.operations.forEach((o) => {
    const w = `${path} ${o.id}`;
    if (!KEBAB.test(o.id ?? "")) err(w, "id must be kebab-case");
    if (ids.has(o.id)) err(w, "duplicate id");
    ids.add(o.id);
    if (!ERA.includes(o.era)) err(w, `era ${o.era}`);
    checkLocalized(`${w}.name`, o.name, 3, 90);
    checkLocalized(`${w}.summary`, o.summary, 40, 360);
    if (!FACTIONS.includes(o.faction)) err(w, `faction ${o.faction}`);
    if (!UNITS.includes(o.unit)) err(w, `unit ${o.unit}`);
    if (!Number.isInteger(o.count) || o.count < 1 || o.count > 6)
      err(w, "count must be 1-6");
    if (
      checkDate(`${w}.start`, o.start) &&
      checkDate(`${w}.end`, o.end) &&
      o.start > o.end
    )
      err(w, "start after end");
    if (!Array.isArray(o.path) || o.path.length < 2)
      err(w, "path needs 2+ points");
    for (const key of ["craft", "escort", "foe"] as const)
      if (o[key] !== undefined && !CRAFT_IDS.includes(o[key]))
        err(w, `${key} ${o[key]}`);
    const fits = UNIT_CRAFTS[o.unit];
    if (o.craft && !fits?.includes(o.craft))
      err(w, `craft ${o.craft} does not fit unit ${o.unit}`);
    if ((o.escort || o.foe) && !fits)
      err(w, `escort and foe need a ship or aircraft, not ${o.unit}`);
    if (o.oneWay !== undefined) {
      if (o.oneWay !== true) err(w, "oneWay must be true or absent");
      if (!o.loop || fits !== AIR_CRAFTS)
        err(w, "oneWay is only for looping aircraft");
    }
    o.path?.forEach((p, i) => checkCoords(`${w}.path[${i}]`, p));
  });
  console.log(`${path}: ${data.operations.length} operations`);
}

function checkFronts(path: string) {
  const data = readJson<FrontsFile>(path);
  if (!data) return;
  data.frontlines.forEach((f) => {
    const w = `${path} frontline ${f.id}`;
    if (!KEBAB.test(f.id ?? "")) err(w, "id must be kebab-case");
    checkLocalized(`${w}.name`, f.name, 3, 90);
    let prev = "";
    f.snapshots.forEach((s, i) => {
      if (checkDate(`${w}.snapshots[${i}].date`, s.date)) {
        if (prev && s.date < prev) err(w, "snapshots must be sorted by date");
        prev = s.date;
      }
      if (!Array.isArray(s.line) || s.line.length < 2)
        err(w, `snapshot ${i} needs 2+ points`);
      s.line?.forEach((p, j) =>
        checkCoords(`${w}.snapshots[${i}].line[${j}]`, p)
      );
    });
  });
  console.log(`${path}: ${data.frontlines.length} frontlines`);
}

interface Short {
  id: string;
  youtubeId: string;
  lang: Locale;
  dubs?: Locale[];
  title: Localized;
  hook: Localized;
  cover: string;
  topics: string[];
  publishedAt: string;
}

const SHORT_COVER = { width: 405, height: 720, maxBytes: 90_000 };
const UI_BANNED = /[#—·«»]|\s\/\s|\p{Extended_Pictographic}/u;

function webpSize(path: string): [number, number] | undefined {
  const b = readFileSync(path);
  if (b.toString("latin1", 8, 16) !== "WEBPVP8 ") return undefined;
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

function checkShorts(path: string) {
  const data = readJson<Short[]>(path);
  if (!data) return;
  if (!Array.isArray(data)) return err(path, "root must be an array");
  const titles = jsonFiles("data/titles").flatMap(
    (file) => readJson<TitlesFile>(file)?.titles ?? []
  );
  const events = readJson<EventsFile>(join(ROOT, "data/events.json"))?.events;
  const regions = readJson<PlacesFile>(join(ROOT, "data/places.json"))?.places;
  const visits = new Map<string, number>();
  for (const t of titles)
    for (const place of new Set(t.journey.map((stop) => stop.place)))
      visits.set(place, (visits.get(place) ?? 0) + 1);
  const topics = new Set([
    ...ERA,
    ...titles.map((t) => t.id),
    ...(events ?? []).map((e) => e.id),
    ...[...visits].filter(([, count]) => count >= 2).map(([id]) => id),
    ...Object.entries(regions ?? {})
      .filter(([, place]) => place.includes)
      .map(([id]) => id),
  ]);
  const seen = new Set<string>();
  data.forEach((s) => {
    const w = `${path} ${s.id ?? "?"}`;
    if (!KEBAB.test(s.id ?? "")) err(w, "id must be kebab-case");
    if (!/^[\w-]{11}$/.test(s.youtubeId ?? "")) err(w, "invalid youtubeId");
    for (const key of [s.id, s.youtubeId]) {
      if (seen.has(key)) err(w, `duplicate ${key}`);
      seen.add(key);
    }
    if (!["en", "es"].includes(s.lang)) err(w, "lang must be en|es");
    s.dubs?.forEach(
      (l) =>
        (["en", "es"].includes(l) && l !== s.lang) || err(w, `invalid dub ${l}`)
    );
    checkLocalized(`${w}.title`, s.title, 10, 100);
    checkLocalized(`${w}.hook`, s.hook, 40, 160);
    for (const text of [s.title, s.hook].flatMap((x) => [x?.en, x?.es]))
      if (UI_BANNED.test(text ?? "")) err(w, `banned character in "${text}"`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.publishedAt ?? ""))
      err(w, "publishedAt must be YYYY-MM-DD");
    if (!s.topics?.some((topic) => ERA.includes(topic)))
      err(w, "topics need an era");
    if (new Set(s.topics).size !== s.topics?.length) err(w, "repeated topic");
    s.topics?.forEach(
      (topic) => topics.has(topic) || err(w, `unknown topic ${topic}`)
    );
    const file = join(ROOT, "public", s.cover ?? "");
    if (!s.cover?.startsWith("/img/shorts/") || !existsSync(file)) {
      err(w, "cover file not found");
      return;
    }
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    if (s.cover !== `/img/shorts/${s.id}-${hash.slice(0, 8)}.webp`)
      err(w, `cover must be ${s.id}-${hash.slice(0, 8)}.webp`);
    const size = webpSize(file);
    if (size?.[0] !== SHORT_COVER.width || size[1] !== SHORT_COVER.height)
      err(w, `cover must be a 405x720 lossy WebP, got ${size ?? "other"}`);
    if (statSync(file).size > SHORT_COVER.maxBytes) warn(w, "heavy cover");
  });
  console.log(`${path}: ${data.length} shorts`);
}

const COMMON_NOUN = {
  en: /^(the (?!hague)|strait|river|gulf|bay|forest|sea|north|south|english|arctic)\b| (pass|front|route|forest|channel|lair|sea|desert)$/i,
  es: /^(el (?!cairo|alamein)|la (?!rochelle|haya)|estrecho|playa|bosque|paso|río|canal|frente|lago|ruta|velódromo|atlántico|mar|bahía|golfo|isla|desierto|stalag)\b/i,
};

function checkPlaces(path: string) {
  const data = readJson<PlacesFile>(path);
  if (!data) return;
  const stops = new Set(
    jsonFiles("data/titles").flatMap(
      (file) =>
        readJson<TitlesFile>(file)?.titles.flatMap((t) =>
          t.journey.map((stop) => stop.place)
        ) ?? []
    )
  );
  const regions = new Map<string, string>();
  for (const [id, place] of Object.entries(data.places)) {
    const w = `${path} ${id}`;
    if (!KEBAB.test(id)) err(w, "id must be kebab-case");
    if (!stops.has(id) && !place.includes) err(w, "no title has this place");
    checkLocalized(`${w}.name`, place.name, 2, 80);
    if (place.coordinates) checkCoords(`${w}.coordinates`, place.coordinates);
    if (place.preposition && !["on", "at"].includes(place.preposition))
      err(w, `unknown preposition ${place.preposition}`);
    for (const locale of ["en", "es"] as const) {
      const name = place.name?.[locale] ?? "";
      const inName = place.inName?.[locale];
      if (!inName && COMMON_NOUN[locale].test(name))
        err(w, `"${name}" needs inName.${locale}`);
      if (inName && !inName.toLowerCase().endsWith(name.toLowerCase()))
        err(w, `inName.${locale} must end with "${name}"`);
    }
    for (const member of place.includes ?? []) {
      const mw = `${w}.includes ${member}`;
      if (!stops.has(member)) err(mw, "no title has this place");
      if (regions.has(member)) err(mw, `already in ${regions.get(member)}`);
      regions.set(member, id);
    }
  }
  console.log(`${path}: ${Object.keys(data.places).length} places`);
}

const OFFER_TYPES = ["free", "ads", "sub", "rent", "buy"];
const WATCH_HOSTS = [
  "www.youtube.com",
  "commons.wikimedia.org",
  "www.netflix.com",
  "www.hbomax.com",
  "tv.apple.com",
  "itunes.apple.com",
  "www.justwatch.com",
  "www.themoviedb.org",
  "www.criterion.com",
  "archive.org",
];

function titleIds(): Set<string> {
  return new Set(
    jsonFiles("data/titles").flatMap(
      (file) => readJson<TitlesFile>(file)?.titles.map((t) => t.id) ?? []
    )
  );
}

function checkHost(where: string, value: unknown, hosts: string[]) {
  const filled = String(value).replace(/\{(cc|CC|q)\}/g, "pe");
  if (!URL.canParse(filled)) return err(where, `invalid URL ${value}`);
  const { protocol, hostname } = new URL(filled);
  if (protocol !== "https:") err(where, "URL must be https");
  if (!hosts.includes(hostname)) err(where, `host ${hostname} not allowed`);
}

function checkUiText(where: string, value: Localized | undefined) {
  checkLocalized(where, value, 4, 160);
  for (const text of [value?.en, value?.es])
    if (UI_BANNED.test(text ?? "")) err(where, `banned character in "${text}"`);
}

function checkOffer(w: string, o: WatchOffer, file: WatchFile) {
  if (!OFFER_TYPES.includes(o.type)) err(w, `unknown type ${o.type}`);
  if (!file.providers[o.provider]) err(w, `unknown provider ${o.provider}`);
  if (!file.sources[o.via]) err(w, `unknown source ${o.via}`);
  if (Number.isNaN(Date.parse(o.checkedAt))) err(w, "invalid checkedAt");
  if (Date.parse(o.checkedAt) > Date.now() + 86_400_000)
    err(w, "checkedAt is in the future");
  if (o.in !== "*" && (!Array.isArray(o.in) || !o.in.length))
    err(w, 'in must be "*" or a list of countries');
  if (Array.isArray(o.in))
    for (const cc of o.in)
      if (!file.countries[cc]) err(w, `unknown country ${cc}`);
  for (const link of new Set([o.url, ...(o.parts ?? [])]))
    checkHost(w, link, WATCH_HOSTS);
  if (o.parts && o.parts[0] !== o.url) err(w, "url must be the first part");
  if (o.channel && !file.channels[o.channel])
    err(w, `unknown channel ${o.channel}`);
  if (o.via === "youtube" && !o.channel) err(w, "missing channel");
  if (o.note) checkUiText(`${w}.note`, o.note);
  if ("price" in o || "currency" in o || "priceCurrency" in o)
    err(w, "watch offers must not include prices");
}

function checkWatch(path: string) {
  const data = readJson<WatchFile>(path);
  if (!data) return;
  const ids = titleIds();
  for (const [cc, country] of Object.entries(data.countries)) {
    const w = `${path} countries.${cc}`;
    checkUiText(`${w}.name`, country.name);
    if (![country.search, country.physical].every((u) => u.includes("{q}")))
      err(w, "templates need {q}");
  }
  for (const [id, title] of Object.entries(data.titles)) {
    if (!ids.has(id)) err(`${path} ${id}`, "unknown title");
    const seen = new Set<string>();
    title.offers.forEach((o, i) => {
      const w = `${path} ${id}.offers[${i}]`;
      checkOffer(w, o, data);
      for (const cc of o.in) {
        const key = [o.provider, o.type, cc, o.audio, o.subs, o.channel].join();
        if (seen.has(key)) err(w, `repeats ${o.provider} ${o.type} in ${cc}`);
        seen.add(key);
      }
    });
    title.disc?.forEach((d) => checkHost(`${path} ${id}`, d.url, WATCH_HOSTS));
  }
  for (const [via, source] of Object.entries(data.sources))
    if (via !== "tmdb" && !source.ok)
      warn(path, `${via} failed on the last sync, showing older data`);
  console.log(`${path}: ${Object.keys(data.titles).length} titles`);
}

function checkWatchSources(path: string) {
  const data = readJson<WatchSources>(path);
  if (!data) return;
  const ids = titleIds();
  const checked = Date.parse(data.appleCheckedAt);
  if (!Number.isFinite(checked) || checked > Date.now())
    err(path, "invalid appleCheckedAt");
  const seen = new Map<string, string>();
  const once = (w: string, id: string, key: string) => {
    if (seen.has(key) && seen.get(key) !== id)
      err(w, `${key} already belongs to ${seen.get(key)}`);
    seen.set(key, id);
  };
  for (const [id, entry] of Object.entries(data.titles)) {
    const w = `${path} ${id}`;
    if (!ids.has(id)) err(w, "unknown title");
    entry.apple?.forEach((listing) => {
      const { track, rent, buy } = listing;
      if (
        Object.keys(listing).some(
          (key) => !["track", "rent", "buy"].includes(key)
        )
      )
        err(w, "unexpected Apple listing field");
      if (!rent?.length && !buy?.length) err(w, "missing Apple regions");
      for (const cc of [...(rent ?? []), ...(buy ?? [])])
        if (!data.countries[cc]) err(w, `unknown Apple country ${cc}`);
      if (!/^\d{6,12}$/.test(track)) err(w, `invalid Apple id ${track}`);
      once(w, id, track);
    });
    entry.youtube?.forEach((video) => {
      if (!data.channels[video.channel])
        err(w, `unknown channel ${video.channel}`);
      video.ids.forEach((key) => {
        if (!/^[\w-]{11}$/.test(key)) err(w, `invalid YouTube id ${key}`);
        once(w, id, key);
      });
    });
    entry.editorial?.forEach((o) => {
      if (!URL.canParse(o.evidence)) err(w, "editorial offer needs evidence");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(o.checkedAt))
        err(w, "checkedAt must be YYYY-MM-DD");
      if (Date.now() - Date.parse(o.checkedAt) > 150 * 86_400_000)
        warn(w, `${o.provider} was checked on ${o.checkedAt}, check it again`);
    });
  }
  console.log(`${path}: ${Object.keys(data.titles).length} titles`);
}

function checkFilming(path: string) {
  const data = readJson<FilmingFile>(path);
  if (!data) return;
  const stops = new Map(
    jsonFiles("data/titles")
      .flatMap((file) => readJson<TitlesFile>(file)?.titles ?? [])
      .map((t) => [t.id, new Set(t.journey.map((s) => s.place))])
  );
  for (const [id, entry] of Object.entries(data.titles)) {
    const places = stops.get(id);
    if (!places) {
      err(`${path} ${id}`, "unknown title");
      continue;
    }
    if (!entry.animated && !entry.spots.length)
      err(`${path} ${id}`, "no filming spots");
    const names = new Set<string>();
    entry.spots.forEach((spot, i) => {
      const w = `${path} ${id}.spots[${i}]`;
      for (const text of [spot.name?.en, spot.name?.es])
        if (!text?.trim() || UI_BANNED.test(text))
          err(w, `invalid name "${text}"`);
      if (spot.scene) checkUiText(`${w}.scene`, spot.scene);
      if (names.has(spot.name?.en)) err(w, `repeats ${spot.name.en}`);
      names.add(spot.name?.en);
      checkCoords(`${w}.coordinates`, spot.coordinates);
      if (!/^[A-Z]{2}$/.test(spot.country ?? ""))
        err(w, "country must be ISO alpha-2");
      if (!spot.sources?.length) err(w, "needs a source");
      spot.sources?.forEach((url) => {
        if (!/^https?:\/\//.test(url) || !URL.canParse(url))
          err(w, `invalid source ${url}`);
      });
      if (spot.exact && (new Set(spot.sources).size < 2 || spot.wide))
        err(w, "an exact spot needs two sources and cannot be wide");
      if (spot.atStory && !places.has(spot.atStory))
        err(w, `${spot.atStory} is not a stop of this title`);
    });
  }
  console.log(`${path}: ${Object.keys(data.titles).length} titles`);
}

const GUIDE_ROLES = [
  "start",
  "faithful",
  "awarded",
  "other-side",
  "documentary",
];

function checkGuides(path: string) {
  const data = readJson<GuidesFile>(path);
  if (!data) return;
  const ids = titleIds();
  const events = new Set(
    readJson<EventsFile>(join(ROOT, "data/events.json"))?.events.map(
      (e) => e.id
    )
  );
  const check = (w: string, picks: GuidesFile["events"][string]) => {
    const seen = new Set<string>();
    if (!picks.length) err(w, "empty guide");
    picks.forEach((pick, i) => {
      if (!ids.has(pick.title)) err(w, `unknown title ${pick.title}`);
      if (seen.has(pick.title)) err(w, `repeats ${pick.title}`);
      seen.add(pick.title);
      if (!GUIDE_ROLES.includes(pick.role)) err(w, `unknown role ${pick.role}`);
      checkUiText(`${w}[${i}].why`, pick.why);
    });
  };
  for (const era of ERA)
    check(`${path} ${era}`, data.eras[era as keyof typeof data.eras] ?? []);
  for (const [id, picks] of Object.entries(data.events)) {
    if (!events.has(id)) err(`${path} ${id}`, "unknown event");
    check(`${path} ${id}`, picks);
  }
  console.log(`${path}: ${Object.keys(data.events).length} event guides`);
}

const args = process.argv.slice(2);
const jsonFiles = (dir: string) =>
  existsSync(join(ROOT, dir))
    ? readdirSync(join(ROOT, dir))
        .filter((f) => f.endsWith(".json") && !f.startsWith("._"))
        .map((f) => join(ROOT, dir, f))
    : [];
const all = [
  ...jsonFiles("data/titles"),
  join(ROOT, "data/events.json"),
  ...jsonFiles("data/operations"),
  join(ROOT, "data/fronts.json"),
  join(ROOT, "data/places.json"),
  join(ROOT, "data/shorts.json"),
  join(ROOT, "data/watch.json"),
  join(ROOT, "data/watch-sources.json"),
  join(ROOT, "data/filming.json"),
  join(ROOT, "data/guides.json"),
];
const targets = args.length ? args.map((a) => join(ROOT, a)) : all;

// Duplicate detection needs every title file even when validating one.
if (args.length) {
  all
    .filter((p) => p.includes("/titles/") && !targets.includes(p))
    .forEach((p) => {
      const data = readJson<TitlesFile>(p);
      data?.titles?.forEach((t) => {
        seenIds.set(t.id, p);
        seenTmdb.set(`${t.ids?.tmdbType}:${t.ids?.tmdb}`, t.id);
      });
    });
}

for (const path of targets) {
  if (!existsSync(path)) {
    if (args.length) err(path, "file not found");
    continue;
  }
  if (path.includes("/titles/")) checkTitles(path);
  else if (path.endsWith("events.json")) checkEvents(path);
  else if (path.includes("/operations/")) checkOperations(path);
  else if (path.endsWith("fronts.json")) checkFronts(path);
  else if (path.endsWith("places.json")) checkPlaces(path);
  else if (path.endsWith("shorts.json")) checkShorts(path);
  else if (path.endsWith("watch.json")) checkWatch(path);
  else if (path.endsWith("watch-sources.json")) checkWatchSources(path);
  else if (path.endsWith("filming.json")) checkFilming(path);
  else if (path.endsWith("guides.json")) checkGuides(path);
}

warnings.forEach((w) => console.log(`warn  ${w}`));
errors.forEach((e) => console.log(`ERROR ${e}`));
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
