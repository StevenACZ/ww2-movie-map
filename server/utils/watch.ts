import filmingFile from "~~/data/filming.json";
import guidesFile from "~~/data/guides.json";
import watchFile from "~~/data/watch.json";
import type { Era, Locale } from "~~/types/data";
import type {
  EventStarter,
  GuidePickView,
  TitleFilming,
  TitleWatch,
  WatchIndex,
  WatchOption,
} from "~~/types/view";
import type {
  FilmingFile,
  GuidePick,
  GuidesFile,
  WatchFile,
  WatchRegions,
} from "~~/types/watch";

const WATCH = watchFile as unknown as WatchFile;
const FILMING = (filmingFile as unknown as FilmingFile).titles;
const GUIDES = guidesFile as unknown as GuidesFile;

export function watchOptions(id: string, locale: Locale): WatchOption[] {
  return (WATCH.titles[id]?.offers ?? []).map((offer) => {
    const provider = WATCH.providers[offer.provider];
    const channel =
      offer.channel &&
      WATCH.channels[offer.channel]?.name.replace(/\s*\([^)]*\)$/, "");
    return {
      provider: offer.provider,
      name: provider?.name ?? offer.provider,
      ...(provider?.logo ? { logo: provider.logo } : {}),
      type: offer.type,
      in: offer.in,
      url: offer.url,
      ...(offer.price ? { price: offer.price, currency: offer.currency } : {}),
      ...(channel ? { channel } : {}),
      ...(offer.audio ? { audio: offer.audio } : {}),
      ...(offer.subs ? { subs: offer.subs } : {}),
      ...(offer.parts ? { parts: offer.parts } : {}),
      ...(offer.note ? { note: offer.note[locale] } : {}),
      checkedAt: offer.checkedAt.slice(0, 10),
    };
  });
}

export function titleWatch(id: string, locale: Locale): TitleWatch {
  const disc = WATCH.titles[id]?.disc?.[0];
  return {
    options: watchOptions(id, locale),
    ...(disc
      ? {
          disc: {
            name: WATCH.providers[disc.provider]?.name ?? disc.provider,
            url: disc.url,
          },
        }
      : {}),
    physical: Object.fromEntries([
      ...Object.entries(WATCH.countries).map(([code, country]) => [
        code,
        country.physical,
      ]),
      [OTHER_COUNTRY, WATCH.elsewhere.physical],
    ]),
  };
}

export function titleFilming(
  id: string,
  locale: Locale
): TitleFilming | undefined {
  const entry = FILMING[id];
  if (!entry) return undefined;
  return {
    animated: entry.animated ?? false,
    places: entry.spots.map((spot) => ({
      name: spot.name[locale],
      country: spot.country,
      coordinates: spot.coordinates,
      ...(spot.scene ? { scene: spot.scene[locale] } : {}),
      ...(spot.exact ? { exact: true } : {}),
      ...(spot.wide ? { wide: true } : {}),
      ...(spot.atStory ? { atStory: true } : {}),
      sources: spot.sources,
    })),
  };
}

function guidePicks(picks: GuidePick[], locale: Locale): GuidePickView[] {
  return picks.map(({ title, role, why }) => {
    const {
      stops: _stops,
      synopsis: _synopsis,
      ...card
    } = cardOf(title, locale);
    return {
      role,
      why: why[locale],
      title: card,
      options: watchOptions(title, locale),
    };
  });
}

export function eraGuide(era: Era, locale: Locale): GuidePickView[] {
  return guidePicks(GUIDES.eras[era], locale);
}

export function eventGuide(event: string, locale: Locale): GuidePickView[] {
  return guidePicks(GUIDES.events[event] ?? [], locale);
}

export function eventStarters(locale: Locale): Record<string, EventStarter> {
  return Object.fromEntries(
    Object.entries(GUIDES.events).map(([event, [first]]) => [
      event,
      {
        id: first!.title,
        title: cardOf(first!.title, locale).title,
        why: first!.why[locale],
      },
    ])
  );
}

const PLATFORM_ORDER = ["free", "netflix", "hbo-max", "apple-tv-plus"];

function join(a: WatchRegions | undefined, b: WatchRegions): WatchRegions {
  if (!a) return b;
  return a === "*" || b === "*" ? "*" : [...new Set([...a, ...b])];
}

export function watchIndex(): WatchIndex {
  const seen = new Set<string>();
  const titles = Object.fromEntries(
    Object.entries(WATCH.titles)
      .filter(([, { offers }]) => offers.length)
      .map(([id, { offers }]) => {
        const on: Record<string, WatchRegions> = {};
        for (const { provider, type, in: where } of offers) {
          const free = type === "free" || type === "ads";
          const keys = free
            ? ["free", ...(provider === "youtube" ? ["youtube"] : [])]
            : type === "sub"
              ? [provider]
              : [type];
          for (const key of keys) {
            on[key] = join(on[key], where);
            seen.add(key);
          }
        }
        return [id, on];
      })
  );
  const subscriptions = [...seen]
    .filter((id) => !["free", "youtube", "rent", "buy"].includes(id))
    .sort(
      (a, b) =>
        (PLATFORM_ORDER.indexOf(a) + 1 || 99) -
        (PLATFORM_ORDER.indexOf(b) + 1 || 99)
    );
  return {
    platforms: ["free", "youtube", ...subscriptions, "rent", "buy"]
      .filter((id) => seen.has(id))
      .map((id) => ({
        id,
        name: WATCH.providers[id]?.name ?? id,
        ...(WATCH.providers[id]?.logo
          ? { logo: WATCH.providers[id]!.logo }
          : {}),
      })),
    titles,
  };
}
