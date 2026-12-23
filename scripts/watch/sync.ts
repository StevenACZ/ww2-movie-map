// Usage: bun scripts/watch/sync.ts [--offline]
// Reads data/watch-sources.json, writes data/watch.json. A source that fails keeps its last good offers
// until they expire, so the build never depends on a third party being up.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import type {
  OfferType,
  WatchFile,
  WatchOffer,
  WatchSourceId,
  WatchSources,
  WatchTitle,
} from "../../types/watch";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const OUT = join(ROOT, "data/watch.json");
const TMDB_DIR = join(ROOT, "public/data/watch");
const UA = "film-data-sync/1.0";
const TIMEOUT = 20_000;
const APPLE_BATCH = 150;
const APPLE_PAUSE = 3_200;
const RETRY_PAUSE = 4_000;
const MAX_AGE_DAYS: Record<WatchSourceId, number> = {
  apple: 45,
  youtube: 120,
  commons: 120,
  editorial: 180,
  tmdb: 14,
};

const NO_SUBS = {
  en: "The channel does not say whether it has subtitles.",
  es: "El canal no indica si tiene subtítulos.",
};

const offline = process.argv.includes("--offline");
const now = new Date().toISOString();
const sources: WatchSources = JSON.parse(
  readFileSync(join(ROOT, "data/watch-sources.json"), "utf8")
);
const previous: WatchFile | undefined = existsSync(OUT)
  ? JSON.parse(readFileSync(OUT, "utf8"))
  : undefined;
const codes = Object.keys(sources.countries);
const offers = new Map<string, WatchOffer[]>();
const status = {} as WatchFile["sources"];
const providers = { ...sources.providers } as WatchFile["providers"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ageDays = (iso: string) => (Date.now() - Date.parse(iso)) / 86_400_000;

function add(id: string, offer: WatchOffer) {
  offers.set(id, [...(offers.get(id) ?? []), offer]);
}

function keepPrevious(via: WatchSourceId, only?: Set<string>) {
  for (const [id, title] of Object.entries(previous?.titles ?? {}))
    for (const offer of title.offers)
      if (
        offer.via === via &&
        (!only || only.has(id)) &&
        ageDays(offer.checkedAt) <= MAX_AGE_DAYS[via]
      )
        add(id, offer);
}

async function getJson(url: string, retries = 1): Promise<any> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch (error) {
    if (!retries || /^4\d\d$/.test((error as Error).message)) throw error;
    await sleep(RETRY_PAUSE);
    return getJson(url, retries - 1);
  }
}

async function apple() {
  const owner = new Map<string, string>();
  for (const [id, entry] of Object.entries(sources.titles))
    for (const track of entry.apple ?? []) owner.set(track, id);
  const tracks = [...owner.keys()].sort();
  const found = new Map<string, any[]>();
  for (const cc of codes)
    for (let i = 0; i < tracks.length; i += APPLE_BATCH) {
      const ids = tracks.slice(i, i + APPLE_BATCH).join(",");
      const data = await getJson(
        `https://itunes.apple.com/lookup?id=${ids}&country=${cc}`
      );
      for (const item of data.results ?? [])
        if (item.kind === "feature-movie")
          found.set(String(item.trackId), [
            ...(found.get(String(item.trackId)) ?? []),
            { cc, item },
          ]);
      await sleep(APPLE_PAUSE);
    }
  if (!found.size) throw new Error("empty response");
  const byTitle = new Map<string, { track: string; cc: string; item: any }[]>();
  for (const [track, rows] of found) {
    const id = owner.get(track);
    if (id)
      byTitle.set(id, [
        ...(byTitle.get(id) ?? []),
        ...rows.map((row) => ({ track, ...row })),
      ]);
  }
  for (const [id, rows] of byTitle)
    for (const [type, field] of [
      ["rent", "trackRentalPrice"],
      ["buy", "trackPrice"],
    ] as [OfferType, string][]) {
      const cheapest = new Map<string, (typeof rows)[number]>();
      for (const row of rows) {
        const best = cheapest.get(row.cc);
        if (
          row.item[field] > 0 &&
          (!best || row.item[field] < best.item[field])
        )
          cheapest.set(row.cc, row);
      }
      for (const track of new Set([...cheapest.values()].map((r) => r.track))) {
        const priced = codes.flatMap((cc) => {
          const row = cheapest.get(cc);
          return row?.track === track ? [row] : [];
        });
        add(id, {
          provider: "apple-tv",
          type,
          in: priced.map(({ cc }) => cc),
          url: `https://itunes.apple.com/{cc}/movie/id${track}`,
          price: Object.fromEntries(
            priced.map(({ cc, item }) => [cc, item[field]])
          ),
          currency: Object.fromEntries(
            priced.map(({ cc, item }) => [cc, item.currency])
          ),
          via: "apple",
          checkedAt: now,
        });
      }
    }
}

async function youtube() {
  const jobs = Object.entries(sources.titles).flatMap(([id, entry]) =>
    (entry.youtube ?? []).map((video) => ({ id, video }))
  );
  let answered = 0;
  const unreachable = new Set<string>();
  for (const { id, video } of jobs) {
    let live = true;
    for (const key of video.ids) {
      const watch = encodeURIComponent(
        `https://www.youtube.com/watch?v=${key}`
      );
      try {
        const data = await getJson(
          `https://www.youtube.com/oembed?format=json&url=${watch}`
        );
        answered++;
        if (!String(data.author_url).endsWith(`/${video.channel}`))
          live = false;
      } catch (error) {
        if (/^4(00|01|03|04)$/.test((error as Error).message)) {
          answered++;
          live = false;
        } else unreachable.add(id);
      }
      if (!live) break;
    }
    if (unreachable.has(id)) continue;
    if (!live) {
      console.warn(`youtube: ${id} ${video.ids[0]} is gone or moved, dropped`);
      continue;
    }
    const links = video.ids.map((k) => `https://www.youtube.com/watch?v=${k}`);
    add(id, {
      provider: "youtube",
      type: "free",
      in: "*",
      url: links[0]!,
      channel: video.channel,
      audio: video.audio,
      ...(video.subs.length ? { subs: video.subs } : {}),
      ...(links.length > 1 ? { parts: links } : {}),
      ...(video.subs.length || ["en", "es"].includes(video.audio)
        ? {}
        : { note: NO_SUBS }),
      via: "youtube",
      checkedAt: now,
    });
  }
  if (!answered && jobs.length) throw new Error("no answer");
  for (const id of unreachable)
    offers.set(
      id,
      (offers.get(id) ?? []).filter((o) => o.via !== "youtube")
    );
  if (unreachable.size) keepPrevious("youtube", unreachable);
}

async function commons() {
  const files = Object.entries(sources.titles).flatMap(([id, entry]) =>
    entry.commons ? [{ id, ...entry.commons }] : []
  );
  const query = new URLSearchParams({
    action: "query",
    titles: files.map((f) => `File:${f.file}`).join("|"),
    prop: "imageinfo|categories",
    iiprop: "url|extmetadata",
    cllimit: "max",
    format: "json",
    formatversion: "2",
  });
  const data = await getJson(
    `https://commons.wikimedia.org/w/api.php?${query}`
  );
  for (const { id, file, in: where } of files) {
    const page = data.query.pages.find((p: any) => p.title === `File:${file}`);
    const info = page?.imageinfo?.[0];
    const disputed = (page?.categories ?? []).some((c: any) =>
      /deletion/i.test(c.title)
    );
    const license = info?.extmetadata?.LicenseShortName?.value;
    if (!info || disputed || license !== "Public domain") {
      console.warn(`commons: ${id} is missing or disputed, dropped`);
      continue;
    }
    add(id, {
      provider: "commons",
      type: "free",
      in: where,
      url: info.descriptionurl,
      note: {
        en: "Public domain in the United States. Other countries may still protect it.",
        es: "Dominio público en Estados Unidos. En otros países puede seguir protegida.",
      },
      via: "commons",
      checkedAt: now,
    });
  }
}

async function editorial() {
  for (const [id, entry] of Object.entries(sources.titles))
    for (const { evidence: _evidence, ...offer } of entry.editorial ?? []) {
      if (ageDays(offer.checkedAt) > MAX_AGE_DAYS.editorial) {
        console.warn(`editorial: ${id} needs a new check, dropped`);
        continue;
      }
      add(id, { ...offer, via: "editorial" });
    }
}

const TMDB_KINDS = {
  flatrate: "sub",
  free: "free",
  ads: "ads",
  rent: "rent",
  buy: "buy",
} as const;

async function tmdb() {
  const file = join(ROOT, "data/tmdb.json");
  const syncedAt = JSON.parse(readFileSync(file, "utf8")).syncedAt;
  if (!syncedAt || ageDays(syncedAt) > MAX_AGE_DAYS.tmdb)
    throw new Error("not synced");
  for (const name of readdirSync(TMDB_DIR)) {
    if (!name.endsWith(".json") || name.startsWith("._")) continue;
    const id = name.slice(0, -5);
    const { regions } = JSON.parse(readFileSync(join(TMDB_DIR, name), "utf8"));
    const merged = new Map<string, WatchOffer>();
    for (const cc of codes)
      for (const [kind, type] of Object.entries(TMDB_KINDS))
        for (const p of regions[cc]?.[kind] ?? []) {
          const provider = `tmdb-${p.id}`;
          providers[provider] = {
            name: p.name,
            url: "https://www.justwatch.com",
            logo: p.logo,
          };
          const key = `${provider}:${type}`;
          const offer = merged.get(key);
          if (offer) (offer.in as string[]).push(cc);
          else
            merged.set(key, {
              provider,
              type,
              in: [cc],
              url: String(regions[cc].link).replace(
                /locale=[A-Z]{2}/,
                "locale={CC}"
              ),
              via: "tmdb",
              checkedAt: syncedAt,
            });
        }
    for (const offer of merged.values()) add(id, offer);
  }
}

const steps: Record<WatchSourceId, () => Promise<void>> = {
  apple,
  youtube,
  commons,
  editorial,
  tmdb,
};
await Promise.all(
  (Object.keys(steps) as WatchSourceId[]).map(async (via) => {
    try {
      if (offline && !["editorial", "tmdb"].includes(via))
        throw new Error("offline");
      await steps[via]();
      status[via] = { checkedAt: now, ok: true };
    } catch (error) {
      for (const [id, list] of offers)
        offers.set(
          id,
          list.filter((o) => o.via !== via)
        );
      keepPrevious(via);
      status[via] = {
        checkedAt: previous?.sources[via]?.checkedAt ?? null,
        ok: false,
      };
      console.warn(`${via}: ${(error as Error).message}, kept last good data`);
    }
  })
);

const RANK: OfferType[] = ["free", "ads", "sub", "rent", "buy"];
const titles: Record<string, WatchTitle> = {};
for (const id of [
  ...new Set([...offers.keys(), ...Object.keys(sources.titles)]),
].sort()) {
  const list = (offers.get(id) ?? []).sort(
    (a, b) =>
      RANK.indexOf(a.type) - RANK.indexOf(b.type) ||
      a.provider.localeCompare(b.provider) ||
      a.url.localeCompare(b.url)
  );
  const film = sources.titles[id]?.criterion;
  if (!list.length && !film) continue;
  titles[id] = {
    offers: list,
    ...(film
      ? {
          disc: [
            {
              provider: "criterion",
              url: `https://www.criterion.com/films/${film}`,
            },
          ],
        }
      : {}),
  };
}

const { countries, elsewhere, channels } = sources;
const file: WatchFile = {
  generatedAt: now,
  sources: Object.fromEntries(
    Object.keys(steps).map((k) => [k, status[k as WatchSourceId]])
  ) as WatchFile["sources"],
  countries,
  elsewhere,
  providers,
  channels,
  titles,
};
writeFileSync(
  OUT,
  await format(JSON.stringify(file), { parser: "json", filepath: OUT })
);
const count = (test: (o: WatchOffer) => boolean) =>
  Object.values(titles).filter((t) => t.offers.some(test)).length;
console.log(
  `watch: ${Object.keys(titles).length} titles | free ${count((o) => o.type === "free")} | sub ${count((o) => o.type === "sub")} | rent or buy ` +
    codes
      .map(
        (cc) =>
          `${cc} ${count((o) => ["rent", "buy"].includes(o.type) && o.in.includes(cc))}`
      )
      .join(" ")
);
