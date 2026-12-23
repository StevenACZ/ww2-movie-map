<template>
  <section
    ref="root"
    class="dir"
    :class="{ 'is-idle': idle, 'has-texts': texts, 'is-peeking': !!peek }"
    :aria-label="title"
    tabindex="-1"
    @pointerenter="onPanel($event, true)"
    @pointerleave="onPanel($event, false)"
    @click="onClick"
    @input="wake"
  >
    <Transition name="dir-pop">
      <button
        v-if="free"
        type="button"
        class="btn btn--gold dir__return"
        @click="player.recenter()"
      >
        <Glyph name="camera" />{{ t("director.return") }}
      </button>
      <p v-else-if="hinting && !open" class="dir__hint" aria-hidden="true">
        {{ coarse ? t("director.hintTouch") : t("director.hint") }}
      </p>
    </Transition>

    <div v-if="texts && open !== 'more'" class="dir__story">
      <p class="dir__clock mono">{{ story?.time }}</p>
      <div class="dir__copy" aria-live="polite">
        <p class="dir__label">
          <span
            >{{ title }}
            <span class="dir__date">{{
              formatDate(meta.date, locale)
            }}</span></span
          >
          <span class="dir__count mono"
            >{{ beat + 1 }}/{{ meta.beats.length }}</span
          >
        </p>
        <p class="dir__text">{{ story?.text }}</p>
      </div>
    </div>

    <div ref="deck" class="dir__deck" :inert="idle || undefined">
      <div class="dir__line">
        <span ref="nowEl" class="dir__time mono">0:00</span>
        <div
          ref="rail"
          class="dir__rail"
          :class="{ 'is-dragging': dragging }"
          role="slider"
          tabindex="0"
          :aria-label="t('director.timeline')"
          aria-valuemin="0"
          :aria-valuemax="Math.round(meta.duration)"
          :aria-valuenow="second"
          :aria-valuetext="
            t('director.position', {
              now: clock(second),
              total: clock(meta.duration),
              name: story?.time || title,
            })
          "
          @pointerdown="onRailDown"
          @pointermove="onRailMove"
          @pointerup="onRailUp"
          @pointercancel="onRailUp"
          @pointerleave="onRailLeave"
        >
          <span class="dir__track"><span ref="fill" class="dir__fill" /></span>
          <span
            v-for="mark in marks"
            :key="mark.at"
            class="dir__mark"
            :class="{
              'is-beat': mark.opens,
              'is-past': mark.at <= second,
              'is-first': mark.at === 0,
            }"
            :style="{ left: `${(mark.at / meta.duration) * 100}%` }"
          />
          <span ref="thumb" class="dir__thumb"><i /></span>
          <div
            v-if="peek"
            ref="card"
            class="dir__peek"
            :style="{ transform: `translate3d(${peek.x}px, 0, 0)` }"
            aria-hidden="true"
          >
            <img
              v-if="peek.frame && frames[peek.beat]"
              :src="frames[peek.beat]!.sm"
              alt=""
              width="176"
              height="99"
            />
            <p>
              <span class="mono">{{ clock(peek.t) }}</span>
              <strong>{{ peek.name }}</strong>
            </p>
          </div>
        </div>
        <span class="dir__time mono">{{ clock(meta.duration) }}</span>
      </div>

      <div v-if="open === 'more'" :id="trayId" ref="tray" class="dir__tray">
        <div class="dir__speeds" role="group" :aria-label="t('director.speed')">
          <button
            v-for="value in SPEEDS"
            :key="value"
            type="button"
            :aria-pressed="speed === value"
            :aria-label="t('director.speedOf', { n: label(value) })"
            :disabled="still"
            @click="setSpeed(value)"
          >
            {{ label(value) }}×
          </button>
        </div>
        <Levels
          v-model:effects="mix.effects"
          v-model:music="mix.music"
          v-model:music-on="mix.musicOn"
          :score="score"
          :enabled="sound.enabled.value"
          dense
          @toggle="sound.toggle()"
        >
          <button
            v-for="tool in tools"
            :key="tool.key"
            type="button"
            class="dir__btn"
            :aria-label="tool.label"
            :aria-pressed="tool.pressed"
            @click="pick(tool.run)"
          >
            <Glyph :name="tool.glyph" />
          </button>
        </Levels>
      </div>

      <div class="dir__row" role="group" :aria-label="t('director.tools')">
        <button
          type="button"
          class="dir__btn"
          :aria-label="t('director.shotBack')"
          :title="t('director.shotBack')"
          @click="player.shot(-1)"
        >
          <Glyph name="shot-back" />
        </button>
        <button
          v-if="!still"
          type="button"
          class="dir__btn"
          :aria-label="t('director.back')"
          :title="t('director.back')"
          @click="player.skip(-5)"
        >
          <Glyph name="back" />
        </button>
        <button
          ref="main"
          type="button"
          class="dir__btn dir__btn--main"
          :aria-label="mainLabel"
          :title="mainLabel"
          @click="advance"
        >
          <Glyph v-if="ended" name="replay" />
          <Glyph v-else-if="still" name="shot-next" />
          <Icon v-else :name="playing ? 'pause' : 'play'" />
        </button>
        <button
          v-if="!still"
          type="button"
          class="dir__btn"
          :aria-label="t('director.forward')"
          :title="t('director.forward')"
          @click="player.skip(5)"
        >
          <Glyph name="forward" />
        </button>
        <button
          v-if="!still"
          type="button"
          class="dir__btn"
          :aria-label="t('director.shotNext')"
          :title="t('director.shotNext')"
          @click="player.shot(1)"
        >
          <Glyph name="shot-next" />
        </button>

        <template v-if="!compact">
          <div
            v-if="!still"
            class="dir__speeds"
            role="group"
            :aria-label="t('director.speed')"
          >
            <button
              v-for="value in SPEEDS"
              :key="value"
              type="button"
              :aria-pressed="speed === value"
              :aria-label="t('director.speedOf', { n: label(value) })"
              @click="setSpeed(value)"
            >
              {{ label(value) }}×
            </button>
          </div>
          <span class="dir__gap" role="status">{{ notice }}</span>
          <div v-if="!still" class="dir__sound">
            <button
              type="button"
              class="dir__btn"
              :aria-label="t('director.sound')"
              :title="t('director.sound')"
              :aria-expanded="open === 'sound'"
              :aria-controls="soundId"
              @click="open = open === 'sound' ? null : 'sound'"
            >
              <Icon :name="sound.enabled.value ? 'sound-on' : 'sound-off'" />
            </button>
            <div v-if="open === 'sound'" :id="soundId" class="dir__pop">
              <Levels
                v-model:effects="mix.effects"
                v-model:music="mix.music"
                v-model:music-on="mix.musicOn"
                :score="score"
                :enabled="sound.enabled.value"
                @toggle="sound.toggle()"
              />
            </div>
          </div>
          <button
            v-for="tool in tools"
            :key="tool.key"
            type="button"
            class="dir__btn"
            :aria-label="tool.label"
            :title="tool.label"
            :aria-pressed="tool.pressed"
            @click="tool.run"
          >
            <Glyph :name="tool.glyph" />
          </button>
        </template>
        <template v-else>
          <span class="dir__gap" />
          <button
            ref="more"
            type="button"
            class="dir__btn"
            :aria-label="
              open === 'more' ? t('director.less') : t('director.more')
            "
            :aria-expanded="open === 'more'"
            :aria-controls="trayId"
            @click="open = open === 'more' ? null : 'more'"
          >
            <Glyph name="more" />
          </button>
        </template>
        <button
          type="button"
          class="dir__btn"
          :aria-label="t('director.close')"
          :title="t('director.close')"
          @click="player.close()"
        >
          <Icon name="x" />
        </button>
      </div>
      <p v-if="compact && notice" class="dir__notice" role="status">
        {{ notice }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import stills from "~/assets/scenes.json";
import { formatDate } from "~~/shared/utils/time";
import type { SetPieceMeta } from "../catalog";
import type { SetPiecePlayer } from "../player";
import Glyph from "./Glyph.vue";
import type { GlyphName } from "./glyphs";
import Levels from "./Levels.vue";
import { clock, sceneLink } from "./link";
import { type Mark, markAt } from "./marks";
import { MUSIC_REST, SCORES } from "./music";
import type { DirectorBus } from "./state";

const SPEEDS = [0.25, 0.5, 1, 2];
const IDLE_MS = 2800;
const TRAY_MS = 5000;
const STOPS = "a[href], button, input, [tabindex='0']";
const STORE = "ww2:director";

const props = defineProps<{
  meta: SetPieceMeta;
  player: SetPiecePlayer;
  bus: DirectorBus;
  marks: readonly Mark[];
  beat: number;
  playing: boolean;
  still: boolean;
  free: boolean;
  over: boolean;
  ready: boolean;
}>();

const { t, tm, rt, locale } = useI18n();
const localePath = useLocalePath();
const sound = useSound();
const trayId = useId();
const soundId = useId();

const root = ref<HTMLElement>();
const rail = ref<HTMLElement>();
const deck = ref<HTMLElement>();
const fill = ref<HTMLElement>();
const thumb = ref<HTMLElement>();
const nowEl = ref<HTMLElement>();
const main = ref<HTMLButtonElement>();
const tray = ref<HTMLElement>();
const more = ref<HTMLButtonElement>();

const idle = ref(false);
const dragging = ref(false);
const texts = ref(true);
const open = ref<"sound" | "more" | null>(null);
const speed = ref(1);
const second = ref(0);
const notice = ref("");
const full = ref(false);
const compact = ref(false);
const coarse = ref(false);
const hinting = ref(false);
const mix = reactive({ effects: 1, music: MUSIC_REST, musicOn: true });
const peek = ref<{
  x: number;
  t: number;
  beat: number;
  name: string;
  frame: boolean;
} | null>(null);

let railWidth = 1;
let overPanel = false;
let fresh = false;
let last = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
let hintTimer: ReturnType<typeof setTimeout> | undefined;
let observer: ResizeObserver | undefined;
let query: MediaQueryList | undefined;

const title = computed(() => t(`setpieces.scenes.${props.meta.id}.title`));
const beats = computed(() =>
  (
    tm(`setpieces.scenes.${props.meta.id}.beats`) as unknown as {
      time: unknown;
      text: unknown;
    }[]
  ).map((entry) => ({
    time: rt(entry.time as string),
    text: rt(entry.text as string),
  }))
);
const story = computed(() => beats.value[props.beat]);
const frames = computed(
  () =>
    (stills as Record<string, { frames: { sm: string }[] }>)[props.meta.id]
      ?.frames ?? []
);
const score = computed(() => SCORES[props.meta.id] ?? null);
const ended = computed(() =>
  props.still ? props.beat >= props.meta.beats.length - 1 : props.over
);
const mainLabel = computed(() => {
  if (ended.value) return t("director.replay");
  if (props.still) return t("director.shotNext");
  return props.playing ? t("director.pause") : t("director.play");
});

function advance() {
  if (!props.still) props.player.toggle();
  else if (ended.value) props.player.replay();
  else props.player.shot(1);
}

function pick(run: () => void) {
  open.value = null;
  run();
}

const tools = computed<
  {
    key: string;
    glyph: GlyphName;
    label: string;
    pressed?: boolean;
    run: () => void;
  }[]
>(() => [
  {
    key: "text",
    glyph: "text",
    label: texts.value ? t("director.textsHide") : t("director.textsShow"),
    run: toggleTexts,
  },
  {
    key: "link",
    glyph: "link",
    label: t("director.link"),
    run: copyLink,
  },
  {
    key: "full",
    glyph: full.value ? "shrink" : "expand",
    label: full.value ? t("director.fullExit") : t("director.full"),
    run: toggleFull,
  },
]);

function label(value: number) {
  return new Intl.NumberFormat(locale.value).format(value);
}

function paint(time: number, duration: number) {
  last = time;
  const u = time / duration;
  if (fill.value) fill.value.style.transform = `scaleX(${u.toFixed(4)})`;
  if (thumb.value)
    thumb.value.style.transform = `translate3d(${(u * railWidth).toFixed(1)}px, 0, 0)`;
  const text = clock(time);
  if (nowEl.value && nowEl.value.textContent !== text)
    nowEl.value.textContent = text;
  const whole = Math.floor(time);
  if (whole !== second.value) second.value = whole;
}

function setSpeed(value: number) {
  speed.value = value;
  props.player.setSpeed(value);
}

function toggleTexts() {
  texts.value = !texts.value;
  save();
}

function say(text: string) {
  notice.value = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (notice.value = ""), 2400);
}

async function copyLink() {
  const url = sceneLink(localePath("/"), props.meta.id, last);
  try {
    if (navigator.clipboard) await navigator.clipboard.writeText(url);
    else if (!legacyCopy(url)) throw new Error("copy");
    say(t("director.linkDone"));
  } catch {
    say(t("director.linkFail"));
  }
}

function legacyCopy(text: string) {
  const area = document.createElement("textarea");
  area.value = text;
  area.style.cssText = "position:fixed;opacity:0";
  root.value?.append(area);
  area.select();
  const done = document.execCommand("copy");
  area.remove();
  return done;
}

const stageEl = () => root.value?.closest<HTMLElement>(".map") ?? null;

async function toggleFull() {
  const el = stageEl();
  if (!el) return;
  props.player.direct();
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  if (document.documentElement.classList.contains("dir-full")) {
    setFallback(false);
    return;
  }
  try {
    if (!el.requestFullscreen) throw new Error("fullscreen");
    await el.requestFullscreen({ navigationUI: "hide" });
  } catch {
    setFallback(true);
  }
}

function setFallback(on: boolean) {
  document.documentElement.classList.toggle("dir-full", on);
  full.value = on;
}

function onFull() {
  full.value = !!document.fullscreenElement;
}

function canHide() {
  return (
    props.playing &&
    props.ready &&
    !open.value &&
    !dragging.value &&
    !overPanel &&
    !held()
  );
}

function held() {
  return !!root.value?.querySelector(":focus-visible, :active");
}

function wake() {
  idle.value = false;
  clearTimeout(idleTimer);
  if (!props.playing) return;
  const opened = open.value === "more";
  idleTimer = setTimeout(
    () => {
      if (opened && !held()) open.value = null;
      else if (canHide()) {
        idle.value = true;
        return;
      }
      if (props.playing) wake();
    },
    opened ? TRAY_MS : IDLE_MS
  );
}

function onPanel(event: PointerEvent, inside: boolean) {
  if (event.pointerType !== "mouse") return;
  overPanel = inside;
  wake();
}

function onPointer(event: PointerEvent) {
  if (event.pointerType !== "mouse" || event.buttons) return;
  if (Math.abs(event.movementX) + Math.abs(event.movementY) < 2) return;
  wake();
}

function onClick(event: MouseEvent) {
  wake();
  if (event.detail > 0) (document.activeElement as HTMLElement | null)?.blur();
}

function onOutside(event: PointerEvent) {
  if (!open.value) return;
  const target = event.target as HTMLElement;
  if (!root.value?.contains(target)) open.value = null;
  else if (open.value === "sound" && !target.closest(".dir__sound"))
    open.value = null;
}

function onTap(touch: boolean) {
  (document.activeElement as HTMLElement | null)?.blur();
  if (touch) {
    if (idle.value) wake();
    else if (props.playing) {
      clearTimeout(idleTimer);
      open.value = null;
      idle.value = true;
    }
    return;
  }
  if (!props.still) props.player.toggle();
}

function nameAt(time: number) {
  const index = markAt(props.marks, time);
  const mark = props.marks[index];
  const beat = mark?.beat ?? 0;
  const frame = markAt(props.marks, props.meta.stills[beat] ?? 0) === index;
  const own = mark?.name?.[locale.value === "es" ? "es" : "en"];
  return { beat, frame, name: own ?? beats.value[beat]?.time ?? "" };
}

function measure() {
  if (deck.value)
    root.value?.style.setProperty("--drop", `${deck.value.clientHeight}px`);
  railWidth = rail.value?.clientWidth || 1;
  paint(last, props.meta.duration);
}

function timeAt(event: PointerEvent) {
  const rect = rail.value!.getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
  return { x, t: (x / rect.width) * props.meta.duration };
}

function show(event: PointerEvent) {
  const { x, t: time } = timeAt(event);
  const half = 88;
  peek.value = {
    x: Math.max(half, Math.min(railWidth - half, x)) - half,
    t: time,
    ...nameAt(time),
  };
}

function onRailDown(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  rail.value!.setPointerCapture(event.pointerId);
  dragging.value = true;
  fresh = true;
  const at = timeAt(event);
  const reach = event.pointerType === "touch" ? 10 : 6;
  const near = props.marks.find(
    (mark) =>
      Math.abs((mark.at / props.meta.duration) * railWidth - at.x) <= reach
  );
  props.player.scrub(true);
  props.player.seek(near?.at ?? at.t);
  show(event);
}

function onRailMove(event: PointerEvent) {
  if (dragging.value) {
    if (fresh && Math.abs(event.movementX) < 1) return;
    fresh = false;
    props.player.seek(timeAt(event).t);
    show(event);
  } else if (event.pointerType === "mouse") show(event);
}

function onRailUp(event: PointerEvent) {
  if (!dragging.value) return;
  dragging.value = false;
  props.player.scrub(false);
  if (event.pointerType !== "mouse") peek.value = null;
  wake();
}

function onRailLeave() {
  if (!dragging.value) peek.value = null;
}

const TURN = 0.16;
const KEYS: Record<string, (event: KeyboardEvent) => void> = {
  " ": advance,
  k: advance,
  arrowright: (e) => (e.shiftKey ? props.player.shot(1) : props.player.skip(5)),
  arrowleft: (e) =>
    e.shiftKey ? props.player.shot(-1) : props.player.skip(-5),
  ".": () => props.player.nudge(1),
  ",": () => props.player.nudge(-1),
  home: () => props.player.seek(0),
  end: () => props.player.seek(props.meta.duration),
  c: () => props.player.swing(),
  f: () => void toggleFull(),
  t: toggleTexts,
  m: () => sound.toggle(),
  a: () => props.player.steer("orbit", -TURN),
  d: () => props.player.steer("orbit", TURN),
  w: () => props.player.steer("orbit", 0, TURN * 0.7),
  s: () => props.player.steer("orbit", 0, -TURN * 0.7),
  "+": () => props.player.steer("zoom", 0.86),
  "=": () => props.player.steer("zoom", 0.86),
  "-": () => props.player.steer("zoom", 1.16),
};

function loop(event: KeyboardEvent) {
  const host = root.value;
  const from = document.activeElement;
  const outer = !from || from === document.body || from === host;
  if (!host || (!outer && !host.contains(from))) return;
  const stops = [...host.querySelectorAll<HTMLElement>(STOPS)].filter(
    (el) => !el.matches(":disabled") && el.getClientRects().length > 0
  );
  const [first, last] = [stops[0], stops.at(-1)];
  if (!outer && from !== (event.shiftKey ? first : last)) return;
  event.preventDefault();
  void nextTick(() =>
    (event.shiftKey ? last : first)?.focus({ preventScroll: true })
  );
}

function onKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (open.value) open.value = null;
    else if (document.documentElement.classList.contains("dir-full"))
      setFallback(false);
    else if (!document.fullscreenElement) props.player.close();
    return;
  }
  if (target?.closest("input, textarea, select, [contenteditable]")) return;
  if (event.key === " " && target?.closest("button, a")) return;
  if (event.key === "Tab") {
    wake();
    loop(event);
    return;
  }
  const act = KEYS[event.key.toLowerCase()];
  if (!act) return;
  event.preventDefault();
  act(event);
  if (!["a", "d", "w", "s"].includes(event.key.toLowerCase())) wake();
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ texts: texts.value, ...mix }));
  } catch {}
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    if (saved.texts === false) texts.value = false;
    if (saved.musicOn === false) mix.musicOn = false;
    for (const key of ["effects", "music"] as const)
      if (saved[key] >= 0 && saved[key] <= 1) mix[key] = saved[key];
  } catch {}
}

function onMedia() {
  compact.value = !!query?.matches;
  open.value = null;
}

function teach() {
  let seen = false;
  try {
    seen = sessionStorage.getItem(STORE) === "1";
    sessionStorage.setItem(STORE, "1");
  } catch {}
  if (seen) return;
  hinting.value = true;
  hintTimer = setTimeout(() => (hinting.value = false), 5200);
}

watch(mix, () => {
  props.player.setMix(mix);
  save();
});
watch(() => [props.playing, props.ready], wake);
watch(
  () => props.playing,
  (playing) => {
    if (playing && open.value === "more") open.value = null;
  }
);
watch(open, (now, was) => {
  const at = document.activeElement;
  if (was !== "more" || now || !tray.value?.contains(at)) return;
  if (at?.matches(":focus-visible")) more.value?.focus({ preventScroll: true });
});
watch(
  () => props.ready,
  (ready) => ready && teach()
);
watch(
  () => props.free,
  (free) => free && (hinting.value = false)
);

restore();

onMounted(() => {
  props.bus.frame = paint;
  props.bus.tap = onTap;
  props.player.setMix(mix);
  props.player.setSpeed(1);
  query = matchMedia("(max-width: 639px)");
  query.addEventListener("change", onMedia);
  onMedia();
  coarse.value = matchMedia("(pointer: coarse)").matches;
  observer = new ResizeObserver(measure);
  observer.observe(rail.value!);
  observer.observe(deck.value!);
  measure();
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("fullscreenchange", onFull);
  onFull();
  root.value?.focus({ preventScroll: true });
  if (props.ready) teach();
  wake();
});

onBeforeUnmount(() => {
  props.bus.frame = null;
  props.bus.tap = null;
  clearTimeout(idleTimer);
  clearTimeout(noticeTimer);
  clearTimeout(hintTimer);
  observer?.disconnect();
  query?.removeEventListener("change", onMedia);
  window.removeEventListener("keydown", onKey, true);
  window.removeEventListener("pointermove", onPointer);
  window.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("fullscreenchange", onFull);
  document.documentElement.classList.remove("dir-full");
  if (document.fullscreenElement) void document.exitFullscreen();
});
</script>

<style lang="scss" scoped>
.dir {
  --pad: 14px;
  position: absolute;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  width: min(1080px, calc(100vw - 32px));
  translate: -50% 0;
  outline: none;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: var(--radius);
    @include panel(0.94);
    box-shadow: var(--shadow);
    transition: opacity 0.35s $ease-out;
  }

  &::after {
    content: "";
    position: absolute;
    left: 50%;
    bottom: calc(-1 * max(16px, env(safe-area-inset-bottom)));
    z-index: -2;
    width: 100vw;
    height: 190px;
    translate: -50% 0;
    background: linear-gradient(
      to top,
      rgb(8 9 6 / 0.78),
      rgb(8 9 6 / 0.52) 42%,
      transparent
    );
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.45s $ease-out;
  }

  &.is-idle.has-texts::after {
    opacity: 1;
  }

  @include down($bp-md) {
    --pad: 10px;
    left: 8px;
    right: 8px;
    bottom: max(8px, env(safe-area-inset-bottom));
    width: auto;
    translate: none;
  }
}

.dir__story {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 18px;
  padding: 12px 18px 2px;
  transition:
    transform 0.3s $ease-out,
    opacity 0.2s $ease-out;

  @include down($bp-sm) {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
    padding: 10px 14px 0;
  }
}

.dir__clock {
  min-width: 72px;
  max-width: 170px;
  font-family: var(--font-stencil);
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.05;
  color: var(--gold);
  text-wrap: balance;

  @include down($bp-sm) {
    max-width: none;
    font-size: 1.05rem;
  }
}

.dir__label {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 0.78rem;
  color: var(--muted);

  @include down($bp-sm) {
    display: none;
  }
}

.dir__date {
  margin-left: 0.5em;
  color: var(--faint);
  white-space: nowrap;
}

.dir__count {
  margin-left: auto;
  font-size: 0.72rem;
  color: var(--faint);
}

.dir__text {
  margin-top: 2px;
  font-size: 0.98rem;
  line-height: 1.4;
  color: var(--text);
  text-wrap: pretty;

  @include down($bp-sm) {
    margin-top: 0;
    font-size: 0.9rem;
  }
}

.dir__deck {
  padding: 4px var(--pad) 10px;
  transition: opacity 0.25s $ease-out 0.15s;
}

.dir.is-peeking {
  .dir__story,
  .dir__hint {
    opacity: 0.14;
  }
}

.dir.is-idle {
  pointer-events: none;

  &::before,
  .dir__deck {
    opacity: 0;
  }

  .dir__deck {
    visibility: hidden;
    transition:
      opacity 0.15s $ease-out,
      visibility 0s 0.15s;
  }

  .dir__story {
    transition:
      transform 0.45s $ease-out 0.12s,
      opacity 0.2s $ease-out;
    transform: translateY(var(--drop, 84px));
    text-shadow:
      0 1px 2px rgb(0 0 0 / 0.95),
      0 0 14px rgb(0 0 0 / 0.85),
      0 0 34px rgb(0 0 0 / 0.7);
  }

  .dir__label {
    visibility: hidden;
  }

  .dir__return {
    pointer-events: auto;
  }
}

.dir__line {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-inline: 4px;
}

.dir__time {
  min-width: 2.6em;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);

  &:last-child {
    text-align: right;
  }

  &:first-child {
    color: var(--gold-2);
  }
}

.dir__rail {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 34px;
  cursor: pointer;
  touch-action: none;
  border-radius: 6px;

  &:focus-visible {
    @include focus-ring;
    outline-offset: 0;
  }

  @media (pointer: coarse) {
    height: 44px;
  }
}

.dir__track {
  position: absolute;
  inset: calc(50% - 3px) 0 auto;
  height: 6px;
  border-radius: 3px;
  background: rgb(236 230 214 / 0.16);
  overflow: hidden;
}

.dir__fill {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, var(--gold-deep), var(--gold));
  transform: scaleX(0);
  transform-origin: left center;
}

.dir__mark {
  position: absolute;
  top: calc(50% - 3px);
  width: 2px;
  height: 6px;
  translate: -1px 0;
  background: rgb(14 15 11 / 0.75);
  pointer-events: none;

  &.is-beat {
    top: calc(50% - 8px);
    height: 16px;
    border-radius: 1px;
    background: rgb(236 230 214 / 0.55);

    &.is-past {
      background: var(--gold-2);
    }
  }

  &.is-first {
    display: none;
  }
}

.dir__thumb {
  position: absolute;
  left: 0;
  top: 50%;
  pointer-events: none;

  i {
    position: absolute;
    left: -8px;
    top: -8px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--gold-2);
    box-shadow: 0 0 0 3px rgb(14 15 11 / 0.7);
    transition: scale 0.2s $ease-out;
  }

  .is-dragging & i,
  .dir__rail:hover & i {
    scale: 1.25;
  }
}

.dir__peek {
  position: absolute;
  left: 0;
  bottom: calc(100% + 6px);
  width: 176px;
  border-radius: var(--radius-sm);
  @include panel(0.98);
  overflow: hidden;
  pointer-events: none;
  box-shadow: var(--shadow);

  img {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16 / 9;
    object-fit: cover;
  }

  p {
    display: flex;
    align-items: baseline;
    gap: 8px;
    padding: 6px 9px 7px;
    font-size: 0.8rem;
    line-height: 1.25;
  }

  .mono {
    font-size: 0.72rem;
    color: var(--gold);
  }

  strong {
    font-weight: 600;
    color: var(--text);
  }
}

.dir__row {
  display: flex;
  align-items: center;
  gap: 4px;

  @include down($bp-sm) {
    gap: 0;
    justify-content: space-between;
  }
}

.dir__btn {
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: var(--text);
  transition:
    background-color 0.2s $ease-out,
    color 0.2s $ease-out;

  svg {
    width: 21px;
    height: 21px;
  }

  &:hover,
  &[aria-expanded="true"] {
    background: rgb(236 230 214 / 0.12);
  }

  &:focus-visible {
    @include focus-ring;
    outline-offset: -2px;
  }

  &--main,
  &--main:hover {
    background: var(--gold);
    color: #17130a;
  }

  &--main {
    margin-inline: 4px;
  }

  &--main:hover {
    background: var(--gold-2);
  }
}

.dir__gap {
  flex: 1;
  min-width: 0;
  padding-right: 8px;
  overflow: hidden;
  font-size: 0.82rem;
  text-align: right;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--gold-2);

  @include down($bp-sm) {
    display: none;
  }
}

.dir__speeds {
  display: flex;
  margin-left: 10px;
  border: 1px solid var(--line-strong);
  border-radius: 999px;

  button {
    min-width: 46px;
    height: 34px;
    padding: 0 8px;
    border-radius: 999px;
    font-family: var(--font-mono);
    font-size: 0.76rem;
    color: var(--muted);

    &:hover {
      color: var(--text);
    }

    &[aria-pressed="true"] {
      background: rgb(216 174 82 / 0.2);
      color: var(--gold-2);
    }

    &:focus-visible {
      @include focus-ring;
      outline-offset: 0;
    }

    @media (pointer: coarse), (max-width: 639px) {
      height: 44px;
    }
  }
}

.dir__sound {
  position: relative;
}

.dir__pop {
  position: absolute;
  right: -44px;
  bottom: calc(100% + 12px);
  width: 260px;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  @include panel(0.98);
  box-shadow: var(--shadow);
}

.dir__tray {
  display: grid;
  gap: 8px;
  padding: 4px 4px 8px;

  .dir__speeds {
    margin: 0;

    button {
      flex: 1;
    }
  }
}

.dir__notice {
  padding-top: 4px;
  font-size: 0.82rem;
  text-align: center;
  color: var(--gold-2);
}

.dir__return,
.dir__hint {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 12px);
  translate: -50% 0;
  white-space: nowrap;
}

.dir__return {
  box-shadow: 0 10px 30px -8px rgb(0 0 0 / 0.8);
}

.dir__hint {
  padding: 9px 16px;
  border-radius: 999px;
  font-size: 0.88rem;
  color: var(--text);
  @include panel(0.88);
  pointer-events: none;
}

.dir-pop-enter-active,
.dir-pop-leave-active {
  transition:
    opacity 0.25s $ease-out,
    transform 0.25s $ease-out;
}

.dir-pop-enter-from,
.dir-pop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>

<style lang="scss">
.map:has(.dir.is-idle) canvas {
  cursor: none !important;
}

.map:fullscreen {
  width: 100%;
  height: 100%;
}

.dir-full {
  overflow: hidden;

  .map {
    position: fixed !important;
    inset: 0;
    z-index: 200;
    height: 100dvh !important;
  }
}
</style>
