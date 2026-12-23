export default defineEventHandler((event) => {
  const locale = getRouterParam(event, "locale");
  const era = getRouterParam(event, "era");
  if (!isLocale(locale) || !isEra(era)) throw createError({ statusCode: 404 });
  return { places: eraPlaces(era, locale), guide: eraGuide(era, locale) };
});
