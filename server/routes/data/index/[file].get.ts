import type { IndexPayload } from "~~/types/view";

export default defineEventHandler((event): IndexPayload => {
  const locale = getRouterParam(event, "file")?.replace(/\.json$/, "");
  if (!isLocale(locale)) throw createError({ statusCode: 404 });
  setHeader(event, "content-type", "application/json; charset=utf-8");
  return { locale, titles: allTitleCards(locale), events: allEvents(locale) };
});
