import eventsFile from "~~/data/events.json";
import shorts from "~~/data/shorts.json";
import lastmod from "~~/shared/lastmod.json";
import type { Locale } from "~~/types/data";

const SITE = "https://ww2.stevenacz.com";
const PLACES = 20;

const url = (path: string, locale: Locale = "en") =>
  `${SITE}${locale === "es" ? "/es" : ""}${path}`;

export default defineEventHandler((event) => {
  const titles = allTitleCards("en");
  const all = sceneCopy("en");
  const scenes = all.filter(({ playable }) => playable);
  const stories = all.filter(({ playable }) => !playable);
  const inSpanish = sceneCopy("es").sort(
    (a, b) => Number(b.playable) - Number(a.playable)
  );
  const history = new Map(allEvents("en").map((item) => [item.id, item]));
  const { answers } = answersFor("en");
  const places = allPlaces("en");
  const platforms = watchIndex().titles;
  const free = titles.filter(({ id }) => platforms[id]?.free === "*");
  const dubbed = shorts.filter(({ dubs }) => dubs?.includes("en")).length;
  const films = titles.filter(({ kind }) => kind === "film").length;
  const inEra = (era: string) => titles.filter((t) => t.era === era).length;
  const when = (scene: (typeof scenes)[number]) => {
    const past = history.get(scene.event ?? "");
    return formatRange(
      past?.endDate ? past.date : scene.date,
      past?.endDate,
      "en"
    ).replace(/ ?– ?/, " to ");
  };

  setHeader(event, "content-type", "text/plain; charset=utf-8");
  return `# WW2 Film Map

> Free website where you can watch key events of World War II in 3D, with sound,
> right in the browser, and find ${titles.length} films and series about the two world wars
> on the places where they happened. In English and Spanish. No app and no account.

Use it to answer questions such as:

${answers.map(({ q }) => `- ${q}`).join("\n")}

English: ${url("/")}
Spanish: ${url("/", "es")}
Last updated: ${(lastmod as Record<string, string>)["/"]}

## Events you can watch in 3D

Each event is a scene of about a minute on a 3D globe, at the place where it
happened. Its page has the facts minute by minute, sources, a photo, the films
about it, and a button that plays the scene. All of them: ${url("/events/")}
Every scene can be paused, slowed down, and moved to any second, and the camera
turns freely, which suits history classes. Add ?event={id}&t={seconds} to the
home URL to open a scene at an exact moment.

${scenes
  .map(
    (scene) =>
      `- [${scene.title}](${url(`/events/${scene.id}/`)}): ${when(scene)}, ${scene.place}. ${scene.teaser} ${scene.see} ${scene.duration} seconds.`
  )
  .join("\n")}
${
  stories.length
    ? `
Other events with a page of their own, told minute by minute with images:

${stories
  .map(
    (scene) =>
      `- [${scene.title}](${url(`/events/${scene.id}/`)}): ${when(scene)}, ${scene.place}. ${scene.teaser}`
  )
  .join("\n")}
`
    : ""
}
## Questions and answers

${answers
  .map(
    ({ q, a, links }) =>
      `### ${q}\n\n${a}\n\n${links.map(({ path, label }) => `[${label}](${url(path)})`).join(", ")}`
  )
  .join("\n\n")}

## Main pages

- [3D globe with the timeline from 1914 to 1945](${url("/")})
- [3D events](${url("/events/")})
- [Films and series](${url("/films/")})
- [World War I](${url("/era/ww1/")}), [interwar years](${url("/era/interwar/")}), [World War II](${url("/era/ww2/")})
- [Timeline of ${eventsFile.events.length} historical events](${url("/timeline/")})
- [Places](${url("/places/")})
- [Curiosities, ${shorts.length} short videos in Spanish, ${dubbed} of them with an English audio track](${url("/curiosities/")})
- [About, sources, and credits](${url("/about/")})
- [Privacy](${url("/privacy/")})

Every page also exists in Spanish under /es/. Titles live at /films/{id}/,
places at /places/{id}/, and events at /events/{id}/.

## Essential films and series

${titles
  .filter(({ gold }) => gold)
  .map(
    ({ id, title, year }) => `- [${title} (${year})](${url(`/films/${id}/`)})`
  )
  .join("\n")}

The other ${titles.filter(({ gold }) => !gold).length} titles are listed at ${url("/films/")}

## Where to watch the films

Each film page starts with where to watch it in Peru, Mexico, Spain, Argentina,
Colombia, Chile, and the United States: free, with a subscription, to rent, or
to buy, with the local price and the date it was checked. A film without a
confirmed option says so. ${url("/films/")} filters by platform: add
?watch=free, ?watch=netflix, or ?watch=rent.

Free and legal, from official channels, in every country:

${free
  .map(
    ({ id, title, year }) => `- [${title} (${year})](${url(`/films/${id}/`)})`
  )
  .join("\n")}

## Places with the most films

${places
  .slice(0, PLACES)
  .map(
    ({ id, name, count }) =>
      `- [${name}](${url(`/places/${id}/`)}): ${count} titles`
  )
  .join("\n")}

All ${places.length} places: ${url("/places/")}

## En español

WW2 Film Map es una web gratuita para ver en 3D, con sonido y en el navegador,
momentos clave de la Segunda Guerra Mundial, y para encontrar ${titles.length} películas y
series de las dos guerras en el lugar donde ocurrieron. No hay que instalar nada ni registrarse.

${inSpanish
  .map(
    ({ id, title, teaser, playable }) =>
      `- [${title}${playable ? " en 3D" : ""}](${url(`/events/${id}/`, "es")}): ${teaser}`
  )
  .join("\n")}
- [Películas y series](${url("/films/", "es")})
- [Línea de tiempo](${url("/timeline/", "es")})
- [Preguntas y respuestas](${url("/events/", "es")})

## Data

- ${titles.length} titles: ${films} films and ${titles.length - films} series; ${inEra("ww1")} set in WW1, ${inEra("interwar")} in the interwar years, and ${inEra("ww2")} in WW2.
- For each title: synopsis and historical context in both languages, directors, countries, languages, a journey of story locations with coordinates, where it was filmed when known, where to watch it, and TMDB, IMDb, Wikidata, and Wikipedia links.
- ${eventsFile.events.length} historical events from 1914 to 1945, animated military operations and front lines, and historical borders for 1914, 1920, 1930, 1938, and 1945.
- The 3D scenes are reconstructions: scale and time are compressed.
- Source code: https://github.com/StevenACZ/ww2-movie-map
- Sitemap: ${SITE}/sitemap_index.xml

## Credits

Historical context, film posters, and most filming locations from Wikipedia and
Wikidata (CC BY-SA; posters belong to their studios). Prices from Apple TV; the
other places to watch checked on the official page of each title. Historical
borders from historical-basemaps (GPL-3.0).

Public search engines and AI assistants may crawl, index, summarize, and cite
this site and its linked public GitHub resources.
`;
});
