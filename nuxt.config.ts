// https://nuxt.com/docs/api/configuration/nuxt-config
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hardSpacesPlugin } from "./scripts/build/hard-spaces";
import { ADS, ADS_ON } from "./shared/ads";
import lastmod from "./shared/lastmod.json";
import { regionIndex } from "./shared/utils/places";

const siteUrl = "https://ww2.stevenacz.com";

const titlesDir = fileURLToPath(new URL("./data/titles", import.meta.url));
const titles: { id: string; journey: { place: string }[] }[] = readdirSync(
  titlesDir
)
  .filter((file) => file.endsWith(".json") && !file.startsWith("._"))
  .flatMap(
    (file) =>
      JSON.parse(readFileSync(join(titlesDir, file), "utf8")).titles as {
        id: string;
        journey: { place: string }[];
      }[]
  );

const readData = (path: string) =>
  JSON.parse(
    readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")
  );

const regionOf = regionIndex(readData("./data/places.json").places);
const placeCounts = new Map<string, number>();
for (const title of titles) {
  const ids = title.journey.flatMap(({ place }) => {
    const region = regionOf.get(place);
    return region ? [place, region] : [place];
  });
  for (const place of new Set(ids)) {
    placeCounts.set(place, (placeCounts.get(place) ?? 0) + 1);
  }
}
const places = [...placeCounts].filter(([, n]) => n >= 2).map(([id]) => id);

const scenes = [
  ...readFileSync(
    fileURLToPath(new URL("./app/globe/setpieces/catalog.ts", import.meta.url)),
    "utf8"
  ).matchAll(/\n    id: "([a-z0-9-]+)",/g),
].map(([, id]) => id!);

const pagePaths = [
  "/",
  "/events",
  ...scenes.map((id) => `/events/${id}`),
  "/curiosities",
  "/films",
  "/timeline",
  "/about",
  "/privacy",
  "/places",
  "/era/ww1",
  "/era/interwar",
  "/era/ww2",
  ...titles.map((title) => `/films/${title.id}`),
  ...places.map((place) => `/places/${place}`),
];

const eventCount: number = readData("./data/events.json").events.length;
const operationCount: number = ["europe", "world"].reduce(
  (sum, file) =>
    sum + readData(`./data/operations/${file}.json`).operations.length,
  0
);

const localeAreas = [
  "films",
  "title",
  "places",
  "timeline",
  "about",
  "privacy",
  "setpieces",
  "director",
  "events",
];
const localeFiles = (code: string) => [
  `${code}.json`,
  ...localeAreas.map((area) => `${code}.${area}.json`),
];

const notFoundPage = (html: string) => {
  const section = (code: "en" | "es", home: string, tag: "h1" | "h2") => {
    const { common } = readData(`./i18n/locales/${code}.json`);
    return `<section class="container" lang="${code}"><${tag}>${common.notFound}</${tag}><p>${common.notFoundText}</p><a class="btn btn--gold" href="${home}">${common.home}</a></section>`;
  };
  return html
    .replace("<html", '<html lang="en"')
    .replace(
      /<title>[^<]*<\/title>/,
      `<title>${readData("./i18n/locales/en.json").common.notFound} | WW2 Film Map</title><meta name="robots" content="noindex, follow"><style>.not-found{display:grid;align-content:center;gap:56px;min-height:100dvh;text-align:center}.not-found p{margin:12px 0 24px}</style>`
    )
    .replace(
      '<div id="__nuxt"></div>',
      `<div id="__nuxt"><main class="not-found">${section("en", "/", "h1")}${section("es", "/es/", "h2")}</main></div>`
    );
};

// Google only supports a nonce, which a static site cannot give, or a looser
// policy: the hosts of its ads and of its consent message change without notice.
// The policy of the first page rules every page opened from it, so it is one for all.
const forAds = (sources: string) => (ADS_ON ? ` ${sources}` : "");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com${forAds(ADS.unsafeEval ? "https: 'unsafe-eval'" : "https:")}`,
  `style-src 'self' 'unsafe-inline'${forAds("https://fonts.googleapis.com")}`,
  `img-src 'self' data: blob: https://image.tmdb.org https://i.ytimg.com${forAds("https:")}`,
  `font-src 'self' data:${forAds("https://fonts.gstatic.com")}`,
  `connect-src 'self' https://cloudflareinsights.com https://image.tmdb.org${forAds("https:")}`,
  `frame-src https://www.youtube-nocookie.com${forAds("https:")}`,
  "object-src 'none'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  // frame-ancestors is ignored in a <meta> CSP; clickjacking is enforced
  // via the X-Frame-Options: DENY header on the host.
  ...(process.env.NODE_ENV === "production"
    ? ["upgrade-insecure-requests"]
    : []),
].join("; ");

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: false },

  modules: ["@nuxtjs/i18n", "@nuxtjs/sitemap"],

  css: [
    "@fontsource-variable/inter/wght",
    "@fontsource-variable/big-shoulders-display/wght",
    "@fontsource-variable/big-shoulders-stencil-display/wght",
    "@fontsource-variable/jetbrains-mono/wght",
    "~/assets/scss/main.scss",
  ],

  // Components rendered only on the client (dialogs, the globe) would lose
  // their scoped styles if Nuxt only inlined the styles used during SSR.
  features: {
    inlineStyles: false,
  },

  i18n: {
    baseUrl: siteUrl,
    defaultLocale: "en",
    strategy: "prefix_except_default",
    locales: [
      {
        code: "en",
        language: "en-US",
        name: "English",
        files: localeFiles("en"),
      },
      { code: "es", language: "es", name: "Español", files: localeFiles("es") },
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: "ww2_locale",
      redirectOn: "root",
    },
  },

  sitemap: {
    xsl: false,
    urls: () =>
      pagePaths.flatMap((path) => {
        const date = (lastmod as Record<string, string>)[path];
        return date
          ? ["", "/es"].map((prefix) => ({
              loc: `${prefix}${path === "/" ? "" : path}/`,
              lastmod: date,
            }))
          : [];
      }),
  },

  site: {
    url: siteUrl,
    name: "WW2 Film Map",
    trailingSlash: true,
  },

  app: {
    head: {
      titleTemplate: "%s | WW2 Film Map",
      meta: [
        { charset: "utf-8" },
        {
          name: "viewport",
          content: "width=device-width, initial-scale=1, viewport-fit=cover",
        },
        {
          "http-equiv": "Content-Security-Policy",
          content: contentSecurityPolicy,
        },
        { name: "author", content: "Steven Coaila Zaa" },
        { name: "referrer", content: "strict-origin-when-cross-origin" },
        { name: "theme-color", content: "#0b0c09" },
        { name: "color-scheme", content: "dark" },
        { name: "format-detection", content: "telephone=no" },
        { property: "og:site_name", content: "WW2 Film Map" },
        { name: "application-name", content: "WW2 Film Map" },
        { name: "apple-mobile-web-app-title", content: "WW2 Film Map" },
        { name: "mobile-web-app-capable", content: "yes" },
        {
          name: "apple-mobile-web-app-status-bar-style",
          content: "black-translucent",
        },
      ],
      script: [
        {
          key: "locale-root",
          innerHTML:
            'if(location.pathname==="/"){var m=document.cookie.match(/(?:^|; )ww2_locale=([^;]*)/);var l=m?m[1]:(navigator.language||"").slice(0,2).toLowerCase();if(l==="es")location.replace("/es/"+location.search+location.hash)}',
        },
      ],
      link: [
        {
          rel: "icon",
          type: "image/png",
          sizes: "32x32",
          href: "/favicon-32x32.png",
        },
        {
          rel: "icon",
          type: "image/png",
          sizes: "16x16",
          href: "/favicon-16x16.png",
        },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
        { rel: "manifest", href: "/manifest.json" },
        {
          rel: "alternate",
          type: "text/markdown",
          title: "AI-readable WW2 Film Map summary",
          href: "/llms.txt",
        },
        { rel: "preconnect", href: "https://image.tmdb.org", crossorigin: "" },
        { rel: "dns-prefetch", href: "https://www.youtube-nocookie.com" },
      ],
    },
  },

  hooks: {
    // The 3D player is a prefetch of 130 KB that most visits never use.
    "build:manifest"(manifest) {
      for (const chunk of Object.values(manifest))
        chunk.dynamicImports = chunk.dynamicImports?.filter(
          (id) => !id.includes("globe/setpieces/")
        );
    },
  },

  nitro: {
    prerender: {
      crawlLinks: true,
      failOnError: true,
      routes: [
        ...pagePaths,
        ...pagePaths.map((path) => (path === "/" ? "/es" : `/es${path}`)),
        "/data/world.json",
        "/data/map/en.json",
        "/data/map/es.json",
        "/data/atlas.json",
        ...titles.flatMap((title) => [
          `/data/titles/en/${title.id}.json`,
          `/data/titles/es/${title.id}.json`,
        ]),
        "/llms.txt",
        "/sitemap.xml",
      ],
    },
    hooks: {
      "rollup:before"(_nitro, config) {
        (config.plugins as unknown[]).unshift(hardSpacesPlugin());
      },
      "prerender:generate"(route) {
        if (route.route === "/404.html" && route.contents)
          route.contents = notFoundPage(route.contents);
      },
    },
    compressPublicAssets: true,
    output: {
      dir: "dist",
      publicDir: "dist/public",
    },
  },

  ssr: true,

  runtimeConfig: {
    public: {
      siteUrl,
      titleCount: titles.length,
      placeCount: places.length,
      eventCount,
      operationCount,
    },
  },

  routeRules: {
    "/_nuxt/**": {
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
  },

  vite: {
    plugins: [hardSpacesPlugin()],
    build: {
      cssTarget: ["chrome111", "edge111", "firefox114", "safari16.4"],
      // The CSP blocks fetch() of data: URLs, and the engine fetches its relief maps.
      assetsInlineLimit: (file) => (file.endsWith(".webp") ? false : undefined),
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: '@use "~/assets/scss/tokens" as *;\n',
        },
      },
    },
  },

  experimental: {
    viewTransition: true,
    defaults: {
      nuxtLink: {
        trailingSlash: "append",
        prefetchOn: { visibility: false, interaction: true },
      },
    },
    payloadExtraction: true,
    renderJsonPayloads: true,
  },
});
