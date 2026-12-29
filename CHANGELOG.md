# Changelog

All notable changes to this project will be documented in this file.

This project follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- Film pages and guides show where to watch without listing prices. Apple TV links use the last verified availability by country. The platform filter lists Apple TV Store directly.

## [2026-12-23]

### Added

- Added Google AdSense ads to film, event, era, and place pages: one labeled unit per page, requested only when the reader gets near it. The globe and the 3D events never load them.
- Added aircraft and ships of their time to the map: 57 aircraft and 22 vessels with their own shape and paint, from the Taube and the Sopwith Camel to the Spitfire, the Bf 109, the Zero, and the B-29.
- Added 135 operations around the world, 286 in total, with routes at sea that never cross land.
- Added fights to the map where they happened: submarines against convoys and their escorts, torpedo and dive bombers against fleets, gun duels, and dogfights.

### Changed

- Planes bank in their turns and fly in formation, ships leave a wake, and a thin edge tells each side at a glance.
- Drawing the units of the map takes less time per frame, on desktop and on phones.
- The home page is lighter on phones, with less than half the data: photos below the map wait until the reader gets near them, the map asks only for the fields it draws, and the globe prepares its shaders before the first frame.
- On phones, the date panel of the map is a slim bar of one height, so Europe and the battles stay in sight while the story plays; a button opens what is in progress.

### Fixed

- Fixed the last mark of the map timeline touching the edge of the panel on wide screens.
- Added the site image to the structured data of the home page.
- Fixed the small maps of places and filming locations, which were empty in Firefox.
- Fixed the cards of the 3D events strip on the map: the border is whole at rest, on hover, on the active card, and on keyboard focus, the list fades at both ends only while there is more to see, and posters no longer show behind the strip.

## [2026-12-22]

### Added

- Added where to watch each title at the top of its page: free, subscription, rental, or purchase, with the price and link of the visitor's country and the date it was checked. It covers Peru, Mexico, Spain, Argentina, Colombia, Chile, and the United States. A title without a confirmed option says so and links to a search and to its disc edition.
- Added a platform filter to Films and to each era, and platform marks on the posters.
- Added where each title was filmed, on a map that tells it apart from where the story happens.
- Added what to watch first for each era and for 49 events, with the reason in one line.
- Added a refresh of prices and offers on each deploy and every day (`bun run watch`). A source that fails keeps its previous data.
- Added Stalingrad, Berlin, and Trinity to the 3D events, between 72 and 76 seconds long, each with its own sound.
- Added the Battle of Britain to the 3D events: September 15, 1940 in 67 seconds and twelve shots, with its own sound.
- Added the bridge at Remagen to the 3D events: March 7, 1945 in 62 seconds and eighteen shots, with its own sound and music.
- Added a director mode to the 3D events: a timeline with a mark and a name for each shot, 5 second and frame steps, four speeds, and a free camera that turns around the subject and goes back to the scene with one button.
- Added the Battle of Kursk to the 3D events: the tanks at Prokhorovka on July 12, 1943, in 72 seconds and thirteen shots, with its own sound and music.
- Added Iwo Jima to the 3D events: February 19 to March 4, 1945 in 75 seconds and thirteen shots, with its own sound and music.
- Added the fall of Berlin to the 3D events: April 16 to May 2, 1945 in 73 seconds and thirteen shots, with its own sound and music.
- Added a class mode: full screen, texts on or off, controls that hide on their own, and links that open a scene at an exact second (`?event=midway&t=33`).
- Added music to fifteen 3D events, with its own volume and credits.
- Added a page per 3D event (`/events/{id}`) with frames of the scene, a minute-by-minute account, sources, films, and nearby places, plus a gallery at `/events`.
- Added a strip of 3D events with moving previews to the globe, marks on the timeline dock, and links from films, places, eras, and the timeline.
- Added Curiosities, a page with the short videos of the channel. Covers are hosted on the site and YouTube opens only on click.
- Added 118 films, 2 series, 61 historical events, and 17 short videos to the data.
- Added sections under the globe: 3D events, eras, essential films, places, and curiosities.
- Added a real `lastmod` for every page of the sitemap (`bun run lastmod`).
- Added questions and answers to `/events`, visible on the page and shared with its structured data and `llms.txt`.
- Added a social image per event, cut from its scene, and structured data that describes each scene as a free learning resource.
- Added the credits of the terrain in the 3D events to About, both READMEs, and `public/geo/CREDITS-terrain.md`: U.S. Geological Survey, Copernicus, NOAA, and OpenStreetMap.
- Added a privacy page in English and Spanish: what the browser keeps, how visits are counted, YouTube, and ads.
- Added room for one labeled Google AdSense ad on film, event, era, and place pages, never on the globe or in the 3D events. It stays off, with no request to Google, until the publisher id is set.
- Added arrows to the event and curiosity rows, and a menu on the timeline dock for events whose dates sit too close.

### Changed

- Credits now name the sources in use: Wikipedia, Wikidata, Apple TV, and the official page of each title. TMDB and JustWatch were credited for data the site does not carry.
- Footer links and the breadcrumb of film and era pages have a 44 px touch area on phones.
- Rebuilt Dunkirk and Messines with new scenes and sound mixes. They run 74 and 68 seconds and can be played again.
- Rebuilt Hiroshima, Nagasaki, Pearl Harbor, Midway, and D-Day with real terrain, open sea, period ships and aircraft, and a new sound mix. Pearl Harbor runs 62 seconds, Midway 64, and D-Day 74.
- `llms.txt` is generated from the data: what the site answers, each event with its date and place, and the main pages.
- The home page says in its HTML that key events play in 3D with sound, for free, and lists them.
- Rebuilt the phone layout of the globe around a sheet that drags between three heights, with 44 px controls.
- The globe shows a still image with the page title first and starts the 3D engine after the page has loaded. The message about missing WebGL appears only when WebGL is missing, and a failed download offers a retry.
- The home page loads the full film index after the first paint.
- Scripts load after the main image and the fonts, and text keeps its size when the web fonts arrive.
- Posters on the globe group by their real size, so they no longer cover each other, and event labels stay inside the screen.
- Era pages list up to 18 places.
- Film filters apply at once, and posters move from the list to the film page.
- The README is short and available in English and Spanish; commands, structure, and deployment moved to `docs/development.md`.
- Shortened the home description and replaced the social image.
- Place cards draw the coast and the 1938 borders around each place instead of an empty grid.
- The film page on phones sets the poster beside the title.
- The map titles and posters leave room for the page title while it is on screen.
- On screens under 1200 px the timeline shows one compact row per event (image, date, title, and two lines) and opens the rest on tap. The page is about five times shorter on phones.
- The timeline groups events by year, with a year picker always at hand.
- On screens from 1200 px the two sides of the timeline overlap, so each card starts about halfway down the one before it.
- Date ranges inside one year show the year once.

### Fixed

- Fixed a freeze when the sound was turned off in the middle of a 3D event.
- The photo of the Berlin event is from the raids of November 1943. The one before was from July 1944.
- The Trinity event gives the energy of the explosion as 25,000 tons of TNT, the current estimate.
- The globe draws the eight main islands of Hawaii in their real place. Oahu sat 17 km too far west, so Pearl Harbor looked as if it were in open sea, and five islands were missing.
- The mushroom cloud of Hiroshima and Nagasaki no longer loses part of its stem from some angles or on slower graphics cards.
- Film pages count the different places named in the story instead of its stops, and counters that reach one no longer use the plural in English and Spanish.
- Photo credits on the Spanish event and about pages are in Spanish, and `llms.txt` states the language of the short videos.
- A 3D event opens from every button and link after another one has closed, after touching the globe, with a film open, and before the globe has loaded. The browser's Back button closes it.
- The smoke column of Hiroshima and Nagasaki reaches the ground at the lowest quality.
- The bombs of Hiroshima and Nagasaki leave the bay of the aircraft instead of waiting in the air.
- The JustWatch search opens the right page in each country instead of a 404 in Peru, Mexico, Spain, and others.
- "EE. UU." and figures such as "156 000" no longer break across two lines.
- On phones the globe stays above the sheet and the film panel, so the place of the film is no longer covered.
- Commas and accents in large titles no longer touch the next line, in English and Spanish.
- The footer names Dunkirk, Stalingrad, Versailles, and Normandy in Spanish on Spanish pages, and year ranges there stay on one line.
- The event gallery no longer runs past the right edge between 900 and 1040 px.
- The page title on the globe no longer sits under the "Explore more" button on medium screens.
- Links that open the globe on a 3D event, film, era, or place work on a direct load, and the film list keeps its filters after a reload.

## [2026-12-21]

### Added

- Added a Normandy page that gathers the five D-Day and Normandy titles with their stops.
- Added links from timeline events to nearby places, and a row of the most filmed places to each era page.
- Added readable content to `404.html` for visitors and crawlers without JavaScript.
- Added `check:seo`, a check of titles, place sentences, place links, and sitemaps in the generated site.

### Changed

- Made film titles keep their description and drop the site name when both do not fit in 60 characters.
- Corrected articles and prepositions in the place titles, headings, and descriptions in English and Spanish.

## [2026-09-27]

### Changed

- Rebuilt Hiroshima and Nagasaki with detailed B-29s, distinct bomb exteriors, river and valley scenery, volumetric cloud billows, seven chapters and layered sound.
- Added historical Bf 109, Fw 190, Spitfire and Mustang aircraft to the globe, with bounded dogfights, moving tracer bursts and a fixed visible-unit budget.
- Improved D-Day aircraft and audio, and separated landing and evacuation routes to prevent ships from intersecting.
- Collapsed the left map sidebar by default while keeping its manual toggle.

- Rebuilt Dunkirk as a seven-chapter evacuation with a detailed East Mole, boarding troops, varied rescue boats, V/W-class destroyers, Spitfires and Ju 87s.
- Added animated surf, ship wakes, diving aircraft, water impacts and a slower cinematic camera journey.
- Added licensed sea, boat-engine and Spitfire recordings with stereo positioning, synchronized ambience and live sound controls.

## [2026-09-26]

### Added

- Added an own three.js 3D globe with historical borders for 1914, 1920, 1930, 1938, and 1945.
- Added a 1914–1945 timeline that colors countries by side or by war status and animates tanks, ships, planes, and front lines.
- Added 222 films and series across WW1, the interwar years, and WW2, each with a journey of story locations.
- Added 105 historical events on the globe and on the timeline page.
- Added era pages for WW1, the interwar years, and WW2, place pages, and a places index.
- Added a Spanish version of the whole site under `/es/` with hreflang alternates.
- Added TMDB posters, ratings, trailers, and JustWatch watch providers through a sync script and a daily scheduled refresh in the deploy workflow.
- Added data validation, Wikipedia lookup, and historical border build scripts.
- Added special events: 3D reconstructions of Messines, Dunkirk, Pearl Harbor, Midway, D-Day, Hiroshima, and Nagasaki, opened from a list on the map.
- Added a situation report that shows the month, the current event, and the operations in progress while the timeline plays.
- Added a 2D atlas of places with region presets, pan, and zoom on the places index.
- Added archival images with credits and licenses to the timeline events.
- Added 15 dated front lines with a consistency check.
- Added self-hosted posters for 217 titles, sourced from Wikipedia, letterboxed when the original is not a portrait poster, with small variants for globe markers.
- Added mini-maps and poster previews to place cards, and search by country, title, and alternative names on the places index.
- Added 3D event pins on the globe that open each special event with one click.
- Added a nations-at-war panel that lists the belligerents of the current date by side with the flags they flew, and flags in the country tooltip, from 110 Wikimedia Commons flags.

### Changed

- Redesigned the site as a dark war-room interface with stencil and condensed typography, film grain, and scroll-driven motion that respects reduced-motion preferences.
- Rebuilt the film collection, title pages, timeline, and about page on a new bilingual data model.
- Updated the README, agent guide, `llms.txt`, robots, manifests, and tile color for the new site.
- Made units move at a calmer pace: planes circle and fly sorties, infantry marches, and density stays capped late in the war.
- Improved globe performance: idle animation runs at 30 fps, rendering stops offscreen, overlays update only on camera moves, and resolution adapts to slow devices.
- Made the mouse wheel zoom toward the cursor.
- Redesigned the era cards on the films index as photo cards.
- Merged overlapping markers on the places atlas until zoomed in, anchored zoom buttons on the places with titles, and kept the atlas view when returning to it.
- Made map panels opaque and kept the date bar clear of the legend.
- Moved special events into the timeline dock as a highlighted launcher that features the event nearest to the current date, with its list opening above the dock and a 3D chip on the globe for events that have a reconstruction.
- Extended the map sidebar and the title panel to the full height of the map, with the timeline dock between them.
- Made globe posters grow as the camera zooms in, loading the larger image up close.
- Replaced the synthesized sounds with real recordings: a WW1 army whistle, interwar radio static, an M1 Garand shot with its clip ping, a typewriter key, a 16 mm projector, and explosions and bomber engines in the special events.
- Made special events play over a neutral terrain globe, with an arcing camera flight, a cinematic vignette, and a less mechanical camera shake.

### Removed

- Removed the Leaflet map and CARTO tiles, which required an API key and stopped rendering.

### Fixed

- Fixed hairline seams across country fills on the globe.
- Fixed a flash of English and a hydration mismatch for returning Spanish visitors on the home page.
- Fixed country fills breaking into triangles while the borders of two eras crossfade.
- Fixed place cards pulsing and vanishing on hover because a scoped style leaked to the whole card.
- Fixed slow panning over Europe by keeping globe markers and labels on their own compositor layers and skipping unchanged DOM writes.

## [Unreleased]

### Added

- Added curated historical context paragraphs to the Greyhound, Stalingrad, The Pianist, Patton, and Schindler's List film pages.
- Added a 1200x630 social preview image for richer search and sharing cards.

### Changed

- Standardized frontend repository tooling, assistant guidance, formatting configuration, and verification scripts.
- Improved page-level SEO metadata, canonical URLs, structured data, robots, manifests, and PWA icons.
- Updated README and agent maintenance guidance for the current Nuxt/Vue static deployment flow.
- Updated Nuxt, Vue, `@nuxtjs/sitemap`, Sass, and related build dependencies to patched current releases.
- Reworked the changelog into Keep a Changelog 1.1.0 style with typed change categories.
- Kept `AGENTS.md` as the public maintenance guide and `CLAUDE.md` as a pointer.
- Ignored local `docs/` notes.

### Fixed

- Film markers expose their titles to keyboard and assistive-technology users.

- Made welcome, trailer, and mobile film dialogs keyboard-accessible with named dialogs, managed focus, and Escape dismissal.
- Kept map WASD navigation clear of browser shortcuts and dialogs, stopped movement on focus loss, and removed idle animation frames.
- Removed the README license claim and link because no license file is published in the repository.

- Stabilized timeline date rendering across server and browser time zones to avoid hydration mismatches.
- Hardened the deploy workflow so a superseded run cannot leave the live docroot half-synced, post-deploy validation cannot pass against another site, and a hung run cannot hold the concurrency group.

### Security

- Hardened external content handling for trailers, map marker images, CSP, `target="_blank"` links, and audit coverage.
- Removed unused direct dependencies and pinned the patched `devalue` release through package overrides.
- Pinned patched transitive build and development dependencies for the current Nuxt/Vite audit advisories.
- Tightened the deployment workflow so available quality checks fail the deploy when they fail.

## [2026-05-28]

### Added

- Added a `prefers-reduced-motion` guard and subtle film-card lift micro-interaction.

### Changed

- Replaced all emoji iconography with Lucide-style inline SVG icon components under `app/components/icons/`.
- Flattened the beige/gold gradients to a solid-color identity with new surface tokens and softened panel, map-control, and page surfaces.
- Recompressed PWA icons and the OG image with oxipng and lazy-loaded film poster images in modals and panels.
- Gated the deploy on SSH config, added a post-deploy live-site validation, and bumped CI to Node 22.

## [2026-05-13]

### Added

- Added SEO/security hardening baseline with CSP, JSON-LD consistency, and manifest alias.

### Changed

- Unified social image references to the real public OG asset.
