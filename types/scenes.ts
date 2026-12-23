import type { Era } from "./data";
import type {
  EventCard,
  GuidePickView,
  PlaceLink,
  PlaceSummary,
  TitleCard,
} from "./view";

export interface ScenePhoto {
  src: string;
  width: number;
  height: number;
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
}

export interface SceneDetail {
  event?: EventCard;
  photo?: ScenePhoto;
  sources: string[];
  films: TitleCard[];
  guide: GuidePickView[];
  places: PlaceLink[];
  updated: string;
}

export interface Answer {
  id: string;
  q: string;
  a: string;
  links: { path: string; label: string }[];
}

export interface AnswersPayload {
  answers: Answer[];
  updated: string;
}

export interface Short {
  id: string;
  youtubeId: string;
  title: string;
  hook: string;
  cover: string;
  topics: string[];
  publishedAt: string;
  lang: string;
  dubs?: string[];
}

/** What the home page needs before the full index arrives. */
export interface HomePayload {
  eras: Record<Era, number>;
  gold: TitleCard[];
  places: PlaceSummary[];
}
