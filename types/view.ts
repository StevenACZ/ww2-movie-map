import type {
  Era,
  EventCategory,
  Faction,
  IsoDate,
  Locale,
  LonLat,
  StopKind,
  Tag,
  Theater,
  UnitKind,
} from "./data";
import type { CraftId } from "../shared/crafts";
import type { GuideRole, OfferType, WatchRegions } from "./watch";

export interface TmdbExtra {
  poster?: string;
  posterEs?: string;
  backdrop?: string;
  runtime?: number;
  seasons?: number;
  episodes?: number;
  vote?: number;
  votes?: number;
  genres?: { en: string[]; es: string[] };
  trailer?: { en?: string; es?: string };
  titleEs?: string;
  releaseDate?: string;
  cast?: string[];
}

export interface TmdbFile {
  syncedAt: string | null;
  titles: Record<string, TmdbExtra>;
}

export interface PlaceLink {
  id: string;
  name: string;
}

/** Stop as sent to lists and the globe: localized, compact. */
export interface StopCard {
  place: string;
  name: string;
  coordinates: LonLat;
  date: IsoDate;
  kind: StopKind;
  region?: PlaceLink;
  primary?: boolean;
}

export interface TitleCard {
  id: string;
  kind: "film" | "series";
  title: string;
  /** English title shown as a subtitle on the Spanish site when it differs. */
  altTitle?: string;
  year: number;
  endYear?: number;
  era: Era;
  gold: boolean;
  theaters: Theater[];
  tags: Tag[];
  period: { start: IsoDate; end: IsoDate };
  poster?: string;
  backdrop?: string;
  vote?: number;
  synopsis: string;
  stops: StopCard[];
}

export interface StopDetail extends StopCard {
  story: string;
  history?: string;
}

export interface WatchOption {
  provider: string;
  name: string;
  logo?: string;
  type: OfferType;
  in: WatchRegions;
  url: string;
  price?: Record<string, number>;
  currency?: Record<string, string>;
  channel?: string;
  audio?: string;
  subs?: string[];
  parts?: string[];
  note?: string;
  checkedAt: IsoDate;
}

export interface TitleWatch {
  options: WatchOption[];
  disc?: { name: string; url: string };
  physical: Record<string, string>;
}

export interface FilmingPlace {
  name: string;
  country: string;
  coordinates: LonLat;
  scene?: string;
  exact?: boolean;
  wide?: boolean;
  atStory?: boolean;
  sources: string[];
}

export interface TitleFilming {
  animated: boolean;
  places: FilmingPlace[];
}

export interface GuidePickView {
  role: GuideRole;
  why: string;
  title: Omit<TitleCard, "stops" | "synopsis">;
  options: WatchOption[];
}

/** First title of the guide of an event, for the timeline. */
export interface EventStarter {
  id: string;
  title: string;
  why: string;
}

export interface EraDetail {
  places: PlaceSummary[];
  guide: GuidePickView[];
}

/** Platforms of every title, for the filter of the collection. */
export interface WatchIndex {
  platforms: { id: string; name: string; logo?: string }[];
  titles: Record<string, Record<string, WatchRegions>>;
}

export interface TitleDetail extends Omit<TitleCard, "stops"> {
  originalTitle?: string;
  goldReason?: string;
  directors: string[];
  countries: string[];
  languages: string[];
  runtime?: number;
  seasons?: number;
  genres?: string[];
  cast?: string[];
  trailer?: string;
  watch: TitleWatch;
  filming?: TitleFilming;
  history: string[];
  journey: StopDetail[];
  ids: {
    tmdb: number;
    tmdbType: "movie" | "tv";
    imdb: string;
    wikidata?: string;
  };
  links: {
    wikipedia: string;
    wikipediaEn: string;
    fandom?: string;
    official?: string;
  };
  related: TitleCard[];
  placePages: string[];
}

export interface PlaceSummary {
  id: string;
  name: string;
  coordinates: LonLat;
  count: number;
  poster?: string;
}

export interface PlaceDetail extends PlaceSummary {
  inName: string;
  preposition: string;
  seoTitle?: string;
  description?: string;
  titles: (TitleCard & { here: StopDetail[] })[];
  events: EventCard[];
  nearby: PlaceSummary[];
}

export interface EventCard {
  id: string;
  date: IsoDate;
  endDate?: IsoDate;
  era: Era;
  category: EventCategory;
  title: string;
  summary: string;
  coordinates?: LonLat;
  place?: string;
  wikipedia: string;
  major?: boolean;
  places?: PlaceLink[];
}

export interface IndexPayload {
  locale: Locale;
  titles: TitleCard[];
  events: EventCard[];
}

export type MapTitle = Omit<TitleCard, "theaters" | "tags">;
export type MapEvent = Pick<
  EventCard,
  "id" | "date" | "category" | "title" | "coordinates" | "major"
>;

/** The part of the index the map needs. */
export interface MapPayload {
  titles: MapTitle[];
  events: MapEvent[];
}

/** Compact globe dataset, fetched lazily by the map. */
export interface WorldData {
  operations: {
    id: string;
    era: Era;
    name: [string, string];
    faction: Faction;
    unit: UnitKind;
    count: number;
    start: number;
    end: number;
    path: LonLat[];
    loop?: boolean;
    weight?: number;
    craft?: CraftId;
    escort?: CraftId;
    foe?: CraftId;
    oneWay?: boolean;
  }[];
  frontlines: {
    id: string;
    era: Era;
    name: [string, string];
    snapshots: { t: number; line: LonLat[] }[];
  }[];
  countries: Record<
    string,
    {
      name: [string, string];
      label?: LonLat;
      labelRank?: number;
      timeline: [number, string][];
      flags?: [number, string | null][];
    }
  >;
  flags: Record<string, { file: string; ratio: number }>;
  sets: Record<string, { from: number; to: number }>;
}
