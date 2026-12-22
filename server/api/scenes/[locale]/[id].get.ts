export default defineEventHandler((event) => {
  const locale = getRouterParam(event, "locale");
  const id = getRouterParam(event, "id") ?? "";
  if (!isLocale(locale)) throw createError({ statusCode: 404 });
  const detail = sceneDetail(id, locale);
  if (!detail)
    throw createError({ statusCode: 404, statusMessage: "Event not found" });
  return detail;
});
