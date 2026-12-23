<template>
  <p v-if="filming.animated && !filming.places.length" class="animated">
    <Icon name="film" />{{ t("filming.animated") }}
  </p>
  <div v-else class="filming" :class="{ 'filming--list': !frame }">
    <figure v-if="frame" class="chart">
      <div class="chart__box">
        <svg
          class="chart__map"
          :viewBox="frame.viewBox"
          aria-hidden="true"
          focusable="false"
        >
          <g :transform="`scale(${frame.squeeze} 1)`">
            <image
              v-for="shift in [-360, 0, 360]"
              :key="shift"
              href="/img/globe/coast-1938-20261223.svg"
              :x="shift - 180"
              y="-90"
              width="360"
              height="180"
            />
          </g>
        </svg>
        <span
          v-for="(ring, index) in frame.story"
          :key="`story-${index}`"
          class="chart__ring"
          :style="ring"
          aria-hidden="true"
        />
        <span
          v-for="badge in frame.badges"
          :key="badge.label"
          class="chart__badge"
          :style="badge.style"
          aria-hidden="true"
          ><Icon name="camera" />{{ badge.label }}</span
        >
      </div>
      <figcaption class="chart__legend">
        <span
          ><i class="chart__key"><Icon name="camera" /></i
          >{{ t("filming.here") }}</span
        >
        <span
          ><i class="chart__key chart__key--ring" />{{
            t("filming.story")
          }}</span
        >
      </figcaption>
    </figure>

    <ol class="spots">
      <li v-for="spot in spots" :key="spot.name" class="spot">
        <span class="spot__num"
          ><Icon name="camera" /><template v-if="spot.number">{{
            spot.number
          }}</template></span
        >
        <div class="spot__copy">
          <h3 class="spot__name">{{ spot.name }}</h3>
          <p v-if="!spot.name.includes(spot.land)" class="spot__land">
            {{ spot.land }}
          </p>
          <p v-if="spot.scene" class="spot__scene">{{ spot.scene }}</p>
          <p v-if="spot.atStory" class="spot__near">
            <Icon name="crosshair" />{{ t("filming.near") }}
          </p>
          <p class="spot__source">
            <span>{{ t(spot.exact ? "filming.exact" : "filming.one") }}</span>
            <a :href="spot.sources[0]" target="_blank" rel="noopener">{{
              t("filming.source", { name: sourceName(spot.sources[0]!) })
            }}</a>
            <a
              v-if="spot.number"
              :href="mapLink(spot.coordinates)"
              target="_blank"
              rel="noopener"
              >{{ t("filming.map") }}</a
            >
          </p>
        </div>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import type { LonLat } from "~~/types/data";
import type { StopDetail, TitleFilming } from "~~/types/view";

const RATIO = 16 / 10;
const MIN_WIDTH = 15;
const MARGIN = 1.3;
const HEADROOM = 1.75;
const MERGE_X = 9;
const MERGE_Y = 10;

const props = defineProps<{ filming: TitleFilming; journey: StopDetail[] }>();

const { t, locale } = useI18n();

const spots = computed(() => {
  let number = 0;
  return props.filming.places.map((place) => ({
    ...place,
    number: place.wide ? undefined : ++number,
    land: landName(place.country),
  }));
});

function landName(code: string): string {
  try {
    return (
      new Intl.DisplayNames([locale.value], { type: "region" }).of(code) ?? code
    );
  } catch {
    return code;
  }
}

function sourceName(href: string): string {
  const host = new URL(href).hostname.replace(/^www\./, "");
  if (host.endsWith("wikipedia.org")) return "Wikipedia";
  if (host.endsWith("wikidata.org")) return "Wikidata";
  return host;
}

function mapLink([lon, lat]: LonLat): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=11/${lat}/${lon}`;
}

function westEdge(longitudes: number[]): number {
  const sorted = [...longitudes].sort((a, b) => a - b);
  let edge = sorted[0]!;
  let widest = edge + 360 - sorted.at(-1)!;
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i]! - sorted[i - 1]!;
    if (gap > widest) {
      widest = gap;
      edge = sorted[i]!;
    }
  }
  return edge;
}

const frame = computed(() => {
  const shot = spots.value.filter((spot) => spot.number);
  if (!shot.length) return undefined;
  const story = props.journey.map((stop) => stop.coordinates);
  const all = [...shot.map((spot) => spot.coordinates), ...story];
  const west = westEdge(all.map(([lon]) => lon));
  const latitudes = all.map(([, lat]) => lat);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);
  const squeeze = Math.max(
    0.4,
    Math.cos((((south + north) / 2) * Math.PI) / 180)
  );
  const project = ([lon, lat]: LonLat): LonLat => [
    (lon < west ? lon + 360 : lon) * squeeze,
    -lat,
  ];
  const xs = all.map((point) => project(point)[0]);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const width = Math.max(
    MIN_WIDTH,
    spanX * MARGIN,
    (north - south) * RATIO * HEADROOM
  );
  const height = width / RATIO;
  const left = (Math.max(...xs) + Math.min(...xs) - width) / 2;
  const top = -(north + south) / 2 - height / 2;
  const place = (point: LonLat) => {
    const [x, y] = project(point);
    return {
      x: ((x - left) / width) * 100,
      y: ((y - top) / height) * 100,
    };
  };
  const style = ({ x, y }: { x: number; y: number }) => ({
    left: `${x.toFixed(2)}%`,
    top: `${y.toFixed(2)}%`,
  });

  const groups: { x: number; y: number; numbers: number[] }[] = [];
  for (const spot of shot) {
    const at = place(spot.coordinates);
    const near = groups.find(
      (group) =>
        Math.abs(group.x - at.x) < MERGE_X && Math.abs(group.y - at.y) < MERGE_Y
    );
    if (near) near.numbers.push(spot.number!);
    else groups.push({ ...at, numbers: [spot.number!] });
  }
  const rings = new Map(
    story.map((point) => [point.join(), style(place(point))])
  );
  return {
    squeeze: squeeze.toFixed(4),
    viewBox: [left, top, width, height].map((n) => n.toFixed(3)).join(" "),
    story: [...rings.values()],
    badges: groups.map((group) => ({
      label: group.numbers.join(", "),
      style: style(group),
    })),
  };
});
</script>

<style lang="scss" scoped>
.animated {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 1.05rem;
  color: var(--paper);

  svg {
    flex: none;
    width: 22px;
    height: 22px;
    color: var(--gold);
  }
}

.filming {
  display: grid;
  gap: 24px;

  @include up($bp-md) {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: clamp(28px, 4vw, 56px);
    align-items: start;
  }
}

.filming--list {
  grid-template-columns: minmax(0, 1fr);
}

.chart {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: #121812;

  @include up($bp-md) {
    position: sticky;
    top: calc(var(--header-h) + 24px);
  }
}

.chart__box {
  position: relative;
  overflow: hidden;
}

.chart__map {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
}

.chart__ring {
  position: absolute;
  translate: -50% -50%;
  width: 20px;
  height: 20px;
  border: 2.5px solid var(--gold);
  border-radius: 50%;
  box-shadow: 0 0 0 1px rgb(11 12 9 / 0.7);
}

.chart__badge {
  position: absolute;
  translate: -50% calc(-100% - 9px);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px 0 7px;
  border-radius: 8px;
  background: var(--paper);
  box-shadow: 0 4px 14px rgb(0 0 0 / 0.6);
  font-size: 0.84rem;
  font-weight: 700;
  white-space: nowrap;
  color: #12130d;

  &::after {
    content: "";
    position: absolute;
    top: calc(100% - 1px);
    left: 50%;
    width: 12px;
    height: 7px;
    background: inherit;
    clip-path: polygon(0 0, 100% 0, 50% 100%);
    translate: -50% 0;
  }

  svg {
    display: none;
    width: 15px;
    height: 15px;

    @include up($bp-sm) {
      display: block;
    }
  }
}

.chart__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  padding: 11px 14px;
  border-top: 1px solid var(--line);
  background: var(--surface);
  font-size: 0.86rem;
  color: var(--muted);

  span {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
}

.chart__key {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--paper);
  color: #12130d;

  svg {
    width: 13px;
    height: 13px;
  }
}

.chart__key--ring {
  width: 16px;
  height: 16px;
  border: 2.5px solid var(--gold);
  border-radius: 50%;
  background: none;
}

.spots {
  display: grid;
  gap: 24px;
  list-style: none;

  .filming--list & {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  }
}

.spot {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 14px;
}

.spot__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: 46px;
  height: 30px;
  padding: 0 8px;
  border-radius: 8px;
  background: var(--paper);
  font-size: 0.86rem;
  font-weight: 700;
  color: #12130d;

  svg {
    width: 16px;
    height: 16px;
  }
}

.spot__copy {
  display: grid;
  gap: 5px;
}

.spot__name {
  font-family: var(--font-display);
  font-size: 1.36rem;
  font-weight: 700;
  line-height: 1.12;
  color: var(--paper);
}

.spot__land {
  font-size: 0.9rem;
  color: var(--muted);
}

.spot__scene {
  color: var(--text);
}

.spot__near {
  display: flex;
  align-items: baseline;
  gap: 7px;
  font-size: 0.92rem;
  color: var(--gold-2);

  svg {
    flex: none;
    width: 15px;
    height: 15px;
  }
}

.spot__source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 16px;
  font-size: 0.84rem;
  color: var(--faint);

  a {
    display: inline-flex;
    align-items: center;
    @include tap;
    color: var(--muted);
    text-decoration: underline;
    text-decoration-color: var(--line-strong);
    text-underline-offset: 4px;
    transition: color 0.2s $ease-out;

    &:hover {
      color: var(--gold-2);
    }
  }
}
</style>
