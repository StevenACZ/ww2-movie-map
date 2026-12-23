import type { Era, Localized, LonLat } from "./data";

export type OfferType = "sub" | "free" | "ads" | "rent" | "buy";

/** ISO 3166-1 alpha-2 codes, or "*" when the offer is not tied to a country. */
export type WatchRegions = "*" | string[];

export type WatchSourceId =
  "apple" | "youtube" | "commons" | "editorial" | "tmdb";

export interface WatchOffer {
  provider: string;
  type: OfferType;
  in: WatchRegions;
  /** May contain "{cc}", replaced with the lowercase country code. */
  url: string;
  /** Local price per country, in the currency of `currency`. */
  price?: Record<string, number>;
  currency?: Record<string, string>;
  /** Official YouTube channel key of `channels`. */
  channel?: string;
  audio?: string;
  subs?: string[];
  /** Links of every part or episode, in order, when there is more than one. */
  parts?: string[];
  note?: Localized;
  via: WatchSourceId;
  checkedAt: string;
}

export interface WatchDisc {
  provider: string;
  url: string;
}

export interface WatchTitle {
  offers: WatchOffer[];
  disc?: WatchDisc[];
}

export interface WatchCountry {
  name: Localized;
  /** Templates with "{q}": search on JustWatch and for discs on Amazon. */
  search: string;
  physical: string;
}

export interface WatchFile {
  generatedAt: string;
  sources: Record<WatchSourceId, { checkedAt: string | null; ok: boolean }>;
  countries: Record<string, WatchCountry>;
  elsewhere: { search: string; physical: string };
  providers: Record<string, { name: string; url: string; logo?: string }>;
  channels: Record<string, { name: string; url: string }>;
  titles: Record<string, WatchTitle>;
}

export interface WatchSources extends Pick<
  WatchFile,
  "countries" | "elsewhere" | "providers" | "channels"
> {
  titles: Record<
    string,
    {
      apple?: string[];
      youtube?: {
        channel: string;
        ids: string[];
        audio: string;
        subs: string[];
      }[];
      commons?: { file: string; in: string[] };
      editorial?: {
        provider: string;
        type: OfferType;
        in: WatchRegions;
        url: string;
        note?: Localized;
        evidence: string;
        checkedAt: string;
      }[];
      criterion?: string;
    }
  >;
}

export interface FilmingSpot {
  name: Localized;
  /** ISO 3166-1 alpha-2. */
  country: string;
  coordinates: LonLat;
  /** What was shot there or which place it plays. Only on reviewed titles. */
  scene?: Localized;
  /** Two or more sources name this place. */
  exact?: true;
  /** A whole country or region: do not draw it as a point. */
  wide?: true;
  /** Journey stop of the same title less than 8 km away. */
  atStory?: string;
  sources: string[];
}

export interface FilmingFile {
  checkedAt: string;
  titles: Record<string, { animated?: true; spots: FilmingSpot[] }>;
}

export type GuideRole =
  "start" | "faithful" | "awarded" | "other-side" | "documentary";

export interface GuidePick {
  title: string;
  role: GuideRole;
  why: Localized;
}

export interface GuidesFile {
  eras: Record<Era, GuidePick[]>;
  events: Record<string, GuidePick[]>;
}
