<p align="center">
  <img src="docs/images/icon.svg" width="128" height="128" alt="WW2 Film Map icon">
</p>
<h1 align="center">WW2 Film Map</h1>
<p align="center">The world wars through film, on an interactive 3D globe.</p>
<p align="center"><strong>English</strong> &nbsp; <a href="README.es.md">Español</a></p>
<p align="center">
  <img src="https://img.shields.io/badge/films_and_series-342-2563eb" alt="342 films and series">
  <a href="https://github.com/StevenACZ/ww2-movie-map"><img src="https://img.shields.io/github/stars/StevenACZ/ww2-movie-map?label=stars&color=f59e0b" alt="GitHub stars"></a>
</p>
<p align="center">
  <a href="https://ww2.stevenacz.com/"><img src="https://img.shields.io/badge/Open_the_site-2563eb?style=for-the-badge" alt="Open the site"></a>
</p>

<p align="center">
  <img src="docs/images/preview.webp" width="760" alt="The globe in November 1942, with film posters where each story happens, the 3D events and the timeline">
</p>

## Features

- **342 films and series** about the First World War, the years between the wars and the Second World War.
- **A 3D globe of its own:** historical borders for 1914, 1920, 1930, 1938 and 1945, with no map provider or API keys.
- **A timeline from 1914 to 1945:** move the date and countries change sides while the front lines move.
- **A map that is alive:** the aircraft, ships and submarines of each year cross both hemispheres and fight where it happened, from the Sopwith Camel to the Spitfire, the Zero and the B-29.
- **Key events in 3D, with sound:** Pearl Harbor, D-Day, Hiroshima and others play on the globe, and each one has its own page with the facts minute by minute.
- **Director mode in every 3D event:** a timeline, four speeds, a free camera, full screen, and links to an exact second.
- **Curiosities:** short videos about the machines and strange stories of both wars, linked to their events, places and films.
- **Follow each story:** every title has its places on the globe, its historical context and where to watch it, with a trailer when there is one.
- **English and Spanish,** with keyboard support, reduced motion and content that works without JavaScript.

## Run it locally

You need [Bun](https://bun.sh/) 1.4.1 or later and Node.js 22.19 or later.

```sh
git clone https://github.com/StevenACZ/ww2-movie-map.git
cd ww2-movie-map
bun install
bun run dev
```

Then open `http://localhost:3000`. It is a static site made with Nuxt 4, Vue 3, TypeScript and three.js. Commands, structure and data updates are in the [development guide](docs/development.md).

## Data and credits

- **[Apple TV](https://tv.apple.com/):** rental and purchase prices, read from the store of each country.
- **YouTube, Netflix, HBO Max, Wikimedia Commons and The Criterion Collection:** the other places to watch, checked on the official page of each title.
- **[historical-basemaps](https://github.com/aourednik/historical-basemaps):** historical borders, under GPL-3.0. See [its license](public/geo/LICENSE-historical-basemaps.txt).
- **[Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) and [OpenStreetMap](https://www.openstreetmap.org/copyright):** terrain of the 3D events. See [the terrain credits](public/geo/CREDITS-terrain.md).
- **Wikipedia and Wikidata:** historical context and identifiers, under CC BY-SA.
- **Posters:** they come from the Wikipedia article of each title and are shown at small size to identify it.
- **Wikimedia Commons, flags:** historical national flags, in the public domain or under CC BY-SA. Author, source and license of each one in [its credits](public/flags/CREDITS.md).
- **Wikimedia Commons, event images:** in the public domain or under CC0, CC BY and CC BY-SA. Author, source and license of each one in [the image list](data/event-images.json) and next to the image on the site.
- **Freesound:** sound effects under CC0 and CC BY 4.0, with recordings by juskiddink, craigsmith, duckduckpony and others. Author, source and license of each file in [the sound credits](public/audio/CREDITS.md).

## License

The application code has no published license. Third-party data keeps its own license, as listed above.
