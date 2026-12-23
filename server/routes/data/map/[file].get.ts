import type { MapPayload } from "~~/types/view";

/** What the globe, its list, and its timeline read from the full index. */
export default defineEventHandler((event): MapPayload => {
  const locale = getRouterParam(event, "file")?.replace(/\.json$/, "");
  if (!isLocale(locale)) throw createError({ statusCode: 404 });
  setHeader(event, "content-type", "application/json; charset=utf-8");
  return {
    titles: allTitleCards(locale).map(
      ({ theaters: _theaters, tags: _tags, ...title }) => title
    ),
    events: allEvents(locale).map(
      ({ id, date, category, title, coordinates, major }) => ({
        id,
        date,
        category,
        title,
        ...(coordinates ? { coordinates } : {}),
        ...(major ? { major } : {}),
      })
    ),
  };
});
