import images from "~~/data/event-images.json";
import eventsFile from "~~/data/events.json";
import lastmod from "~~/shared/lastmod.json";
import { SET_PIECES } from "~~/app/globe/setpieces/catalog";
import { isAtScene } from "~~/shared/utils/scenes";
import type { Locale } from "~~/types/data";
import type { SceneDetail, ScenePhoto } from "~~/types/scenes";

const SOURCES = new Map(
  (eventsFile.events as { id: string; sources?: string[] }[]).map((event) => [
    event.id,
    event.sources ?? [],
  ])
);

export function sceneDetail(
  id: string,
  locale: Locale
): SceneDetail | undefined {
  const scene = SET_PIECES.find((piece) => piece.id === id);
  if (!scene) return undefined;
  const event = allEvents(locale).find((item) => item.id === scene.event);
  const photo = scene.event
    ? (images as Record<string, ScenePhoto>)[scene.event]
    : undefined;
  const anchor = { date: scene.date, at: scene.at };
  const start = toMonths(scene.date);
  const films = allTitleCards(locale)
    .map((title) => ({
      title,
      gap: Math.min(
        ...title.stops
          .filter((stop) => isAtScene(anchor, stop))
          .map((stop) => Math.abs(toMonths(stop.date) - start))
      ),
    }))
    .filter(({ gap }) => Number.isFinite(gap))
    .sort(
      (a, b) =>
        Number(b.title.gold) - Number(a.title.gold) ||
        a.gap - b.gap ||
        a.title.year - b.title.year
    )
    .slice(0, 12)
    .map(({ title }) => title);
  const places = allPlaces(locale)
    .filter((place) => isNearScene(anchor, place.coordinates))
    .slice(0, 6)
    .map(({ id: placeId, name }) => ({ id: placeId, name }));
  return {
    ...(event ? { event } : {}),
    ...(photo ? { photo } : {}),
    sources: SOURCES.get(scene.event ?? "") ?? [],
    films,
    guide: scene.event ? eventGuide(scene.event, locale) : [],
    places,
    updated: (lastmod as Record<string, string>)[`/events/${id}`] ?? "",
  };
}
