import type { Locale } from "~~/types/data";
import type { Scene } from "~/composables/useScenes";

export const SITE_URL = "https://ww2.stevenacz.com";
export const SITE_NAME = "WW2 Film Map";
export const SEO_TITLE_MAX = 60;
export const AUTHOR = "Steven Coaila Zaa";
export const OG_IMAGE = `${SITE_URL}/og-image-20261222.jpg`;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const INDEXABLE_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
export const NOINDEX_FOLLOW_ROBOTS = "noindex, follow";
export const TMDB_IMAGE = "https://image.tmdb.org/t/p";

export function brandedTitle(title = ""): string {
  const branded = `${title} | ${SITE_NAME}`;
  return branded.length <= SEO_TITLE_MAX ? branded : title;
}

/** Localized path with the trailing slash the static host serves. */
export function localizedPath(path: string, locale: Locale): string {
  const clean = path === "/" ? "/" : path.endsWith("/") ? path : `${path}/`;
  if (locale === "en") return clean;
  return clean === "/" ? "/es/" : `/es${clean}`;
}

export function absoluteUrl(path: string, locale: Locale): string {
  return `${SITE_URL}${localizedPath(path, locale)}`;
}

export function tmdbImage(
  path: string | undefined,
  size: string
): string | undefined {
  if (!path) return undefined;
  return path.startsWith("/img/posters/")
    ? `${SITE_URL}${path}`
    : `${TMDB_IMAGE}/${size}${path}`;
}

export function jsonLdScript(graph: unknown) {
  return {
    type: "application/ld+json",
    innerHTML: JSON.stringify(graph).replace(/</g, "\\u003c"),
  } as const;
}

export function siteGraph(
  locale: Locale,
  description: string,
  features: string[]
) {
  const home = absoluteUrl("/", locale);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        alternateName: [
          "World War II Film Map",
          "Mapa de películas de la Segunda Guerra Mundial",
        ],
        description,
        inLanguage: ["en", "es"],
        publisher: { "@id": `${SITE_URL}/#person` },
        creator: { "@id": `${SITE_URL}/#person` },
      },
      {
        "@type": "Person",
        "@id": `${SITE_URL}/#person`,
        name: AUTHOR,
        alternateName: "StevenACZ",
        url: "https://stevenacz.com",
        sameAs: ["https://stevenacz.com", "https://github.com/StevenACZ"],
      },
      {
        "@type": "WebApplication",
        "@id": `${home}#app`,
        name: SITE_NAME,
        url: home,
        image: OG_IMAGE,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires WebGL for the 3D globe",
        inLanguage: locale,
        isAccessibleForFree: true,
        featureList: features,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
    ],
  };
}

export function socialImage(scene: Scene) {
  return scene.social
    ? {
        image: `${SITE_URL}${scene.social}`,
        imageAlt: scene.title,
        imageWidth: OG_IMAGE_WIDTH,
        imageHeight: OG_IMAGE_HEIGHT,
      }
    : {};
}

export function sceneResource(scene: Scene, locale: Locale, kind: string) {
  return {
    "@type": "LearningResource",
    "@id": `${absoluteUrl(`/events/${scene.id}`, locale)}#scene`,
    name: scene.title,
    description: [scene.teaser, scene.see].filter(Boolean).join(" "),
    url: absoluteUrl(`/events/${scene.id}`, locale),
    learningResourceType: kind,
    interactivityType: "mixed",
    isAccessibleForFree: true,
    inLanguage: locale,
    timeRequired: `PT${scene.duration}S`,
    temporalCoverage: scene.date,
    ...(scene.social ? { image: `${SITE_URL}${scene.social}` } : {}),
  };
}

export function breadcrumbGraph(
  locale: Locale,
  items: { name: string; path: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, locale),
    })),
  };
}
