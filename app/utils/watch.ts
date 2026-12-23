import type { OfferType, WatchRegions } from "~~/types/watch";
import type { WatchOption } from "~~/types/view";

const PRICE_LOCALES: Record<string, string> = {
  PE: "es-PE",
  MX: "es-MX",
  ES: "es-ES",
  AR: "es-AR",
  CO: "es-CO",
  CL: "es-CL",
};

export interface WatchChoice {
  key: string;
  type: OfferType;
  provider: string;
  name: string;
  logo?: string;
  url: string;
  price?: string;
  versions: WatchOption[];
}

export function formatPrice(
  amount: number,
  currency: string,
  region: string
): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat(PRICE_LOCALES[region] ?? "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

function fits(option: WatchOption, language: string): number {
  if (option.audio === language) return 0;
  return option.subs?.includes(language) ? 1 : 2;
}

/** One entry per platform and kind of offer, best first; versions in other languages stay inside. */
export function choicesIn(
  options: WatchOption[],
  region: string,
  language: string
): WatchChoice[] {
  const choices = new Map<string, WatchChoice>();
  const local = options
    .filter((option) => offeredIn(option.in, region))
    .sort(
      (a, b) =>
        WATCH_RANK.indexOf(a.type) - WATCH_RANK.indexOf(b.type) ||
        fits(a, language) - fits(b, language)
    );
  for (const option of local) {
    const key = `${option.provider}-${option.type}`;
    const known = choices.get(key);
    if (known) {
      known.versions.push(option);
      continue;
    }
    const amount = option.price?.[region];
    const currency = option.currency?.[region];
    choices.set(key, {
      key,
      type: option.type,
      provider: option.provider,
      name: option.name,
      logo: option.logo,
      url: offerUrl(option.url, region),
      ...(amount && currency
        ? { price: formatPrice(amount, currency, region) }
        : {}),
      versions: [option],
    });
  }
  return [...choices.values()];
}

export function regionsWith(options: WatchOption[]): string[] {
  return WATCH_COUNTRIES.filter((code) =>
    options.some((option) => offeredIn(option.in, code))
  );
}

export function platformsIn(
  on: Record<string, WatchRegions> | undefined,
  region: string
): string[] {
  return Object.keys(on ?? {}).filter((id) => offeredIn(on![id]!, region));
}

const CATEGORIES: Record<OfferType, string> = {
  free: "free",
  ads: "free",
  sub: "subscription",
  rent: "rental",
  buy: "purchase",
};

export function watchActions(options: WatchOption[]) {
  return options.flatMap(({ url, type, in: where }) => {
    const regions = where === "*" ? [undefined] : where;
    const split = /\{cc\}/i.test(url);
    const groups = split ? regions.map((code) => [code]) : [regions];
    return groups.map((codes) => ({
      "@type": "WatchAction",
      target: offerUrl(url, codes[0] ?? OTHER_COUNTRY),
      expectsAcceptanceOf: {
        "@type": "Offer",
        category: CATEGORIES[type],
        ...(codes[0]
          ? {
              eligibleRegion: codes.map((name) => ({
                "@type": "Country",
                name,
              })),
            }
          : {}),
      },
    }));
  });
}
