import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locale, PlacesFile, TitlesFile } from "../../types/data";

const ROOT = join(import.meta.dir, "..", "..");
const DIST = join(ROOT, "dist/public");
const SITE = "https://ww2.stevenacz.com";
const TITLE_MAX = 60;
const MIN_TIMELINE_PLACES = 30;
const MIN_ERA_PLACES = 8;
const LINKED_PLACES = ["dunkirk", "stalingrad", "moscow", "new-york"];
const LOCALES: Locale[] = ["en", "es"];
const errors: string[] = [];

const readJson = <T>(path: string) =>
  JSON.parse(readFileSync(join(ROOT, path), "utf8")) as T;
const { places } = readJson<PlacesFile>("data/places.json");
const titles = readdirSync(join(ROOT, "data/titles"))
  .filter((file) => file.endsWith(".json") && !file.startsWith("._"))
  .flatMap((file) => readJson<TitlesFile>(`data/titles/${file}`).titles);

const prefix = (locale: Locale) => (locale === "es" ? "/es" : "");
const decode = (text: string) =>
  text
    .replace(/<[^>]*>/g, "")
    .replace(/&#(x?)([\da-f]+);/gi, (_, hex, code) =>
      String.fromCodePoint(parseInt(code, hex ? 16 : 10))
    )
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
const read = (path: string) =>
  readFileSync(join(DIST, path, "index.html"), "utf8");
const titleOf = (html: string) =>
  decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
const descriptionOf = (html: string) =>
  decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "");
const headingsOf = (html: string) =>
  [...html.matchAll(/<h([12])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((match) => ({
    level: match[1]!,
    text: decode(match[2]!),
  }));
const placeLinks = (html: string, locale: Locale) =>
  new Set(
    [...html.matchAll(/<a\b[^>]*\bhref="([^"?#]+)"/g)]
      .map((match) => match[1]!)
      .filter((href) =>
        new RegExp(`^${prefix(locale)}/places/[^/]+/$`).test(href)
      )
  );

if (!existsSync(join(DIST, "index.html"))) {
  console.error("ERROR dist/public is missing: run bun run generate first");
  process.exit(1);
}

const lines: string[] = [];
for (const locale of LOCALES) {
  const base = prefix(locale);
  const placeIds = readdirSync(join(DIST, base, "places"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const pages = [
    "/",
    "/films/",
    "/timeline/",
    "/about/",
    "/places/",
    "/era/ww1/",
    "/era/interwar/",
    "/era/ww2/",
    ...titles.map(({ id }) => `/films/${id}/`),
    ...placeIds.map((id) => `/places/${id}/`),
  ].map((path) => `${base}${path}`);

  const bareNames = new Map(
    titles.map((title) => [
      `${base}/films/${title.id}/`,
      `${(locale === "es" && title.titleEs) || title.title} (${title.year})`,
    ])
  );
  const seen = new Map<string, string>();
  let suffixed = 0;
  for (const path of pages) {
    const html = read(path);
    const title = titleOf(html);
    if (!title) errors.push(`${path}: missing title`);
    if (title.length > TITLE_MAX && title !== bareNames.get(path))
      errors.push(`${path}: title has ${title.length} characters: ${title}`);
    if (seen.has(title))
      errors.push(`${path}: same title as ${seen.get(title)}: ${title}`);
    seen.set(title, path);
    if (bareNames.has(path) && title.startsWith(`${bareNames.get(path)}: `))
      suffixed++;
    if (!html.includes(`<link rel="canonical" href="${SITE}${path}"`))
      errors.push(`${path}: canonical does not match the page`);
  }

  for (const id of placeIds) {
    const path = `${base}/places/${id}/`;
    const html = read(path);
    const title = titleOf(html);
    const description = descriptionOf(html);
    const headings = headingsOf(html);
    const { name, inName, preposition = "in" } = places[id] ?? {};
    if (!name) {
      errors.push(`${path}: no name in data/places.json`);
      continue;
    }
    const inside = `${locale === "es" ? "en" : preposition} ${(inName ?? name)[locale]}`;
    if (!headings.some(({ text }) => text.endsWith(` ${inside}`)))
      errors.push(`${path}: no heading says "${inside}"`);
    if (!description.includes(` ${inside}`))
      errors.push(`${path}: description does not say "${inside}"`);
    const texts = [title, description, ...headings.map(({ text }) => text)];
    if (inName && inName[locale] !== name[locale])
      for (const text of texts)
        if (
          new RegExp(
            `\\b(in|on|at|around|en) ${name[locale].replace(/[.()]/g, "\\$&")}`
          ).test(text)
        )
          errors.push(`${path}: article missing in "${text}"`);
    lines.push(
      [
        path,
        `T: ${title}`,
        ...headings.map(({ level, text }) => `H${level}: ${text}`),
        `D: ${description}`,
      ].join(" | ")
    );
  }

  const timeline = placeLinks(read(`${base}/timeline/`), locale);
  if (timeline.size <= MIN_TIMELINE_PLACES)
    errors.push(
      `${base}/timeline/: ${timeline.size} place links, needs more than ${MIN_TIMELINE_PLACES}`
    );
  const eras = ["ww1", "interwar", "ww2"].map((era) => {
    const html = read(`${base}/era/${era}/`);
    const links = placeLinks(html, locale);
    if (/>\s*1 (titles|títulos)\b/.test(html))
      errors.push(`${base}/era/${era}/: plural count for one title`);
    if (links.size < MIN_ERA_PLACES)
      errors.push(`${base}/era/${era}/: only ${links.size} place links`);
    return links;
  });
  const regions = Object.keys(places).filter((id) => places[id]?.includes);
  for (const id of [...regions, ...LINKED_PLACES]) {
    const target = `${base}/places/${id}/`;
    if (!timeline.has(target))
      errors.push(`${base}/timeline/: no link to ${target}`);
    if (!eras.some((links) => links.has(target)))
      errors.push(`${base}/era/: no era page links to ${target}`);
  }

  for (const [region, place] of Object.entries(places)) {
    if (!place.includes) continue;
    const members = new Set([region, ...place.includes]);
    const sources = [
      `${base}/places/`,
      ...titles
        .filter(({ journey }) =>
          journey.some((stop) => members.has(stop.place))
        )
        .map(({ id }) => `${base}/films/${id}/`),
    ];
    for (const source of sources)
      if (!placeLinks(read(source), locale).has(`${base}/places/${region}/`))
        errors.push(`${source}: no link to the ${region} page`);
  }

  const sitemap = readFileSync(
    join(DIST, "__sitemap__", locale === "es" ? "es.xml" : "en-US.xml"),
    "utf8"
  );
  const entries = new Map(
    [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => [
      match[1]!.match(/<loc>([^<]+)<\/loc>/)?.[1] ?? "",
      match[1]!,
    ])
  );
  if (entries.size !== pages.length)
    errors.push(
      `${locale} sitemap: ${entries.size} URLs, the site has ${pages.length}`
    );
  for (const path of pages) {
    const entry = entries.get(`${SITE}${path}`);
    if (!entry) {
      errors.push(`${locale} sitemap: missing ${path}`);
      continue;
    }
    const neutral = path.slice(base.length);
    for (const url of [`${SITE}${neutral}`, `${SITE}/es${neutral}`])
      if (!entry.includes(`href="${url}"`))
        errors.push(`${locale} sitemap: ${path} has no alternate ${url}`);
  }

  console.log(
    `${locale}: ${pages.length} pages, ${placeIds.length} places, ${suffixed}/${titles.length} film titles with suffix, ${timeline.size} places on the timeline, ${eras.map(({ size }) => size).join("/")} on the eras, ${entries.size} sitemap URLs`
  );
}

const notFound = readFileSync(join(DIST, "404.html"), "utf8").replace(
  /<script\b[\s\S]*?<\/script>/g,
  ""
);
for (const [what, pattern] of [
  ["title", /<title>[^<|]+\| WW2 Film Map<\/title>/],
  ["noindex", /<meta name="robots" content="noindex/],
  ["English home link", /<a\b[^>]*href="\/"/],
  ["Spanish home link", /<a\b[^>]*href="\/es\/"/],
] as const)
  if (!pattern.test(notFound)) errors.push(`404.html: missing ${what}`);

if (process.argv.includes("--places")) console.log(lines.join("\n"));
if (errors.length) {
  for (const error of errors) console.error(`ERROR ${error}`);
  console.error(`${errors.length} error(s)`);
  process.exit(1);
}
console.log("seo ok");
