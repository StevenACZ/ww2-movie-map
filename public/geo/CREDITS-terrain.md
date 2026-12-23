# Terrain credits

The 3D events use elevation from [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), cropped, resampled, smoothed, and stored as images in `app/globe/setpieces/cine/dem/`. The sources of each area are the ones its tiles declare.

| File | Area | Elevation sources |
| --- | --- | --- |
| `hiroshima.webp` | Hiroshima, Japan | SRTM, GMTED2010 |
| `iwo-jima.webp` | Iwo Jima, Japan | SRTM, GMTED2010 |
| `nagasaki.webp` | Nagasaki, Japan | SRTM, GMTED2010 |
| `oahu.webp` | Oahu, Hawaii | 3DEP (NED), SRTM, ETOPO1 |
| `pearl.webp` | Pearl Harbor, Hawaii (water mask) | 3DEP (NED), SRTM, ETOPO1 |
| `omaha.webp` | Omaha Beach, Normandy | EU-DEM, GMTED2010 |
| `remagen.webp` | Remagen and Erpel, Germany | EU-DEM |
| `trinity.webp` | Trinity Site, New Mexico | 3DEP (NED) |

The river, woods, and towns in `remagen.webp` come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

## Attribution

As asked by the [attribution page of Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md):

- United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers.
- Global ETOPO1 terrain data U.S. National Oceanic and Atmospheric Administration.
