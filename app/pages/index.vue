<template>
  <div class="home">
    <div
      ref="mapRoot"
      class="map"
      data-lenis-prevent
      :class="{
        'has-panel': !!selectedCard,
        'sheet-open': snap > 0,
        'is-cinematic': cinematic,
        'is-touring': touring,
        'side-closed': !sideOpen,
        'has-intro': introOn,
      }"
    >
      <MapGlobe
        ref="globe"
        class="map__globe"
        :titles="cinematic || touring ? [] : visibleTitles"
        :events="events"
        :t="time"
        :mode="cinematic ? 'terrain' : mode"
        :layers="
          cinematic || touring
            ? {
                ...layers,
                units: false,
                fronts: false,
                events: false,
                labels: touring,
              }
            : layers
        "
        :selected="selectedId"
        :journey="journey"
        :active-stop="activeStop"
        :initial="initialView"
        :hold="waiting"
        :tags="tags"
        setpieces
        poster
        @status="onGlobeStatus"
        @select="(id: string) => select(id)"
        @setpiece="play"
        @cluster="onCluster"
        @hover="onHover"
        @ready="onReady"
        @pointerdown="interacted = true"
        @wheel.capture.passive="interacted = true"
      />

      <header class="map__intro" :class="{ 'is-hidden': !introOn }">
        <h1 class="map__h1 stencil">{{ t("home.h1") }}</h1>
        <p class="map__lead">
          {{ t("home.lead", { n: titleTotal }) }} {{ t("home.leadScenes") }}
        </p>
      </header>

      <button
        type="button"
        class="map__side-toggle"
        :aria-expanded="sideOpen"
        :aria-label="sideOpen ? t('map.hideList') : t('map.showList')"
        :title="sideOpen ? t('map.hideList') : t('map.showList')"
        @click="sideOpen = !sideOpen"
      >
        <Icon :name="sideOpen ? 'chevron-left' : 'list'" />
        <span v-if="!sideOpen">{{ t("map.results", { n: titleTotal }) }}</span>
      </button>

      <MapTitlePanel
        v-if="selectedCard"
        :key="selectedCard.id"
        class="map__panel"
        :card="selectedCard"
        :detail="detail"
        :active-stop="activeStop"
        :touring="touring"
        @close="closePanel"
        @stop="goToStop"
        @tour="startTour"
        @watch="play"
      />

      <Transition name="tour">
        <MapJourneyCard
          v-if="touring && selectedCard && activeStop !== null"
          class="map__tour"
          :card="selectedCard"
          :stops="tourStops"
          :index="activeStop"
          :paused="tourPaused"
          :ended="tourEnded"
          :duration="tourDuration"
          @go="showTourStop"
          @toggle="toggleTourPause"
          @exit="exitTour"
        />
      </Transition>

      <div class="map__zoom" role="group" :aria-label="t('map.resetView')">
        <button
          type="button"
          class="btn btn--icon"
          :aria-label="t('map.zoomIn')"
          @click="globe?.zoomBy(0.72)"
        >
          <Icon name="plus" />
        </button>
        <button
          type="button"
          class="btn btn--icon"
          :aria-label="t('map.zoomOut')"
          @click="globe?.zoomBy(1.38)"
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          class="btn btn--icon"
          :aria-label="t('map.resetView')"
          @click="globe?.resetView()"
        >
          <Icon name="compass" />
        </button>
      </div>

      <Transition name="dispatch">
        <aside
          v-if="sitrep"
          class="map__dispatch"
          :class="{
            'is-bare': !dispatch && !activeOps.length,
            'is-open': opsOpen && (playing || activeOps.length),
          }"
        >
          <p class="map__sitrep-month">{{ formatMonth(time, locale) }}</p>
          <div class="map__sitrep-now" aria-live="polite">
            <Transition name="dispatch" mode="out-in">
              <p v-if="dispatch" :key="dispatch.id" class="map__sitrep-event">
                <span class="map__dispatch-icon"
                  ><Icon :name="CATEGORY_ICONS[dispatch.category] ?? 'flag'"
                /></span>
                <span>
                  <span class="map__dispatch-date mono">{{
                    formatDate(dispatch.date, locale)
                  }}</span>
                  <strong>{{ dispatch.title }}</strong>
                </span>
              </p>
            </Transition>
          </div>
          <Transition name="dispatch">
            <p
              v-if="!dispatch && activeOps.length"
              class="map__sitrep-hint"
              aria-hidden="true"
            >
              <span class="map__dispatch-icon"><Icon name="globe" /></span>
              <span>{{ activeOps.map((op) => op.label).join(", ") }}</span>
            </p>
          </Transition>
          <button
            type="button"
            class="map__sitrep-toggle"
            aria-controls="sitrep-ops"
            :aria-expanded="opsOpen"
            :aria-label="`${t('map.inProgress')}: ${activeOps.length}`"
            :disabled="!activeOps.length"
            @click="opsOpen = !opsOpen"
          >
            <span class="map__dispatch-date mono">{{
              t("map.inProgress")
            }}</span>
            <span class="map__sitrep-count"
              >{{ activeOps.length }}<Icon name="chevron-down"
            /></span>
          </button>
          <div v-if="activeOps.length" id="sitrep-ops" class="map__sitrep-ops">
            <span class="map__dispatch-date mono">{{
              t("map.inProgress")
            }}</span>
            <ul>
              <li v-for="op in activeOps" :key="op.id">
                <button
                  type="button"
                  :title="op.name"
                  :style="{ '--c': op.color }"
                  @click="globe?.flyTo(op.lonLat, 1.8)"
                >
                  {{ op.label }}
                </button>
              </li>
            </ul>
          </div>
        </aside>
      </Transition>

      <div
        ref="sheet"
        class="map__sheet"
        :class="[`pane-${pane}`, { 'is-dragging': dragging }]"
      >
        <div ref="peek" class="map__peek">
          <button
            type="button"
            class="map__grip"
            :aria-expanded="snap > 0"
            :aria-label="t('sheet.handle')"
            v-on="handle"
            @click.capture="onClickCapture"
            @click="to(snap === 0 ? 1 : 0)"
          />
          <MapTimeline
            class="map__timeline"
            :model-value="time"
            :playing="playing"
            :speed="SPEEDS[speedIndex]!"
            :era="era"
            :date-filter="dateFilter"
            :events="events"
            :titles="titles"
            @scrub="onScrub"
            @jump="onJump"
            @toggle-play="togglePlay"
            @speed="speedIndex = (speedIndex + 1) % SPEEDS.length"
            @era="setEra"
            @clear-date="dateFilter = false"
            :scenes="playable"
            @watch="play"
          />
          <div
            class="map__tabs"
            role="group"
            :aria-label="t('map.list')"
            v-on="handle"
            @click.capture="onClickCapture"
          >
            <button
              v-for="key in PANES"
              :key="key"
              type="button"
              class="map__tab"
              :aria-pressed="pane === key"
              @click="openPane(key)"
            >
              {{ t(`sheet.${key}`) }}
              <span v-if="key !== 'legend'" class="mono">{{
                key === "scenes" ? playable.length : titleTotal
              }}</span>
            </button>
            <a href="#more" class="map__tab map__tab--more" @click="to(0)">
              {{ t("sheet.more") }}<Icon name="arrow-down" />
            </a>
          </div>
        </div>

        <MapScenes class="map__scenes" :time="time" @watch="play" />
        <MapSidebar
          class="map__side"
          :titles="visibleTitles"
          :loading="!index && !settled"
          :selected="selectedId"
          :filtered="filtered"
          :place-label="placeLabel"
          v-model:query="query"
          v-model:kind="kind"
          v-model:gold-only="goldOnly"
          @select="(id: string) => select(id)"
          @reset="resetFilters"
          @clear-place="placeFilter = null"
        />
        <div class="map__corner">
          <MapLegend
            v-model:mode="mode"
            v-model:layers="layers"
            :open="corner === 'legend'"
            @update:open="
              (value: boolean) => (corner = value ? 'legend' : null)
            "
          />
          <MapNations
            :world="world"
            :time="time"
            :open="corner === 'nations'"
            @update:open="
              (value: boolean) => (corner = value ? 'nations' : null)
            "
            @focus="focusCountry"
          />
        </div>
      </div>

      <div
        v-if="hover"
        class="map__tooltip"
        :style="{
          transform: `translate3d(${hover.x + 14}px, ${hover.y + 14}px, 0)`,
        }"
        aria-hidden="true"
      >
        <strong
          ><img
            v-if="hover.flag"
            :src="hover.flag.file"
            alt=""
            :width="Math.round(hover.flag.ratio * 14)"
            height="14"
          />{{ hover.name }}</strong
        >
        <span :class="`status status--${hover.status}`">{{
          t(`status.${hover.status}`)
        }}</span>
      </div>

      <div
        v-if="cluster"
        class="map__cluster"
        :style="{ left: `${cluster.x}px`, top: `${cluster.y}px` }"
        role="dialog"
        :aria-label="t('map.clusterTitle', { n: cluster.ids.length })"
      >
        <p class="eyebrow">
          {{ t("map.clusterTitle", { n: cluster.ids.length }) }}
        </p>
        <ul data-lenis-prevent>
          <li v-for="id in cluster.ids" :key="id">
            <button type="button" @click="select(id)">
              <span>{{ titleById.get(id)?.title }}</span>
              <small class="mono">{{ titleById.get(id)?.year }}</small>
              <Icon v-if="titleById.get(id)?.gold" name="medal" />
            </button>
          </li>
        </ul>
      </div>

      <a href="#more" class="map__more" :aria-label="t('home.moreLabel')"
        ><Icon name="arrow-down" />{{ t("home.more") }}</a
      >

      <MapSetPieces
        ref="setPieces"
        :context="() => globe?.context() ?? null"
        @time="onSetPieceTime"
        @start="onSetPieceStart"
        @closing="leaveEvent"
        @end="onSetPieceEnd"
      />
    </div>
    <HomeMore v-if="home" id="more" :home="home" />
  </div>
</template>

<script setup lang="ts">
import type { Era } from "~~/types/data";
import type {
  EventCard,
  TitleCard,
  TitleDetail,
  WorldData,
} from "~~/types/view";
import type { HomePayload } from "~~/types/scenes";
import type { GlobeStatus } from "~/globe/boot";
import type { GlobeContext, GlobeHover, GlobeLayers } from "~/globe/engine";
import type { LonLat } from "~/globe/geo";
import type { SetPieceId } from "~/globe/setpieces/catalog";
import { parseTime } from "~/globe/setpieces/director/link";
import type { StartOptions } from "~/globe/setpieces/player";
import { FACTION_COLORS, type ColorMode } from "~/globe/palette";
import type { IconName } from "~/utils/icons";
import { flagAt, type Flag } from "~/utils/nations";
import {
  ERA_RANGES,
  TIME_MAX,
  formatDate,
  formatMonth,
  toMonths,
} from "~~/shared/utils/time";

definePageMeta({ layout: "map" });

const SPEEDS = [1, 3, 8];
const ERA_FOCUS: Record<Era, string> = {
  ww1: "1916-07-01",
  interwar: "1936-07-18",
  ww2: "1942-11-19",
};
const DEFAULT_DATE = "1942-11-19";
const TOUR_DISTANCE = 1.22;
const INTRO_MS = 6000;
const SIDE_KEY = "ww2:side";
const CATEGORY_ICONS: Record<string, IconName> = {
  war: "swords",
  battle: "crosshair",
  politics: "landmark",
  diplomacy: "handshake",
  holocaust: "flame",
  "home-front": "home",
  technology: "radio",
  naval: "ship",
  air: "plane",
};

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const config = useRuntimeConfig();
const sound = useSound();
const { index, settled } = useMapIndex();
const { data: home } = await useFetch<HomePayload>(
  () => `/api/home/${locale.value}`,
  { key: `home-${locale.value}` }
);

useHead({
  link: [
    ["390", "(max-width: 899px)"],
    ["1440", "(min-width: 900px)"],
  ].map(([size, media]) => ({
    rel: "preload",
    as: "image",
    href: `/img/globe/boot-${size}.webp`,
    media,
    fetchpriority: "high" as const,
    tagPriority: "high" as const,
  })),
});

usePageSeo(() => ({
  path: "/",
  title: t("map.title"),
  description: t("site.description", { count: config.public.titleCount }),
}));

const titles = computed<TitleCard[]>(() => index.value?.titles ?? []);
const events = computed<EventCard[]>(() => index.value?.events ?? []);
const titleById = computed(
  () => new Map(titles.value.map((title) => [title.id, title]))
);

function normalize(value: string) {
  return value.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

const haystacks = computed(
  () =>
    new Map(
      titles.value.map((title) => [
        title.id,
        normalize(
          [
            title.title,
            title.altTitle ?? "",
            ...title.stops.map((s) => s.name),
          ].join(" ")
        ),
      ])
    )
);

function readEntry(from: Record<string, unknown>) {
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  return {
    title: text(from.title),
    event: text(from.event),
    era: ["ww1", "interwar", "ww2"].includes(String(from.era))
      ? (from.era as Era)
      : null,
    place: text(from.place),
    at: parseTime(from.t),
  };
}

const entry = ref(readEntry(route.query));

const query = ref("");
const kind = ref<"all" | "film" | "series">("all");
const goldOnly = ref(false);
const era = ref<"all" | Era>(entry.value.era ?? "all");
const placeFilter = ref<string | null>(entry.value.place);
const dateFilter = ref(false);
const mode = ref<ColorMode>("side");
const layers = ref<GlobeLayers>({
  units: true,
  fronts: true,
  events: true,
  labels: true,
});
const selectedId = ref<string | null>(null);
const detail = ref<TitleDetail | null>(null);
const activeStop = ref<number | null>(null);
const touring = ref(false);
const tourPaused = ref(false);
const tourEnded = ref(false);
const tourDuration = ref(9000);
const sideOpen = ref(false);
const playing = ref(false);
const speedIndex = ref(0);
const { playable } = useScenes();
const mapRoot = ref<HTMLElement>();
const PANES = ["scenes", "titles", "legend"] as const;
const pane = ref<(typeof PANES)[number]>("scenes");
const sheet = ref<HTMLElement>();
const peek = ref<HTMLElement>();
const { snap, dragging, to, handle, onClickCapture } = useSheet({
  sheet,
  peek,
});

function openPane(key: (typeof PANES)[number]) {
  if (snap.value > 0 && pane.value === key) return to(0);
  pane.value = key;
  if (key === "legend") corner.value ??= "legend";
  if (snap.value === 0) to(1);
}

const failed = ref(false);

function onGlobeStatus(status: GlobeStatus) {
  failed.value = status === "error" || status === "no-webgl";
  if (status !== "no-webgl") return;
  sideOpen.value = true;
  openPane("titles");
}
const interacted = ref(false);
const settledIn = ref(false);
const introOn = computed(
  () =>
    !interacted.value &&
    !settledIn.value &&
    !failed.value &&
    !sideOpen.value &&
    !selectedId.value &&
    !cinematic.value &&
    !touring.value
);
let introTimer: ReturnType<typeof setTimeout> | undefined;
const hover = ref<{
  name: string;
  flag: Flag | null;
  status: string;
  x: number;
  y: number;
} | null>(null);
const cluster = ref<{ ids: string[]; x: number; y: number } | null>(null);
const corner = ref<"legend" | "nations" | null>(null);
const globe = ref<{
  flyTo: (lonLat: LonLat, distance?: number) => void;
  fitStops: (stops: LonLat[]) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
  distance: () => number;
  countryName: (id: string) => string;
  context: () => GlobeContext | null;
}>();
const cinematic = ref(false);
const setPieces = ref<{
  watch: (id: SetPieceId, options?: StartOptions) => void;
  close: () => void;
}>();
let leaving = false;

// Before the globe is ready the scene waits in the entry, and onReady opens it.
function play(id: string, at?: number) {
  entry.value = { ...entry.value, event: id, at };
  if (world.value) openEntry();
}

function onSetPieceStart() {
  cinematic.value = true;
  interacted.value = true;
  cluster.value = null;
  to(0);
  stopTour();
  stopPlaying();
  if (window.scrollY > 0) mapRoot.value?.scrollIntoView();
}

function onSetPieceEnd() {
  cinematic.value = false;
  entry.value = { ...entry.value, event: null };
  leaveEvent();
}

// Clears ?event= as soon as a scene closes, so the same link opens it again.
function leaveEvent() {
  if (!route.query.event || leaving) return;
  leaving = true;
  if (window.history.state?.back === route.path) router.back();
  else setQuery({});
}

function setQuery(query: Record<string, string>) {
  void router.replace({ path: route.path, query });
}

function onSetPieceTime(value: number) {
  stopPlaying();
  cancelAnimationFrame(travelFrame);
  time.value = value;
}

function primaryStop(title: TitleCard) {
  return title.stops.find((stop) => stop.primary) ?? title.stops[0];
}

function placeStops(id: string) {
  return titles.value.flatMap((title) =>
    title.stops.filter((stop) => atPlace(stop, id))
  );
}

const initialScene = computed(() =>
  playable.value.find((scene) => scene.id === entry.value.event)
);
const waiting = computed(
  () =>
    !settled.value &&
    !initialScene.value &&
    !!(entry.value.title || entry.value.place)
);

function dateOfTitle(id: string | null) {
  const title = id ? titleById.value.get(id) : undefined;
  return title && (primaryStop(title)?.date ?? title.period.start);
}

function entryTime() {
  const { title, era } = entry.value;
  return toMonths(
    initialScene.value?.date ??
      dateOfTitle(title) ??
      (era ? ERA_FOCUS[era] : DEFAULT_DATE)
  );
}

const time = ref(entryTime());
watch(index, () => {
  const date = initialScene.value ? undefined : dateOfTitle(entry.value.title);
  if (date && !interacted.value) time.value = toMonths(date);
});
const filterMonth = ref(Math.floor(time.value));
const opClock = ref(Math.floor(time.value * 4) / 4);
const world = shallowRef<WorldData | null>(null);

const initialView = computed(() => {
  if (initialScene.value)
    return { lonLat: initialScene.value.at, distance: 2.2 };
  const title = entry.value.title
    ? titleById.value.get(entry.value.title)
    : undefined;
  const stop = title && primaryStop(title);
  if (stop) return { lonLat: stop.coordinates, distance: 2.1 };
  if (entry.value.place) {
    const stop = placeStops(entry.value.place)[0];
    if (stop) return { lonLat: stop.coordinates, distance: 1.7 };
  }
  return undefined;
});

const placeLabel = computed(() => {
  if (!placeFilter.value) return undefined;
  const names = placeStops(placeFilter.value).map((stop) =>
    stop.region?.id === placeFilter.value ? stop.region.name : stop.name
  );
  return names.sort((a, b) => a.length - b.length)[0];
});

watch(time, (value) => {
  const month = Math.floor(value);
  if (month !== filterMonth.value) filterMonth.value = month;
  const quarter = Math.floor(value * 4) / 4;
  if (quarter !== opClock.value) opClock.value = quarter;
});

function pathAt(path: LonLat[], fraction: number): LonLat {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const [lon0, lat0] = path[i - 1]!;
    const [lon1, lat1] = path[i]!;
    const length = Math.hypot(
      (lon1 - lon0) * Math.cos((((lat0 + lat1) / 2) * Math.PI) / 180),
      lat1 - lat0
    );
    lengths.push(length);
    total += length;
  }
  let remaining = fraction * total;
  for (let i = 0; i < lengths.length; i++) {
    const length = lengths[i]!;
    if (remaining <= length) {
      const u = length ? remaining / length : 0;
      const [lon0, lat0] = path[i]!;
      const [lon1, lat1] = path[i + 1]!;
      return [lon0 + (lon1 - lon0) * u, lat0 + (lat1 - lat0) * u];
    }
    remaining -= length;
  }
  return path[path.length - 1]!;
}

const LABEL_BREAK = /:| and the | y la | y el /;

function shortLabel(name: string) {
  const head = name.split(LABEL_BREAK)[0]!.trim();
  return head.length <= 36
    ? head
    : `${head.slice(0, head.lastIndexOf(" ", 34))}…`;
}

const activeOps = computed(() => {
  const operations = world.value?.operations;
  if (!operations) return [];
  const now = opClock.value;
  const index = locale.value === "es" ? 1 : 0;
  const seen = new Set<string>();
  return operations
    .filter(
      (op) =>
        op.path.length &&
        now >= op.start &&
        now <= Math.max(op.end, op.start + 0.6)
    )
    .map((op) => ({
      op,
      weight: op.count * (1 + Math.min(op.end - op.start, 6) / 6),
    }))
    .sort((a, b) => b.weight - a.weight)
    .map(({ op }) => ({ op, label: shortLabel(op.name[index]) }))
    .filter(({ label }) => !seen.has(label) && !!seen.add(label))
    .slice(0, 3)
    .map(({ op, label }) => {
      const fraction = Math.max(
        0,
        Math.min(1, (now - op.start) / Math.max(op.end - op.start, 0.01))
      );
      return {
        id: op.id,
        lonLat: pathAt(op.path, fraction),
        label,
        name: op.name[index],
        color: FACTION_COLORS[op.faction] ?? FACTION_COLORS.neutral!,
      };
    });
});

const opsOpen = ref(false);
const sitrep = computed(() => dateFilter.value || playing.value);
const tags = computed(() => (sitrep.value ? activeOps.value : []));

const filtered = computed(
  () =>
    !!query.value ||
    kind.value !== "all" ||
    goldOnly.value ||
    era.value !== "all" ||
    dateFilter.value ||
    !!placeFilter.value
);

const visibleTitles = computed(() => {
  const q = normalize(query.value.trim());
  const month = dateFilter.value ? filterMonth.value : 0;
  return titles.value.filter((title) => {
    if (era.value !== "all" && title.era !== era.value) return false;
    if (kind.value !== "all" && title.kind !== kind.value) return false;
    if (goldOnly.value && !title.gold) return false;
    if (
      placeFilter.value &&
      !title.stops.some((stop) => atPlace(stop, placeFilter.value!))
    )
      return false;
    if (dateFilter.value) {
      const start = toMonths(title.period.start);
      const end = toMonths(title.period.end) + 1;
      if (start > month + 2 || end < month - 1) return false;
    }
    if (q && !haystacks.value.get(title.id)?.includes(q)) return false;
    return true;
  });
});

const titleTotal = computed(() =>
  index.value ? visibleTitles.value.length : config.public.titleCount
);

const selectedCard = computed(() =>
  selectedId.value ? titleById.value.get(selectedId.value) : undefined
);

const journey = computed(() => {
  const card = selectedCard.value;
  if (!card) return null;
  const stops = detail.value?.journey ?? card.stops;
  return stops.map((stop) => ({ lonLat: stop.coordinates, label: stop.name }));
});

const dispatch = computed(() => {
  if (!dateFilter.value && !playing.value) return null;
  const now = time.value;
  let best: EventCard | null = null;
  for (const event of events.value) {
    const at = toMonths(event.date);
    if (
      at <= now + 0.1 &&
      at >= now - 1.4 &&
      (!best || at > toMonths(best.date))
    )
      best = event;
  }
  return best;
});

let travelFrame = 0;
function travelTo(target: number, duration = 900) {
  cancelAnimationFrame(travelFrame);
  const from = time.value;
  const clamped = Math.max(0, Math.min(TIME_MAX - 0.01, target));
  if (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    Math.abs(clamped - from) < 0.05
  ) {
    time.value = clamped;
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const u = Math.min(1, (now - start) / duration);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    time.value = from + (clamped - from) * e;
    if (u < 1) travelFrame = requestAnimationFrame(step);
  };
  travelFrame = requestAnimationFrame(step);
}

let playFrame = 0;
let playLast = 0;
function playStep(now: number) {
  const dt = Math.min(0.1, (now - playLast) / 1000);
  playLast = now;
  const next = time.value + dt * 1.5 * SPEEDS[speedIndex.value]!;
  if (next >= TIME_MAX - 0.01) {
    time.value = TIME_MAX - 0.01;
    playing.value = false;
    return;
  }
  time.value = next;
  playFrame = requestAnimationFrame(playStep);
}

function togglePlay() {
  interacted.value = true;
  if (playing.value) {
    playing.value = false;
    cancelAnimationFrame(playFrame);
    return;
  }
  cancelAnimationFrame(travelFrame);
  if (time.value >= TIME_MAX - 0.5) time.value = 0;
  playing.value = true;
  dateFilter.value = true;
  sound.play("click");
  playLast = performance.now();
  playFrame = requestAnimationFrame(playStep);
}

function stopPlaying() {
  playing.value = false;
  cancelAnimationFrame(playFrame);
}

function onScrub(value: number) {
  interacted.value = true;
  stopPlaying();
  cancelAnimationFrame(travelFrame);
  time.value = value;
  dateFilter.value = true;
}

function onJump(value: number) {
  interacted.value = true;
  stopPlaying();
  dateFilter.value = true;
  travelTo(value);
}

function setEra(value: "all" | Era) {
  interacted.value = true;
  stopPlaying();
  era.value = value;
  dateFilter.value = false;
  if (value !== "all") {
    sound.play(value);
    const [from, to] = ERA_RANGES[value];
    if (time.value < from || time.value > to)
      travelTo(toMonths(ERA_FOCUS[value]), 1200);
  } else {
    sound.play("click");
  }
}

function resetFilters() {
  query.value = "";
  kind.value = "all";
  goldOnly.value = false;
  era.value = "all";
  dateFilter.value = false;
  placeFilter.value = null;
}

let tourTimer: ReturnType<typeof setTimeout> | undefined;
let tourDeadline = 0;
let tourRemaining = 0;

const tourStops = computed(
  () => detail.value?.journey ?? selectedCard.value?.stops ?? []
);

function stopTour() {
  touring.value = false;
  tourPaused.value = false;
  tourEnded.value = false;
  clearTimeout(tourTimer);
}

function readingTime(index: number) {
  const stop = detail.value?.journey[index];
  const chars = (stop?.story?.length ?? 0) + (stop?.history?.length ?? 0);
  return Math.round(Math.min(22000, Math.max(8000, 3500 + chars * 40)));
}

function armTour() {
  clearTimeout(tourTimer);
  tourDeadline = performance.now() + tourRemaining;
  tourTimer = setTimeout(advanceTour, tourRemaining);
}

function showTourStop(index: number) {
  const stop = tourStops.value[index];
  if (!stop) return;
  clearTimeout(tourTimer);
  activeStop.value = index;
  tourEnded.value = false;
  tourDuration.value = readingTime(index);
  tourRemaining = tourDuration.value;
  globe.value?.flyTo(stop.coordinates, TOUR_DISTANCE);
  travelTo(toMonths(stop.date), 800);
  if (!tourPaused.value) armTour();
}

function advanceTour() {
  const index = activeStop.value ?? 0;
  if (index < tourStops.value.length - 1) showTourStop(index + 1);
  else tourEnded.value = true;
}

function startTour() {
  if (!tourStops.value.length) return;
  interacted.value = true;
  cluster.value = null;
  to(0);
  stopPlaying();
  touring.value = true;
  tourPaused.value = false;
  sound.play("whoosh");
  showTourStop(0);
}

function toggleTourPause() {
  if (tourEnded.value) {
    tourPaused.value = false;
    showTourStop(0);
  } else if (tourPaused.value) {
    tourPaused.value = false;
    armTour();
  } else {
    tourPaused.value = true;
    clearTimeout(tourTimer);
    tourRemaining = Math.max(0, tourDeadline - performance.now());
  }
}

function exitTour() {
  const stops = tourStops.value;
  stopTour();
  activeStop.value = null;
  if (stops.length) globe.value?.fitStops(stops.map((s) => s.coordinates));
}

async function select(
  id: string,
  options: { fly?: boolean; travel?: boolean; silent?: boolean } = {}
) {
  const card = titleById.value.get(id);
  if (!card) return;
  interacted.value = true;
  cluster.value = null;
  to(0);
  stopTour();
  stopPlaying();
  selectedId.value = id;
  activeStop.value = null;
  detail.value = null;
  if (!options.silent) sound.play(card.era);
  if (route.query.title !== id) setQuery({ title: id });
  const stop = primaryStop(card);
  if (options.travel !== false && stop) travelTo(toMonths(stop.date), 1100);
  if (options.fly !== false)
    globe.value?.fitStops(card.stops.map((s) => s.coordinates));
  try {
    const loaded = await $fetch<TitleDetail>(
      `/data/titles/${locale.value}/${id}.json`
    );
    if (selectedId.value === id) detail.value = loaded;
  } catch {
    if (selectedId.value === id) detail.value = null;
  }
}

function closePanel() {
  stopTour();
  selectedId.value = null;
  detail.value = null;
  activeStop.value = null;
  if (route.query.title) setQuery({});
}

function goToStop(index: number) {
  const card = selectedCard.value;
  const stops = detail.value?.journey ?? card?.stops;
  const stop = stops?.[index];
  if (!stop) return;
  if (activeStop.value === index && !touring.value) {
    activeStop.value = null;
    return;
  }
  activeStop.value = index;
  globe.value?.flyTo(stop.coordinates, 1.75);
  travelTo(toMonths(stop.date), 800);
}

function onCluster(ids: string[], x: number, y: number) {
  interacted.value = true;
  const first = titleById.value.get(ids[0]!);
  const stop = first ? primaryStop(first) : undefined;
  const distance = globe.value?.distance() ?? 3;
  if (stop && distance > 1.5) {
    cluster.value = null;
    globe.value?.flyTo(stop.coordinates, Math.max(1.3, distance * 0.55));
    return;
  }
  cluster.value = {
    ids,
    x: Math.min(x, window.innerWidth - 280),
    y: Math.min(y, window.innerHeight - 260),
  };
}

function onHover(value: GlobeHover | null) {
  hover.value = value
    ? {
        name: globe.value?.countryName(value.id) ?? value.id,
        flag: world.value ? flagAt(world.value, value.id, time.value) : null,
        status: value.status,
        x: value.x,
        y: value.y,
      }
    : null;
}

function focusCountry(id: string) {
  const label = world.value?.countries[id]?.label;
  if (label) globe.value?.flyTo(label, 2.2);
}

function onReady(data: WorldData) {
  world.value = data;
  introTimer = setTimeout(() => {
    settledIn.value = true;
  }, INTRO_MS);
  openEntry();
}

function openEntry() {
  const { title, event, at } = entry.value;
  if (initialScene.value)
    setPieces.value?.watch(
      initialScene.value.id,
      at === undefined ? {} : { at, paused: true }
    );
  else if (!event && title && titleById.value.has(title)) {
    void select(title, { fly: true, travel: false, silent: true });
  }
}

function onKey(event: KeyboardEvent) {
  if (touring.value && activeStop.value !== null) {
    if ((event.target as HTMLElement | null)?.closest("input, textarea"))
      return;
    if (event.key === "ArrowRight") showTourStop(activeStop.value + 1);
    else if (event.key === "ArrowLeft") showTourStop(activeStop.value - 1);
    else if (event.key === "Escape") exitTour();
    return;
  }
  if (event.key !== "Escape") return;
  if (cluster.value) cluster.value = null;
  else if (selectedId.value) closePanel();
}

function onDocumentClick(event: MouseEvent) {
  if (
    cluster.value &&
    !(event.target as HTMLElement).closest(".map__cluster, .gc")
  )
    cluster.value = null;
}

// Nuxt hydrates a prerendered page with an empty query and restores it afterwards.
watch(
  () => route.query,
  (value) => {
    if (interacted.value || !Object.keys(value).length) return;
    entry.value = readEntry(value);
    era.value = entry.value.era ?? "all";
    placeFilter.value = entry.value.place;
    time.value = entryTime();
    if (world.value && !entry.value.event) openEntry();
  }
);

watch(
  () => readEntry(route.query).event,
  (event) => {
    leaving = false;
    if (event) return play(event, readEntry(route.query).at);
    entry.value = { ...entry.value, event };
    setPieces.value?.close();
  }
);

watch(
  () => route.query.title,
  (value) => {
    if (!value && selectedId.value) closePanel();
    else if (typeof value === "string" && value !== selectedId.value)
      void select(value, { silent: true });
  }
);

watch(sideOpen, (value) => {
  try {
    localStorage.setItem(SIDE_KEY, value ? "1" : "0");
  } catch {}
});

onMounted(() => {
  try {
    if (localStorage.getItem(SIDE_KEY) === "0") sideOpen.value = false;
  } catch {}
  window.addEventListener("keydown", onKey);
  document.addEventListener("click", onDocumentClick);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  document.removeEventListener("click", onDocumentClick);
  cancelAnimationFrame(playFrame);
  cancelAnimationFrame(travelFrame);
  clearTimeout(tourTimer);
  clearTimeout(introTimer);
});
</script>

<style lang="scss">
@property --veil {
  syntax: "<number>";
  inherits: false;
  initial-value: 0;
}

@property --strip-veil {
  syntax: "<number>";
  inherits: false;
  initial-value: 0;
}
</style>

<style lang="scss" scoped>
.home {
  position: relative;
}

.map {
  --side-w: 360px;
  --panel-w: 400px;
  --strip-w: clamp(168px, 16vw, 232px);
  --edge: 16px;
  --timeline-h: 136px;
  --side-room: calc(var(--side-w) + var(--edge) * 2);
  position: relative;
  height: 100dvh;
  overflow: hidden;
  overflow: clip;

  :deep(.globe-overlay) {
    --veil: 0;
    --intro-x: calc(var(--edge) + var(--strip-w) + 32px + 380px);
    --intro-y: calc(100% - var(--timeline-h) - var(--edge) - 300px);
    --strip-x: calc(var(--edge) + var(--strip-w) + 8px);
    mask-image:
      linear-gradient(
        to bottom,
        transparent calc(var(--header-h) - 6px),
        #000 calc(var(--header-h) + 18px)
      ),
      linear-gradient(
        to right,
        rgb(0 0 0 / calc(1 - var(--strip-veil))) var(--strip-x),
        #000 calc(var(--strip-x) + 22px)
      ),
      linear-gradient(
        to right,
        rgb(0 0 0 / calc(1 - var(--veil))) var(--intro-x),
        #000 calc(var(--intro-x) + 40px)
      ),
      linear-gradient(
        to bottom,
        #000 var(--intro-y),
        rgb(0 0 0 / calc(1 - var(--veil))) calc(var(--intro-y) + 40px)
      );
    mask-composite: intersect, intersect, add, add;
    transition:
      --veil 0.6s linear,
      --strip-veil 0.4s $ease-out;

    @include down($bp-md) {
      --intro-y: calc(var(--header-h) + 136px);
      mask-image:
        linear-gradient(
          to bottom,
          transparent calc(var(--header-h) - 6px),
          #000 calc(var(--header-h) + 18px)
        ),
        linear-gradient(
          to bottom,
          rgb(0 0 0 / calc(1 - var(--veil))) var(--intro-y),
          #000 calc(var(--intro-y) + 32px)
        );
      mask-composite: intersect;
    }
  }

  &.has-intro :deep(.globe-overlay) {
    --veil: 1;
  }

  &.side-closed:not(.is-cinematic, .is-touring) :deep(.globe-overlay) {
    --strip-veil: 1;
  }
}

.map__sheet,
.map__peek {
  display: contents;
}

.map__grip,
.map__tabs {
  display: none;
}

.map__side {
  position: absolute;
  z-index: 20;
  left: var(--edge);
  top: calc(var(--header-h) + 4px);
  bottom: var(--edge);
  width: var(--side-w);
}

.map__scenes {
  position: absolute;
  z-index: 18;
  left: var(--edge);
  top: calc(var(--header-h) + 56px);
  bottom: calc(var(--timeline-h) + var(--edge) + 14px);
  width: var(--strip-w);

  .map:not(.side-closed) & {
    opacity: 0;
    visibility: hidden;
  }

  // Posters fade out beside the list toggle too: keep them from taking clicks.
  @include up($bp-md) {
    &::before {
      content: "";
      position: absolute;
      inset: -56px 0 100%;
    }
  }
}

@include down($bp-md) {
  .map .map__globe {
    bottom: 176px;
  }

  .map.has-panel .map__globe {
    bottom: calc(min(72dvh, 640px) - var(--header-h) + 8px);
  }

  .map.is-cinematic .map__globe,
  .map.is-touring .map__globe {
    bottom: 0;
  }

  .map__sheet {
    position: absolute;
    z-index: 25;
    inset: auto 0 0;
    display: flex;
    flex-direction: column;
    height: calc(100% - var(--header-h) - 4px);
    border-radius: 20px 20px 0 0;
    @include panel(1);
    border-width: 1px 0 0;
    box-shadow: 0 -18px 50px -20px rgb(0 0 0 / 0.8);
    transform: translate3d(0, calc(100% - 178px), 0);
    transition: transform 0.5s $ease-out;
    will-change: transform;

    &.is-dragging {
      transition: none;
    }
  }

  .map__peek {
    display: block;
    flex: none;
    padding-bottom: env(safe-area-inset-bottom);
  }

  .map__grip {
    position: relative;
    display: block;
    width: 100%;
    height: 24px;
    touch-action: none;

    &::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 10px;
      width: 44px;
      height: 4px;
      translate: -50% 0;
      border-radius: 4px;
      background: var(--line-strong);
    }
  }

  .map__tabs {
    display: grid;
    grid-template-columns: repeat(4, auto);
    gap: 2px;
    padding: 0 8px;
    touch-action: none;
  }

  .map__tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 48px;
    border-radius: 12px;
    font-family: var(--font-display);
    font-size: 1.04rem;
    font-weight: 700;
    white-space: nowrap;
    color: var(--muted);

    .mono {
      font-size: 0.72rem;
      color: var(--gold);
    }

    &[aria-pressed="true"] {
      color: var(--text);

      .sheet-open & {
        background: rgb(236 230 214 / 0.08);
      }
    }
  }

  .map__tab--more svg {
    width: 15px;
    height: 15px;
    color: var(--gold);
  }

  .map .map__scenes,
  .map .map__side,
  .map .map__corner {
    position: static;
    display: none;
    flex: 1;
    width: auto;
    min-height: 0;
    padding: 8px 14px calc(var(--sheet-rest, 0px) + 20px);
    opacity: 1;
    visibility: visible;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .map__side {
    padding: 0 0 var(--sheet-rest, 0px);
    border: 0;
    border-radius: 0;
    box-shadow: none;
    overflow: hidden;
  }

  .map .map__side {
    background: none;
  }

  .map .pane-scenes .map__scenes,
  .map .pane-titles .map__side,
  .map .pane-legend .map__corner {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .map__corner {
    :deep(.legend),
    :deep(.nations) {
      flex: none;
      width: 100%;
      box-shadow: none;
    }

    :deep(.legend__body),
    :deep(.nations__body) {
      max-height: none;
    }
  }

  .map.has-panel .map__sheet,
  .map.is-touring .map__sheet,
  .map.is-cinematic .map__sheet {
    visibility: hidden;
    opacity: 0;
  }
}

.map__panel {
  position: absolute;
  z-index: 30;
  right: var(--edge);
  top: calc(var(--header-h) + 4px);
  bottom: var(--edge);
  width: var(--panel-w);

  @include down($bp-md) {
    left: 8px;
    right: 8px;
    top: auto;
    bottom: 8px;
    width: auto;
    height: min(72dvh, 640px);
  }
}

@mixin corner-row {
  flex-direction: row;
  align-items: flex-start;
  width: auto;

  :deep(.legend),
  :deep(.nations) {
    width: auto;
    overflow: visible;
  }

  :deep(.legend__body),
  :deep(.nations__body) {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    width: min(280px, calc(100vw - 16px));
    padding-top: 12px;
    border-radius: var(--radius);
    @include panel(1);
    box-shadow: var(--shadow);
  }

  :deep(.nations__title) {
    @include visually-hidden;
  }
}

.map__corner {
  position: absolute;
  z-index: 19;
  right: var(--edge);
  top: calc(var(--header-h) + 4px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;

  .has-panel & {
    right: calc(var(--panel-w) + var(--edge) * 2);
  }

  @media (max-width: 1099px) {
    .has-panel & {
      display: none;
    }
  }

  @media (min-width: 900px) and (max-width: 1405px) {
    .has-panel & {
      @include corner-row;
    }
  }

  @media (min-width: 900px) and (max-width: 989px) {
    @include corner-row;
  }
}

.map__zoom {
  position: absolute;
  z-index: 15;
  right: var(--edge);
  bottom: calc(var(--timeline-h) + var(--edge) + 10px);
  display: flex;
  flex-direction: column;
  gap: 6px;

  .btn {
    @include panel(0.88);
    width: 44px;
    min-height: 44px;

    svg {
      width: 16px;
      height: 16px;
    }
  }

  .has-panel & {
    right: calc(var(--panel-w) + var(--edge) * 2);
  }

  @include down($bp-md) {
    display: none;
  }
}

.map__timeline {
  position: absolute;
  z-index: 25;
  left: var(--side-room);
  right: var(--edge);
  bottom: var(--edge);

  @include down($bp-md) {
    position: static;
    padding: 0 14px 4px;
    border: 0;
    box-shadow: none;
  }

  .has-panel & {
    right: calc(var(--panel-w) + var(--edge) * 2);
  }

  @include down($bp-lg) {
    left: var(--edge);
  }
}

@include up($bp-md) {
  .map__side {
    @include down($bp-lg) {
      bottom: calc(var(--timeline-h) + var(--edge) + 10px);
    }

    .side-closed & {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translateX(calc(-100% - var(--edge)));
      transition:
        opacity 0.4s $ease-out,
        transform 0.45s $ease-out,
        visibility 0s 0.45s;
    }
  }

  .map.side-closed {
    --side-room: var(--edge);
  }
}

.map__side-toggle {
  position: absolute;
  z-index: 21;
  left: calc(var(--edge) + var(--side-w) - 1px);
  top: calc(var(--header-h) + 22px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 26px;
  height: 52px;
  border-radius: 0 10px 10px 0;
  @include panel(0.96);
  border-left: 0;
  color: var(--muted);
  transition:
    color 0.2s $ease-out,
    left 0.45s $ease-out,
    opacity 0.4s $ease-out;

  svg {
    flex: none;
    width: 16px;
    height: 16px;
  }

  &:hover {
    color: var(--gold);
  }

  .side-closed & {
    left: var(--edge);
    top: calc(var(--header-h) + 4px);
    width: auto;
    height: 40px;
    padding: 0 16px 0 14px;
    border-radius: 999px;
    border-left: 1px solid var(--line);
    box-shadow: var(--shadow);
    font-family: var(--font-display);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--paper);

    svg {
      color: var(--gold);
    }
  }

  @include down($bp-md) {
    display: none;
  }
}

.map__tour {
  position: absolute;
  z-index: 32;
  left: var(--edge);
  bottom: var(--edge);
  width: min(420px, calc(100% - var(--edge) * 2));

  @include down($bp-md) {
    left: 8px;
    right: 8px;
    bottom: 8px;
    width: auto;
  }
}

.tour-enter-active,
.tour-leave-active {
  transition:
    opacity 0.4s $ease-out,
    transform 0.45s $ease-out;
}

.tour-enter-from,
.tour-leave-to {
  opacity: 0;
  transform: translateY(24px);
}

.map.is-touring {
  .map__side,
  .map__scenes,
  .map__side-toggle,
  .map__panel,
  .map__corner,
  .map__dispatch,
  .map__more,
  .map__timeline {
    opacity: 0;
    pointer-events: none;
  }

  :deep(.gs:not(.is-active) span) {
    opacity: 0;
  }

  .map__zoom {
    right: var(--edge);
  }
}

.map.is-cinematic {
  .map__side,
  .map__scenes,
  .map__panel,
  .map__corner,
  .map__zoom,
  .map__dispatch,
  .map__more,
  .map__timeline {
    opacity: 0;
    pointer-events: none;
  }
}

.map__side,
.map__scenes,
.map__panel,
.map__corner,
.map__zoom,
.map__timeline {
  transition:
    opacity 0.4s $ease-out,
    transform 0.45s $ease-out,
    left 0.45s $ease-out;
}

.map__side-toggle {
  .is-cinematic & {
    opacity: 0;
    pointer-events: none;
  }
}

.map__dispatch {
  --legend-room: calc(250px + 12px);
  position: absolute;
  z-index: 18;
  left: var(--side-room);
  right: calc(var(--edge) + var(--legend-room));
  top: calc(var(--header-h) + 4px);
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 440px;
  padding: 10px 12px 12px;
  border-radius: 12px;
  @include panel(1);
  box-shadow: var(--shadow);

  strong {
    display: block;
    font-family: var(--font-display);
    font-size: 1.08rem;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    line-height: 1.1;
  }

  .has-panel & {
    right: calc(var(--panel-w) + var(--edge) * 2 + var(--legend-room));
  }

  @media (max-width: 989px) {
    --legend-room: 0px;
    top: calc(var(--header-h) + 56px);
  }

  @media (max-width: 1405px) {
    .has-panel & {
      --legend-room: 0px;
      top: calc(var(--header-h) + 56px);
    }
  }

  @media (max-width: 1099px) {
    .has-panel & {
      top: calc(var(--header-h) + 4px);
    }
  }

  // One height whatever the date says: it never jumps while the story plays.
  @include down($bp-md) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-rows: 54px;
    gap: 0 10px;
    padding: 8px 8px 8px 10px;

    &,
    .has-panel & {
      left: 16px;
      right: 16px;
      top: calc(var(--header-h) + 4px);
    }

    &.is-open {
      grid-template-rows: 54px 53px;
      row-gap: 8px;
    }

    strong {
      font-size: 1.02rem;
    }
  }

  @media (max-width: 349px) {
    .map__dispatch-icon {
      display: none;
    }

    .map__sitrep-month {
      padding-left: 0;
    }
  }
}

.map__sitrep-month {
  font-family: var(--font-display);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--gold);

  @include down($bp-md) {
    grid-area: 1 / 1;
    padding-left: 44px;
    line-height: 16px;

    .is-bare & {
      align-self: center;
      padding-left: 2px;
      font-size: 1.02rem;
    }
  }
}

.map__sitrep-now {
  @include down($bp-md) {
    grid-area: 1 / 1;
  }
}

.map__sitrep-event {
  display: flex;
  align-items: center;
  gap: 12px;

  @include down($bp-md) {
    position: relative;
    gap: 10px;
    height: 54px;

    > span:last-child {
      padding-top: 16px;
    }

    .map__dispatch-date {
      position: absolute;
      right: 0;
      top: 0;
      letter-spacing: 0.04em;
      line-height: 16px;
    }
  }
}

.map__sitrep-hint {
  display: none;

  @include down($bp-md) {
    grid-area: 1 / 1;
    display: flex;
    align-items: center;
    gap: 10px;
    height: 54px;

    .map__dispatch-icon {
      background: rgb(236 230 214 / 0.08);
      color: var(--gold);
    }

    > span:last-child {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      align-self: flex-start;
      margin-top: 18px;
      font-size: 0.8rem;
      line-height: 1.25;
      overflow: hidden;
    }

    &.dispatch-enter-active {
      transition-delay: 0.3s;
    }

    &.dispatch-leave-active {
      transition-duration: 0.12s;
    }
  }
}

.map__sitrep-toggle {
  display: none;

  @include down($bp-md) {
    grid-area: 1 / 2;
    align-self: center;
    display: grid;
    justify-items: center;
    gap: 1px;
    min-width: 72px;
    min-height: 48px;
    padding: 5px 9px;
    border: 1px solid var(--line-strong);
    border-radius: 10px;
    color: var(--paper);

    .map__dispatch-date {
      font-size: 0.6rem;
      letter-spacing: 0.06em;
    }

    &:disabled {
      visibility: hidden;
    }
  }
}

.map__sitrep-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--font-display);
  font-size: 1.02rem;
  font-weight: 700;
  line-height: 1.1;

  svg {
    width: 15px;
    height: 15px;
    color: var(--gold);
    transition: rotate 0.25s $ease-out;

    .is-open & {
      rotate: 180deg;
    }
  }
}

.map__sitrep-ops {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--line);

  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    list-style: none;
  }

  @include down($bp-md) {
    display: none;
    grid-area: 2 / 1 / 3 / 3;

    .is-open & {
      display: block;
    }

    > .map__dispatch-date {
      display: none;
    }

    ul {
      flex-wrap: nowrap;
      margin-inline: -10px -8px;
      padding-inline: 10px 8px;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scrollbar-width: none;
    }

    li {
      flex: none;
    }
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-height: 28px;
    @include tap;
    padding: 3px 10px;
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--paper);
    transition: border-color 0.2s $ease-out;

    &::before {
      content: "";
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--c);
      box-shadow: 0 0 6px var(--c);
    }

    &:hover {
      border-color: var(--c);
    }
  }
}

.map__dispatch-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: rgb(200 65 47 / 0.2);
  color: var(--red-2);

  svg {
    width: 18px;
    height: 18px;
  }
}

.map__dispatch-date {
  display: block;
  font-size: 0.66rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted);
}

.dispatch-enter-active,
.dispatch-leave-active {
  transition:
    opacity 0.35s $ease-out,
    transform 0.35s $ease-out;
}

.dispatch-enter-from {
  opacity: 0;
  transform: translateY(-12px);
}

.dispatch-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.map__tooltip {
  position: absolute;
  z-index: 40;
  left: 0;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 10px;
  @include panel(0.96);
  pointer-events: none;
  font-size: 0.8rem;

  strong {
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-display);
    font-size: 1rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  img {
    flex: none;
    height: 14px;
    width: auto;
    border-radius: 2px;
    box-shadow: 0 0 0 1px rgb(0 0 0 / 0.55);
  }
}

.status {
  color: var(--muted);

  &--allies,
  &--entente {
    color: var(--blue);
  }

  &--axis,
  &--central,
  &--occupied-axis,
  &--occupied-central {
    color: #c9ccbd;
  }

  &--soviet,
  &--occupied-soviet,
  &--war {
    color: var(--red-2);
  }
}

.map__cluster {
  position: fixed;
  z-index: 50;
  width: 270px;
  padding: 12px;
  border-radius: 12px;
  @include panel(0.96);
  box-shadow: var(--shadow);

  .eyebrow {
    margin-bottom: 8px;
  }

  ul {
    list-style: none;
    max-height: 220px;
    overflow-y: auto;
  }

  button {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 7px 8px;
    border-radius: 8px;
    text-align: left;
    font-weight: 600;

    &:hover {
      background: rgb(236 230 214 / 0.08);
    }

    small {
      margin-left: auto;
      color: var(--faint);
    }

    svg {
      width: 14px;
      height: 14px;
      color: var(--gold);
    }
  }
}

.map__intro {
  position: absolute;
  z-index: 12;
  left: calc(var(--edge) + var(--strip-w) + 32px);
  bottom: calc(var(--timeline-h) + var(--edge) + 28px);
  max-width: 460px;
  pointer-events: none;
  text-shadow: 0 2px 24px rgb(8 9 7 / 0.9);
  transition:
    opacity 0.5s $ease-out,
    transform 0.6s $ease-out;

  &::before {
    content: "";
    position: absolute;
    inset: -90px -120px -70px;
    z-index: -1;
    background: radial-gradient(
      closest-side,
      rgb(8 9 7 / 0.82) 30%,
      transparent
    );
  }

  &.is-hidden {
    opacity: 0;
    transform: translateY(12px);
  }

  @media (max-width: 1279px) {
    bottom: calc(var(--timeline-h) + var(--edge) + 74px);
  }

  @include down($bp-md) {
    left: var(--gutter);
    right: var(--gutter);
    top: calc(var(--header-h) + 4px);
    bottom: auto;
    max-width: 320px;
  }
}

.map__h1 {
  font-size: clamp(1.8rem, 3.6vw, 3.3rem);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.map__lead {
  margin-top: 10px;
  max-width: 34ch;
  font-size: 1rem;
  line-height: 1.45;
  color: var(--text);

  @include down($bp-md) {
    max-width: 46ch;
    font-size: 0.92rem;
    line-height: 1.4;
  }
}

.map__more {
  position: absolute;
  z-index: 19;
  left: 50%;
  bottom: calc(var(--timeline-h) + var(--edge) + 10px);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px 0 14px;
  translate: -50% 0;
  border-radius: 999px;
  @include panel(0.88);
  font-family: var(--font-display);
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--paper);
  transition:
    opacity 0.4s $ease-out,
    background-color 0.2s $ease-out;

  svg {
    width: 16px;
    height: 16px;
    color: var(--gold);
  }

  &:hover {
    background: rgb(38 42 29 / 0.96);
  }

  .has-panel & {
    display: none;
  }

  @include down($bp-md) {
    display: none;
  }
}
</style>
