# WW2 Film Map Guide

## Scope

Public bilingual Nuxt site for WW2 Film Map: a 3D globe, film and series collection, places, and timeline covering WW1, the interwar years, and WW2. Keep it production-safe, historically accurate, accessible, and free of private infrastructure details.

## Security and Privacy

- Never commit secrets, tokens, private keys, internal IPs, environment dumps, local machine paths, or private deployment notes.
- Keep `AGENTS.md`, `README.md`, `README.es.md`, `docs/development.md`, and `CHANGELOG.md` public-safe; the two READMEs say the same in each language.
- Keep local/private notes in ignored `docs/`; only `docs/development.md` and the README images in `docs/images/` are tracked.
- Do not add external scripts, embeds, fonts, map or tile providers, or analytics without updating the CSP and documenting the reason.
- Use only public HTTPS URLs for film, trailer, image, and metadata references.

## Assistant Surface

- `AGENTS.md` is the source of truth for repo guidance.
- Claude Code 2.1.277+ reads `AGENTS.md` directly; no project bridge is needed.
- Do not add repo-local `.agents/skills/` or `.claude/skills/` unless a reusable workflow genuinely needs one. If skills are added later, `.agents/skills/` is canonical and `.claude/skills/*` must be symlinks to it.

## Project Overview

| Field   | Value                                                                                      |
| ------- | ------------------------------------------------------------------------------------------ |
| URL     | `https://ww2.stevenacz.com` (EN at `/`, ES at `/es/`)                                      |
| Repo    | `https://github.com/StevenACZ/ww2-movie-map`                                               |
| Stack   | Nuxt 4 SSG, Vue 3, TypeScript, SCSS, three.js, topojson-client, Lenis, Bun 1.4.1           |
| Modules | `@nuxtjs/i18n` v10 (`prefix_except_default`), `@nuxtjs/sitemap`, Fontsource variable fonts |
| Output  | `nuxt generate` → `dist/public`, every route prerendered with `crawlLinks` + `failOnError` |

## Structure

- `app/globe/`: own three.js globe engine (countries, historical borders, front lines, units, overlay, palette). No map tiles, no map API keys.
- Units of the globe: `units.ts` picks formations by view and budget, `rails.ts` holds the routes, `encounters.ts` the fights, `cast.ts` the craft of each date and side, `craft-layer.ts` and `effects.ts` the drawing. `land-mask.ts` keeps ships off land. Models live in `arsenal/map*.ts`, loaded apart from the scenes.
- `app/pages/`: `/` (globe with 1914–1945 timeline, sections below it), `/events`, `/events/[id]`, `/curiosities`, `/films`, `/films/[id]`, `/era/{ww1,interwar,ww2}`, `/places`, `/places/[id]`, `/timeline`, `/about`, `/privacy`.
- `app/components/{map,home,scene,short,title,collection,place,timeline,about}/`: page areas; shared `Icon.vue`, `TitlePoster.vue`, `TitleTile.vue`, `AppHeader`, `AppFooter`, `AppLogo`.
- `app/composables/`: `usePageSeo`, `useIndexData`, `useMapIndex` (home: full index after the first paint), `useScenes`, `useShorts`, `useSheet`, `useSwipePanel`, `useSound`, `useLenis`.
- `app/utils/seo.ts`: site URL, localized paths, TMDB image URLs, JSON-LD helpers.
- `app/assets/scss/`: `main.scss` (CSS variables, global classes) and `_tokens.scss` (auto-injected breakpoints, easings, mixins).
- `server/utils/dataset.ts`, `server/api/**`, `server/routes/data/**`: build-time dataset and prerendered JSON payloads.
- `shared/ads.ts`: every AdSense setting; `app/components/ad/Slot.vue` and `app/utils/ads.ts` use it.
- `shared/utils/time.ts`: date helpers and era ranges. `types/data.ts` (source schema), `types/view.ts` (payloads).
- `i18n/locales/`: base `en.json`/`es.json` plus one file per area (`en.<area>.json`, `es.<area>.json`).
- `scripts/`: data validator, Wikipedia lookup, border builder, TMDB sync, event images and posters (`scripts/images/`).

## Data

- `app/globe/setpieces/catalog.ts` is the only list of 3D events: the gallery, pages, strip, timeline marks, sitemap, and `check:seo` follow it. Each one needs text in `*.setpieces.json` and frames in `app/assets/scenes.json` (`public/img/scenes`).
- 3D scenes depend only on `t` (no `Math.random`, clocks, or accumulated state), so the timeline can jump anywhere. Declare `shots` and `scene.floor`, and frame with `frameShot` so the free camera works. Music lives in `SCORES` (`director/music.ts`).
- `data/answers.json`: questions and answers of `/events` (visible block, `FAQPage`, and `llms.txt`). `check:seo` compares its counts, both READMEs, and this file with the data; when a scene is added, `which-events` must name it.
- A new scene also needs `scenes.names.<id>` and `scenes.see.<id>` (one true sentence on what is seen) in `*.events.json`, and `bun scripts/images/social.ts` after its frames change.
- `PAUSED_SCENES` (`shared/utils/scenes.ts`) lists scenes that keep their page and offer no way to play: no strip, pin, dock mark, duration, or `LearningResource`. `check:seo` ties it to the scenes that remain in `app/globe/setpieces/scenes/` and to `which-events`.
- `data/shorts.json`: channel videos; `topics` holds event, place, title, or era ids and drives every link to a video.
- `shared/lastmod.json`: written only by `bun run lastmod` (git blame of the data); run it after a data change and commit it.

- `data/titles/*.json`: 342 films and series (WW1, interwar, WW2), bilingual text, journeys with stops.
- `data/events.json`: historical events. `data/places.json`: place descriptions.
- `data/operations/{europe,world}.json`: animated units and front-line snapshots. `craft`, `escort`, and `foe` take ids of `shared/crafts.ts`; without them the globe picks by date, side, and area. `foe` only where that attacker really fought there. Sea routes must not cross land (`check:data`).
- `data/geo/countries.json` and `public/geo/borders-{1914,1920,1930,1938,1945}.json`: country metadata and historical borders.
- `data/tmdb.json` and `public/data/watch/{id}.json`: written only by `scripts/tmdb/sync.ts`; never edit by hand. Empty until a TMDB key exists; `bun run watch` reads the second one.
- `data/watch.json`: where to watch each title, by country; written only by `bun run watch` (`scripts/watch/sync.ts`) from `data/watch-sources.json`, the only part edited by hand. The script always exits 0 and keeps the previous data of a source that fails.
- `data/filming.json`: where each title was filmed, apart from the journey, which is where the story happens. `data/guides.json`: what to watch first, by era and by event.
- `data/posters.json` and `public/img/posters/{,sm/}{id}.webp`: written only by `bun run posters` (Wikipedia infobox posters, 342x513 and 92x138); they take precedence over TMDB poster paths.

Invariants:

- Title `id` is kebab-case `slug-year` and the year matches the release year.
- Every title journey has exactly one `primary` stop.
- `bun scripts/data/validate.ts` must pass (errors fail; warnings are reviewed).
- Borders derive from historical-basemaps (GPL-3.0). Keep `public/geo/LICENSE-historical-basemaps.txt` and the About credit; rebuild only with `scripts/geo/build-borders.ts`. `REDRAWN` (`scripts/geo/sources.ts`) replaces islands the source draws displaced, from Natural Earth (public domain); `--redraw` applies it to the committed files without the source, whose current names no longer match. After a rebuild run `scripts/geo/build-locator.ts`, which draws `public/img/globe/coast-1938-20261223.svg` for `PlaceLocator`.
- Every relief in `app/globe/setpieces/cine/dem/` has a row in `public/geo/CREDITS-terrain.md` with its real sources, read from the `x-amz-meta-x-imagery-sources` header of its tiles. The About credit covers 3DEP, SRTM, GMTED2010, EU-DEM, ETOPO1, and OpenStreetMap; a relief from any other source needs its own wording there.
- Credit only the sources in use: Wikipedia and Wikidata, Apple TV, and the official page of each title. If TMDB data ever ships, add its logo, the notice "This product uses the TMDB API but is not endorsed or certified by TMDB." and JustWatch for its providers.
- A title without an offer in a country is "not confirmed", never "not available". Say "only on disc" only if `sources.tmdb.ok` is true in `data/watch.json`.
- The country comes from `useRegion()` alone (saved choice, time zone, then Peru in Spanish and the United States in English). Price, link, text, and picker read it; never derive a country elsewhere.
- Offers change on every deploy: never write their counts in `data/answers.json`, the READMEs, or this file.
- A place page exists only for places referenced by two or more titles; links to other places break static generation.
- A region page (`/places/normandy`) is an entry of `data/places.json` with `includes`: the listed places count as stops of the region in the dataset, the atlas, and the globe filter.
- A place whose name needs an article inside a sentence carries `inName` ("the River Kwai", "el río Kwai"), and `preposition` when English does not say "in".

## Commands

```bash
bun install
bun run dev
bun run format
bun run verify
bun scripts/data/validate.ts
bun scripts/geo/build-borders.ts --check
bun run watch
bun scripts/tmdb/sync.ts
bun scripts/data/wiki-lookup.ts "Stalingrad (1993 film)"
```

- `bun run verify` runs format check, data checks, Nuxt typecheck, build, static generation, `bun run check:seo`, and `bun run audit:deps`.
- `check:seo` reads `dist/public`: titles (60 characters, no duplicates), place sentences, place links on the timeline and eras, region links, sitemaps, and `404.html`. Add `--places` to print every place sentence.
- `audit:deps` is `bun audit` minus GHSA-86w9-cpqp-85rv (`node-forge`, no patched release; it only reaches the dev server through `listhen` and never ships in the static output). Drop the ignore once a fixed `node-forge` exists.
- TMDB sync reads `TMDB_API_KEY` or `TMDB_READ_TOKEN`; supports `--only <id,id>` and `--fixture <dir>`.
- Never run `nuxt build`, `generate`, `typecheck`, or `prepare` while `nuxt dev` runs on the same checkout; they share `.nuxt`. Typecheck against a running dev server with `bunx vue-tsc -b --noEmit`.
- Use Bun because this repo tracks `bun.lock`. Do not commit `.output/`, `.nuxt/`, `dist/`, local docs, or env files.

## SEO and Structured Data

- `brandedTitle()` adds the site name only when the title stays within 60 characters.
- Every page calls `usePageSeo()` with the locale-agnostic path; it owns title, description, canonical, hreflang, Open Graph, robots, and JSON-LD.
- `nuxt.config.ts` owns CSP, i18n, sitemap, prerender routes, and head defaults.
- `server/plugins/script-priority.ts` lowers the priority of scripts so the main image and the fonts load first; keep the first image of a page `eager` with `fetchpriority="high"`.
- Nuxt hydrates prerendered pages with an empty `route.query` and restores it later: read it in a `watch`, never only in `setup` or `onMounted`.
- Event pages use `WebPage` with a `LearningResource`; never `Event`, which is for things people can attend.
- Keep structured data truthful. No fake ratings, reviews, awards, availability, or claims absent from the data.
- Keep `public/manifest.json` and `public/site.webmanifest` aligned, and `robots.txt` declaring the production sitemap.
- `/llms.txt` is generated by `server/routes/llms.txt.get.ts` from the data; edit that file when routes change.
- `scripts/build/hard-spaces.ts` joins "EE. UU." and thousands with a hard space in every JSON text at build time; write normal spaces in the data.

## External Content Rules

- Use `https://www.youtube-nocookie.com` for embedded trailers.
- Any new external image, media, or API host must be added deliberately to the CSP in `nuxt.config.ts`.
- Any URL rendered into HTML/CSS must come from public HTTPS data and be validated or allowlisted when it can reach attributes, embeds, or inline styles.

## Ads

- `shared/ads.ts` is the only place for the AdSense ids. While `client` is empty there are no ads, the CSP stays closed, and nothing is requested from Google. `check:seo` fails on a malformed id, on `test: true`, and on a second slot in a page.
- One manual unit per page, at most: film (after the historical context), event (between the guide and the films), era and place (near the end). Never on the globe, 3D scenes, director mode, timeline, indexes, About, or a page under `AD_MIN_WORDS`. No auto, anchor, or full-screen ads.
- Sizes are fixed: 300x250, 336x280 from 480 px, 728x90 from 800 px. The space is reserved before the request and closes out of sight when Google has no ad, without moving what is being read.
- The label is "Advertisements" or "Anuncios"; the AdSense policy admits no other wording.
- With ids set, the CSP opens `script-src`, `frame-src`, `img-src`, and `connect-src` to `https:`, plus Google Fonts: Google publishes no list of hosts, and a static site cannot give a nonce. The rest stays closed.
- `app/plugins/globe-without-ads.client.ts` opens the globe with a full navigation when the page already loaded the ad tag, so the 3D never shares a document with it.
- `/privacy` lists every key the site stores and every third party. Update it, and `UPDATED` in `privacy.vue`, when either changes.

## UI Guidelines

- Icons are inline SVG through `Icon.vue`. Do not use emoji anywhere in the UI.
- Content must be visible and usable without JS and under `prefers-reduced-motion: reduce`; wrap motion in the `motion` mixin.
- Display text takes its line height from `--lh-display` (looser in Spanish), so commas and accents never touch the next line.
- Timeline events are compact rows under 1200 px (`EventCard.vue`, `is-open`; all open without scripting). From 1200 px every item of the chapter grid spans two rows, the year headings too: one single-row item freezes its row and breaks the overlap. `content-visibility` estimates heights, so jumps go through `jump()` in `timeline.vue`.
- Scroll-driven animations live inside `@supports (animation-timeline: view())` with longhand properties.
- Mobile first: no horizontal overflow at 390px; designed at 1440px.
- Reserve image space with `aspect-ratio`; lazy-load everything except the LCP image.
- Component styles are `<style lang="scss" scoped>`; reuse tokens and global classes instead of new ones.
- Never write `:global(.parent) .child` in scoped styles: Vue compiles it to `.parent` alone and the rule hits the
  whole ancestor (a hover ping pulsed entire place cards). Write `.parent .child`; prove with `rg ':global\(' app`.
- Spanish copy is neutral Latin American Spanish with correct accents.
- Sound plays only on deliberate user actions, never on scroll or hover. Sounds are licensed recordings in `public/audio/` (credits in `public/audio/CREDITS.md`); keep new ones CC0 or CC BY with attribution.
- Never a colored accent stripe on any edge of cards, callouts, toasts, list items or quotes (left or top: `border-left`, `inset Npx 0 0` / `inset 0 Npx 0` shadows, `::before` bars); use a full hairline border, a subtle tint, a dot or an image.
- Nothing over the globe uses `backdrop-filter` (use the `panel` mixin, not `glass`); the globe renders on demand and caps DPR at 1.5.

## Verification

Before any commit or push, run:

```bash
bun run format
bun scripts/data/validate.ts
bun scripts/geo/build-borders.ts --check
bun run verify
```

For SEO work, inspect the generated `dist/public` output for JSON-LD, canonical and hreflang links, descriptions and Open Graph tags, the CSP meta tag, valid manifests, and a valid `sitemap_index.xml` listing both locale sitemaps (the module turns `/sitemap.xml` into a redirect page).

## Deploy

- Push to `main` triggers GitHub Actions on the self-hosted runner: install, optional TMDB refresh, `bun run watch`, checks, `generate`, then rsync of `dist/public` to production.
- A daily schedule rebuilds with fresh prices and offers; neither refresh step blocks the deploy, and the TMDB one runs only when the `TMDB_API_KEY` secret exists.
- A failing dependency audit blocks push and manual deploys. On the daily schedule it deploys anyway, warns, and opens or updates one issue titled "Dependency audit failing on scheduled deploys"; that issue is the signal to patch the dependencies.
- The workflow deploys only when its SSH configuration is present and validates the live site, `robots.txt`, and sitemap after rsync.
- After pushing, verify the Actions run and the production URL.

## Git Safety

- Use conventional commits.
- Do not use destructive git operations unless explicitly requested.
- Do not mention AI tools or automated authorship in commits, PRs, changelogs, or release notes.
