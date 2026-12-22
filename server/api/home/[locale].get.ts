import type { HomePayload } from "~~/types/scenes";

const GOLD = 10;
const PLACES = 6;

export default defineEventHandler((event): HomePayload => {
  const locale = getRouterParam(event, "locale");
  if (!isLocale(locale)) throw createError({ statusCode: 404 });
  const titles = allTitleCards(locale);
  const eras = { ww1: 0, interwar: 0, ww2: 0 };
  for (const title of titles) eras[title.era] += 1;
  return {
    eras,
    gold: titles
      .filter((title) => title.gold)
      .sort((a, b) => (b.vote ?? 0) - (a.vote ?? 0))
      .slice(0, GOLD)
      .map((title) => ({ ...title, synopsis: "", stops: [] })),
    places: [...allPlaces(locale)]
      .sort((a, b) => b.count - a.count)
      .slice(0, PLACES),
  };
});
