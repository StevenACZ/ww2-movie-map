<p align="center">
  <img src="docs/images/icon.svg" width="128" height="128" alt="Icono de WW2 Film Map">
</p>
<h1 align="center">WW2 Film Map</h1>
<p align="center">Las guerras mundiales a través del cine, en un globo 3D interactivo.</p>
<p align="center"><a href="README.md">English</a> &nbsp; <strong>Español</strong></p>
<p align="center">
  <img src="https://img.shields.io/badge/pel%C3%ADculas_y_series-342-2563eb" alt="342 películas y series">
  <a href="https://github.com/StevenACZ/ww2-movie-map"><img src="https://img.shields.io/github/stars/StevenACZ/ww2-movie-map?label=estrellas&color=f59e0b" alt="Estrellas en GitHub"></a>
</p>
<p align="center">
  <a href="https://ww2.stevenacz.com/es/"><img src="https://img.shields.io/badge/Abrir_el_sitio-2563eb?style=for-the-badge" alt="Abrir el sitio"></a>
</p>

<p align="center">
  <img src="docs/images/preview.webp" width="760" alt="El globo en noviembre de 1942, con afiches de películas en los lugares de cada historia, los eventos en 3D y la línea de tiempo">
</p>

## Funciones

- **342 películas y series** sobre la Primera Guerra Mundial, el periodo de entreguerras y la Segunda Guerra Mundial.
- **Un globo 3D propio:** fronteras históricas de 1914, 1920, 1930, 1938 y 1945, sin proveedor de mapas ni claves de API.
- **Una línea de tiempo de 1914 a 1945:** mueve la fecha y los países cambian de bando mientras avanzan los frentes.
- **Un mapa con vida:** los aviones, barcos y submarinos de cada año recorren los dos hemisferios y combaten donde ocurrió, del Sopwith Camel al Spitfire, el Zero y el B-29.
- **Eventos clave en 3D, con sonido:** Pearl Harbor, el Día D, Hiroshima y otros se reproducen sobre el globo, y cada uno tiene su propia página con los hechos minuto a minuto.
- **Modo director en cada evento en 3D:** línea de tiempo, cuatro velocidades, cámara libre, pantalla completa y enlaces a un segundo exacto.
- **Curiosidades:** videos cortos sobre las máquinas y las historias raras de las dos guerras, enlazados con sus eventos, lugares y películas.
- **Sigue cada historia:** cada título tiene sus lugares en el globo, su contexto histórico y dónde verlo, con tráiler cuando existe.
- **Inglés y español,** con uso por teclado, movimiento reducido y contenido que funciona sin JavaScript.

## Correrlo en tu equipo

Necesitas [Bun](https://bun.sh/) 1.4.1 o posterior y Node.js 22.19 o posterior.

```sh
git clone https://github.com/StevenACZ/ww2-movie-map.git
cd ww2-movie-map
bun install
bun run dev
```

Después abre `http://localhost:3000`. Es un sitio estático hecho con Nuxt 4, Vue 3, TypeScript y three.js. Los comandos, la estructura y la actualización de datos están en la [guía de desarrollo](docs/development.md) (en inglés).

## Datos y créditos

- **[Apple TV](https://tv.apple.com/):** precios de alquiler y compra, leídos en la tienda de cada país.
- **YouTube, Netflix, HBO Max, Wikimedia Commons y The Criterion Collection:** las demás opciones para verlas, comprobadas en la página oficial de cada título.
- **[historical-basemaps](https://github.com/aourednik/historical-basemaps):** fronteras históricas, con licencia GPL-3.0. Mira [su licencia](public/geo/LICENSE-historical-basemaps.txt).
- **[Mapzen Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) y [OpenStreetMap](https://www.openstreetmap.org/copyright):** relieve de los eventos en 3D. Mira [los créditos del relieve](public/geo/CREDITS-terrain.md) (en inglés).
- **Wikipedia y Wikidata:** contexto histórico e identificadores, con licencia CC BY-SA.
- **Afiches:** vienen del artículo de Wikipedia de cada título y se muestran en tamaño pequeño para identificarlo.
- **Wikimedia Commons, banderas:** banderas nacionales históricas, de dominio público o con licencia CC BY-SA. Autor, fuente y licencia de cada una en [sus créditos](public/flags/CREDITS.md).
- **Wikimedia Commons, imágenes de eventos:** de dominio público o con licencias CC0, CC BY y CC BY-SA. Autor, fuente y licencia de cada una en [la lista de imágenes](data/event-images.json) y junto a la imagen en el sitio.
- **Freesound:** efectos de sonido con licencias CC0 y CC BY 4.0, con grabaciones de juskiddink, craigsmith, duckduckpony y otros. Autor, fuente y licencia de cada archivo en [los créditos de sonido](public/audio/CREDITS.md).

## Licencia

El código de la aplicación no tiene una licencia publicada. Los datos de terceros conservan la suya, como se indica arriba.
