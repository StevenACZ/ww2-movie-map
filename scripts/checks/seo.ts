import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { adErrors, ADS, ADS_ON } from "../../shared/ads";
import { isPlayable, PAUSED_SCENES } from "../../shared/utils/scenes";
import type {
  EventsFile,
  Locale,
  Localized,
  PlacesFile,
  TitlesFile,
} from "../../types/data";

const ROOT = join(import.meta.dir, "..", "..");
const DIST = join(ROOT, "dist/public");
const SITE = "https://ww2.stevenacz.com";
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;
const PLURAL_FOR_ONE =
  /(?<![\w.,])1 (places|titles|films|events|seasons|lugares|títulos|películas|eventos|temporadas)\b/;
const MIN_TIMELINE_PLACES = 30;
const MIN_ERA_PLACES = 8;
const LINKED_PLACES = ["dunkirk", "stalingrad", "moscow", "new-york"];
const AD_PAGES = /^(\/es)?\/(films|events|era|places)\/[^/]+\/$/;
const WATCH_PRICE = /"(?:price|priceCurrency|currency)"\s*:/;
const LOCALES: Locale[] = ["en", "es"];
const errors: string[] = [];

errors.push(...adErrors().map((error) => `shared/ads.ts: ${error}`));
if (ADS.test) errors.push("shared/ads.ts: test ads are on, and they never pay");

const readJson = <T>(path: string) =>
  JSON.parse(readFileSync(join(ROOT, path), "utf8")) as T;
const { places } = readJson<PlacesFile>("data/places.json");
const titles = readdirSync(join(ROOT, "data/titles"))
  .filter((file) => file.endsWith(".json") && !file.startsWith("._"))
  .flatMap((file) => readJson<TitlesFile>(`data/titles/${file}`).titles);

const sceneIds = [
  ...readFileSync(
    join(ROOT, "app/globe/setpieces/catalog.ts"),
    "utf8"
  ).matchAll(/\n    id: "([a-z0-9-]+)",/g),
].map((match) => match[1]!);

const answers =
  readJson<{ id: string; q: Localized; a: Localized; links: string[] }[]>(
    "data/answers.json"
  );
const inScene = new Set(
  answers.find(({ id }) => id === "which-events")?.links ?? []
);
for (const id of sceneIds) {
  if (inScene.has(`/events/${id}/`) !== isPlayable(id))
    errors.push(
      `data/answers.json: which-events ${isPlayable(id) ? "does not name" : "offers the paused"} ${id}`
    );
  const retired = existsSync(join(ROOT, `app/globe/setpieces/scenes/${id}.ts`));
  if (retired === isPlayable(id))
    errors.push(
      `shared/utils/scenes.ts: ${id} ${retired ? "runs on the retired engine, so it goes in" : "has its new scene, so it leaves"} PAUSED_SCENES`
    );
}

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
const journeyPlaces = (html: string) =>
  new Set(
    [...html.matchAll(/<h3 class="stop__name"[^>]*>([\s\S]*?)<\/h3>/g)].map(
      (match) =>
        decode(
          match[1]!.replace(/<span class="visually-hidden"[\s\S]*?<\/span>/, "")
        )
    )
  ).size;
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

const llms = readFileSync(join(DIST, "llms.txt"), "utf8");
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
    "/events/",
    ...sceneIds.map((id) => `/events/${id}/`),
    "/curiosities/",
    "/films/",
    "/timeline/",
    "/about/",
    "/privacy/",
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
  let withAd = 0;
  for (const path of pages) {
    const html = read(path);
    const payload = readFileSync(join(DIST, path, "_payload.json"), "utf8");
    if (WATCH_PRICE.test(payload)) errors.push(`${path}: price in page data`);
    for (const [, json] of html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
    ))
      if (json?.includes('"WatchAction"') && WATCH_PRICE.test(json))
        errors.push(`${path}: price in a watch action`);
    const title = titleOf(html);
    if (!title) errors.push(`${path}: missing title`);
    if (title.length > TITLE_MAX && title !== bareNames.get(path))
      errors.push(`${path}: title has ${title.length} characters: ${title}`);
    const description = descriptionOf(html);
    if (!description || description.length > DESCRIPTION_MAX)
      errors.push(`${path}: description has ${description.length} characters`);
    const h1 = headingsOf(html).filter(({ level }) => level === "1").length;
    if (h1 !== 1) errors.push(`${path}: ${h1} h1 headings`);
    const plural = PLURAL_FOR_ONE.exec(html)?.[0];
    if (plural) errors.push(`${path}: says "${plural}"`);
    if (
      locale === "es" &&
      />\s*(Foto: )?(Public domain|Unknown author)/.test(html)
    )
      errors.push(`${path}: photo credit in English`);
    const ads = html.match(/<aside class="ad /g)?.length ?? 0;
    if (ads > (ADS_ON && AD_PAGES.test(path) ? 1 : 0))
      errors.push(`${path}: ${ads} ad slots`);
    withAd += ads;
    if (!html.includes(`href="${base}/privacy/"`))
      errors.push(`${path}: no link to the privacy page`);
    if (/"@type":"(Event|VideoObject)"/.test(html))
      errors.push(`${path}: structured data the page cannot back`);
    for (const id of PAUSED_SCENES)
      if (html.includes(`?event=${id}"`))
        errors.push(`${path}: plays the paused scene ${id}`);
    if (seen.has(title))
      errors.push(`${path}: same title as ${seen.get(title)}: ${title}`);
    seen.set(title, path);
    if (bareNames.has(path) && title.startsWith(`${bareNames.get(path)}: `))
      suffixed++;
    if (!html.includes(`<link rel="canonical" href="${SITE}${path}"`))
      errors.push(`${path}: canonical does not match the page`);
  }

  const [, onePlace, manyPlaces] = readJson<{
    title: { journeyIntro: string };
  }>(`i18n/locales/${locale}.json`).title.journeyIntro.split(" | ");
  for (const { id } of titles) {
    const path = `${base}/films/${id}/`;
    const html = read(path);
    const data = readFileSync(
      join(DIST, "data/titles", locale, `${id}.json`),
      "utf8"
    );
    if (WATCH_PRICE.test(data))
      errors.push(`${path}: price in public title data`);
    const count = journeyPlaces(html);
    const intro = (count === 1 ? onePlace : manyPlaces)!.replace(
      "{n}",
      String(count)
    );
    if (!count || !decode(html).includes(intro))
      errors.push(`${path}: lists ${count} places and does not say "${intro}"`);
  }

  const answersPage = decode(read(`${base}/events/`));
  for (const { id, q, a } of answers)
    if (
      !answersPage.includes(decode(q[locale])) ||
      !answersPage.includes(decode(a[locale]))
    )
      errors.push(`${base}/events/: the answer ${id} is not on the page`);
  const { see } = readJson<{ scenes: { see: Record<string, string> } }>(
    `i18n/locales/${locale}.events.json`
  ).scenes;
  for (const id of sceneIds) {
    const path = `${base}/events/${id}/`;
    const html = read(path);
    if (isPlayable(id)) {
      if (!see[id] || !decode(html).includes(decode(see[id])))
        errors.push(`${path}: does not say what the scene shows`);
      if (!html.includes('"@type":"LearningResource"'))
        errors.push(`${path}: no LearningResource`);
    } else if (
      html.includes('"@type":"LearningResource"') ||
      / (in|en) 3D\b/.test(titleOf(html) + descriptionOf(html))
    )
      errors.push(`${path}: offers a paused scene`);
    for (const other of sceneIds)
      if (other !== id && !html.includes(`href="${base}/events/${other}/"`))
        errors.push(`${path}: no link to the ${other} event`);
    const image = html.match(
      /<meta property="og:image" content="([^"]+)"/
    )?.[1];
    if (
      !image?.startsWith(`${SITE}/img/social/${id}-`) ||
      !image.endsWith(".jpg") ||
      !existsSync(join(DIST, image.slice(SITE.length)))
    )
      errors.push(
        `${path}: no social image of its own (bun scripts/images/social.ts)`
      );
    if (!llms.includes(`(${SITE}${path})`))
      errors.push(`llms.txt: no link to ${path}`);
  }

  const home = read(`${base}/`);
  for (const id of sceneIds) {
    const target = `href="${base}/events/${id}/"`;
    for (const source of ["/", "/events/"])
      if (!read(`${base}${source}`).includes(target))
        errors.push(`${base}${source}: no link to the ${id} event`);
  }
  if (headingsOf(home).filter(({ level }) => level === "2").length < 5)
    errors.push(`${base}/: fewer than 5 sections under the map`);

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
    if (!/<lastmod>\d{4}-\d{2}-\d{2}/.test(entry))
      errors.push(`${locale} sitemap: ${path} has no lastmod`);
    const neutral = path.slice(base.length);
    for (const url of [`${SITE}${neutral}`, `${SITE}/es${neutral}`])
      if (!entry.includes(`href="${url}"`))
        errors.push(`${locale} sitemap: ${path} has no alternate ${url}`);
  }

  console.log(
    `${locale}: ${pages.length} pages, ${placeIds.length} places, ${suffixed}/${titles.length} film titles with suffix, ${timeline.size} places on the timeline, ${eras.map(({ size }) => size).join("/")} on the eras, ${entries.size} sitemap URLs, ${withAd} pages with an ad`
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

const { events } = readJson<EventsFile>("data/events.json");
const films = titles.filter(({ kind }) => kind === "film").length;
const inEra = (era: string) => titles.filter((t) => t.era === era).length;
for (const [file, phrases] of Object.entries({
  "dist/public/llms.txt": [
    `${titles.length} titles: ${films} films and ${titles.length - films} series`,
    `Timeline of ${events.length} historical events`,
    ...answers.map(({ a }) => a.en),
  ],
  "data/answers.json": [
    `There are ${titles.length} films and series`,
    `Hay ${titles.length} películas y series`,
    `${inEra("ww1")} films and series set in the First World War, ${inEra("interwar")} in the interwar years and ${inEra("ww2")} in the Second`,
    `${inEra("ww1")} películas y series de la Primera Guerra Mundial, ${inEra("interwar")} de entreguerras y ${inEra("ww2")} de la Segunda`,
  ],
  "README.md": [
    `**${titles.length} films and series**`,
    `films_and_series-${titles.length}-`,
  ],
  "README.es.md": [
    `**${titles.length} películas y series**`,
    `pel%C3%ADculas_y_series-${titles.length}-`,
  ],
  "AGENTS.md": [`${titles.length} films and series`],
})) {
  const text = readFileSync(join(ROOT, file), "utf8")
    .replace(/^> /gm, "")
    .replace(/\s+/g, " ");
  for (const phrase of phrases)
    if (!text.includes(phrase.replace(/\s+/g, " ")))
      errors.push(`${file}: the data now says "${phrase}"`);
}

if (process.argv.includes("--places")) console.log(lines.join("\n"));
if (errors.length) {
  for (const error of errors) console.error(`ERROR ${error}`);
  console.error(`${errors.length} error(s)`);
  process.exit(1);
}
console.log("seo ok");
