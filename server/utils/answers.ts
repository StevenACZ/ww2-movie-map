import answersFile from "~~/data/answers.json";
import lastmod from "~~/shared/lastmod.json";
import type { Locale, Localized } from "~~/types/data";
import type { AnswersPayload } from "~~/types/scenes";

const ANSWERS = answersFile as {
  id: string;
  q: Localized;
  a: Localized;
  links: string[];
}[];

function linkLabels(locale: Locale) {
  const { nav, era } = siteCopy(locale).base;
  const labels = new Map<string, string>([
    ["/", nav.map],
    ["/events/", nav.events],
    ["/films/", nav.films],
    ["/timeline/", nav.timeline],
    ["/places/", nav.places],
    ["/about/", nav.about],
    ["/era/ww1/", era.ww1],
    ["/era/interwar/", era.interwar],
    ["/era/ww2/", era.ww2],
  ]);
  for (const { id, name } of sceneCopy(locale))
    labels.set(`/events/${id}/`, name);
  for (const { id, title, year } of allTitleCards(locale))
    labels.set(`/films/${id}/`, `${title} (${year})`);
  for (const { id, name } of allPlaces(locale))
    labels.set(`/places/${id}/`, name);
  return labels;
}

export function answersFor(locale: Locale): AnswersPayload {
  const labels = linkLabels(locale);
  return {
    answers: ANSWERS.map(({ id, q, a, links }) => ({
      id,
      q: q[locale],
      a: a[locale],
      links: links.map((path) => {
        const label = labels.get(path);
        if (!label) throw new Error(`answers.json: ${id} links to ${path}`);
        return { path, label };
      }),
    })),
    updated: (lastmod as Record<string, string>)["/events"] ?? "",
  };
}
