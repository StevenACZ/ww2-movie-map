<template>
  <aside
    v-if="unit"
    ref="root"
    class="ad container"
    :class="`is-${state}`"
    :aria-label="state === 'filled' ? t('ads.label') : undefined"
  >
    <p class="ad__label">{{ t("ads.label") }}</p>
    <div ref="box" class="ad__box" />
  </aside>
</template>

<script setup lang="ts">
import { ADS, adUnit, type AdPlace } from "~~/shared/ads";

const AHEAD = "150% 0px";
const REST_MS = 180;
const ANSWER_MS = 12_000;

const props = defineProps<{
  place: AdPlace;
  /** The text of the page: one with little of it carries no ad. */
  text: (string | undefined)[];
}>();

const { t } = useI18n();
const unit = adUnit(props.place, props.text);
const root = ref<HTMLElement>();
const box = ref<HTMLElement>();
const state = ref<"waiting" | "filled" | "empty" | "closed">("waiting");

const cleanups: (() => void)[] = [];
let alive = true;

function whenFree(run: () => void) {
  const idle = () => {
    if (!alive) return;
    if (!("requestIdleCallback" in window)) {
      const timer = setTimeout(run, 300);
      cleanups.push(() => clearTimeout(timer));
      return;
    }
    const id = requestIdleCallback(run, { timeout: 3000 });
    cleanups.push(() => cancelIdleCallback(id));
  };
  if (document.readyState === "complete") return idle();
  window.addEventListener("load", idle, { once: true });
  cleanups.push(() => window.removeEventListener("load", idle));
}

/** Closes the space only where nobody is looking, and keeps the text being read in its place. */
async function close(resting: boolean) {
  const { top, bottom, height } = root.value!.getBoundingClientRect();
  const above = bottom <= 0;
  if (above ? !resting : top < window.innerHeight) return false;
  const page = document.documentElement;
  const target = window.scrollY - height;
  if (above) page.style.overflowAnchor = "none";
  state.value = "closed";
  await nextTick();
  if (above) {
    window.scrollTo({ top: target, behavior: "instant" });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => page.style.removeProperty("overflow-anchor"))
    );
  }
  return true;
}

async function giveUp() {
  if (!alive || state.value !== "waiting") return;
  state.value = "empty";
  if (await close(false)) return;
  let timer: ReturnType<typeof setTimeout>;
  const stop = () => {
    clearTimeout(timer);
    window.removeEventListener("scroll", rest);
  };
  const rest = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (state.value !== "empty" || (await close(true))) stop();
    }, REST_MS);
  };
  window.addEventListener("scroll", rest, { passive: true });
  cleanups.push(stop);
  rest();
}

function follow(ins: HTMLElement) {
  const answer = new MutationObserver(() => {
    const { adStatus } = ins.dataset;
    if (!adStatus || state.value === "closed") return;
    answer.disconnect();
    if (adStatus === "unfilled") void giveUp();
    else state.value = "filled";
  });
  answer.observe(ins, { attributeFilter: ["data-ad-status"] });
  const wait = setInterval(() => {
    if (adConsent.asking) return;
    clearInterval(wait);
    if (!ins.dataset.adStatus) void giveUp();
  }, ANSWER_MS);
  cleanups.push(
    () => answer.disconnect(),
    () => clearInterval(wait)
  );
}

async function request() {
  try {
    await loadAdTag();
    if (!alive || !box.value) return;
    const { clientWidth: width, clientHeight: height } = box.value;
    box.value.style.cssText = `width:${width}px;height:${height}px`;
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.cssText = `display:block;width:${width}px;height:${height}px`;
    ins.dataset.adClient = ADS.client;
    ins.dataset.adSlot = unit;
    if (ADS.test) ins.dataset.adtest = "on";
    box.value.append(ins);
    follow(ins);
    (window.adsbygoogle ??= [] as object[]).push({});
  } catch {
    void giveUp();
  }
}

onMounted(() => {
  if (!unit || !root.value) return;
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      whenFree(() => void request());
    },
    { rootMargin: AHEAD }
  );
  near.observe(root.value);
  cleanups.push(() => near.disconnect());
});

onBeforeUnmount(() => {
  alive = false;
  for (const cleanup of cleanups) cleanup();
});
</script>

<style lang="scss" scoped>
.ad {
  display: grid;
  justify-content: center;
  padding-top: clamp(56px, 7vw, 96px);

  &.is-closed {
    display: none;
  }

  @media (scripting: none), print, (max-width: 319px) {
    display: none;
  }
}

.ad__label {
  margin-bottom: 8px;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--faint);
  visibility: hidden;

  .is-filled & {
    visibility: visible;
  }
}

.ad__box {
  width: 300px;
  height: 250px;
  overflow: hidden;

  @media (min-width: 480px) {
    width: 336px;
    height: 280px;
  }

  @media (min-width: 800px) {
    width: 728px;
    height: 90px;
  }

  // On a dark page the browser paints the light frame of an unfilled ad white.
  .ad:not(.is-filled) & {
    color-scheme: light;
  }

  .is-empty & {
    visibility: hidden;
  }
}
</style>
