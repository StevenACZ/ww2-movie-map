# Development guide

Back to the [README](../README.md).

## Tech Stack

- Nuxt 4 (static generation), Vue 3, TypeScript, SCSS
- three.js and topojson-client
- `@nuxtjs/i18n` and `@nuxtjs/sitemap`
- Lenis and Fontsource variable fonts
- Bun

## Static Build

```bash
bun run generate
```

The static site is written to `dist/public`.

## Commands

```bash
bun run format
bun run format:check
bun run typecheck
bun run check:data
bun run generate
bun run check:seo
bun run verify
bun run lastmod
bun scripts/geo/build-borders.ts --check
bun scripts/tmdb/sync.ts
```

`bun run check:seo` reads the generated site, so run it after `bun run generate`. `bun run verify` runs every check and both builds.

`bun scripts/tmdb/sync.ts` refreshes posters, ratings, cast, and trailers. It needs a TMDB API key in `TMDB_API_KEY` (or a read token in `TMDB_READ_TOKEN`).

## Project Structure

- `app/globe/`: three.js globe engine.
- `app/pages/`: globe, 3D events (`/events` and `/events/{id}`), curiosities (`/curiosities`), collection, era, title, place, timeline, about, and privacy pages.
- `app/components/`: page areas and shared UI.
- `server/`: build-time dataset and prerendered JSON payloads.
- `shared/`: scene, date, ad, and last-modified helpers used by the app, the server, and the scripts.
- `data/`: titles, events, operations, places, short videos, questions and answers, where to watch and where it was filmed, guides, and TMDB metadata.
- `public/geo/`: historical border files, their license, and the terrain credits.
- `scripts/`: data and SEO checks, Wikipedia lookup, border builder, TMDB sync, and event image, flag, poster, and social card builders.
- `i18n/locales/`: English and Spanish strings.

## Ads

Ads are off until `shared/ads.ts` has an AdSense publisher id and the id of at least one display unit. To see the slots, use Google's sample publisher `ca-pub-3940256099942544`, any ten digits per slot, and `test: true`; `bun run check:seo` rejects `test: true` so it never ships.

## Deployment

Pushes to `main` and a daily schedule run a GitHub Actions workflow that installs dependencies, refreshes TMDB data when a key is configured, refreshes where to watch each title, runs the checks, generates the static site, and publishes it to the production host.

## Feature list

- Own three.js globe with historical borders for 1914, 1920, 1930, 1938, and 1945; no map tiles or map API keys.
- Timeline from 1914 to 1945 that recolors countries by side or by war status and animates tanks, ships, planes, and front lines.
- Historical events on the globe and on a dedicated timeline page.
- Key events reconstructed in 3D with sound, opened from the strip on the globe, its pins, the timeline dock, or a page per event.
- Curiosities: short videos of the channel, linked to the events, places, and films they talk about.
- A nations-at-war panel with the belligerents of each date, grouped by side, with the flags they flew.
- Every title has a journey of story locations that can be followed on the globe.
- Collection of films and series with era pages for WW1, the interwar years, and WW2, plus a curated set of must-watch classics.
- Title pages with synopsis, historical context, trailer, and where-to-watch providers.
- Place pages that connect locations to every title set there.
- Page-level SEO: canonical and hreflang links, Open Graph, JSON-LD, sitemap, manifests, and `llms.txt`.
- Accessible and responsive: keyboard support, visible focus, reduced-motion support, and content available without JavaScript.

## Images

Rebuild the national flags with `bun run flags` and download missing posters with `bun run posters`.
