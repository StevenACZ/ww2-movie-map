<template>
  <section class="scenes" :aria-labelledby="headingId">
    <header class="scenes__head">
      <h2 :id="headingId" class="scenes__title">{{ t("scenes.strip") }}</h2>
      <NuxtLinkLocale to="/events" class="scenes__all">
        {{ t("scenes.all") }}<Icon name="arrow-right" />
      </NuxtLinkLocale>
    </header>
    <ul
      ref="list"
      class="scenes__list"
      data-lenis-prevent
      @scroll.passive="syncEdges"
    >
      <li v-for="scene in playable" :key="scene.id" :data-scene="scene.id">
        <button
          type="button"
          class="shot"
          :class="{ 'is-now': featured === scene.id }"
          :aria-label="`${t('scenes.playTitle', { title: scene.title })}, ${formatDate(scene.date, locale)}`"
          @click="$emit('watch', scene.id)"
          @pointerenter="
            hovered = $event.pointerType === 'mouse' ? scene.id : null
          "
          @pointerleave="hovered = null"
          @focus="hovered = scene.id"
          @blur="hovered = null"
        >
          <SceneArt
            :scene="scene"
            :live="hovered === scene.id || (inView && featured === scene.id)"
            sizes="(min-width: 900px) 232px, 46vw"
          />
          <span class="shot__play" aria-hidden="true"
            ><Icon name="play"
          /></span>
          <span class="shot__copy">
            <strong class="shot__title">{{ scene.title }}</strong>
            <span class="shot__meta">
              <span>{{ formatDate(scene.date, locale) }}</span>
              <span class="mono">{{ duration(scene.duration) }}</span>
            </span>
          </span>
        </button>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { featuredPiece, type SetPieceId } from "~/globe/setpieces/catalog";

const props = defineProps<{ time: number }>();
defineEmits<{ watch: [id: SetPieceId] }>();

const { t, locale } = useI18n();
const { playable, duration } = useScenes();
const headingId = useId();
const list = ref<HTMLElement>();
const hovered = ref<SetPieceId | null>(null);
const featured = computed(() => {
  const id = featuredPiece(props.time)?.id;
  return id && isPlayable(id) ? id : null;
});

watch(featured, (id) => {
  const box = list.value;
  const item = id && box?.querySelector<HTMLElement>(`[data-scene="${id}"]`);
  if (!box || !item) return;
  box.scrollTo({
    top: item.offsetTop - box.clientHeight / 2 + item.offsetHeight / 2,
    behavior: "smooth",
  });
});

const FADE = 36;
let resize: ResizeObserver | undefined;

function syncEdges() {
  const box = list.value;
  if (!box) return;
  const below = box.scrollHeight - box.clientHeight - box.scrollTop;
  const fade = (room: number) => `${Math.min(FADE, Math.max(0, room))}px`;
  box.style.setProperty("--fade-top", fade(box.scrollTop));
  box.style.setProperty("--fade-bottom", fade(below));
}

const inView = ref(false);
let sight: IntersectionObserver | undefined;

onMounted(() => {
  if (!list.value) return;
  sight = new IntersectionObserver((entries) => {
    inView.value = entries.at(-1)!.isIntersecting;
  });
  sight.observe(list.value);
  resize = new ResizeObserver(syncEdges);
  resize.observe(list.value);
});

onBeforeUnmount(() => {
  resize?.disconnect();
  sight?.disconnect();
});
</script>

<style lang="scss" scoped>
.scenes {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.scenes__head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
}

.scenes__title {
  font-size: 1.3rem;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: var(--paper);
}

.scenes__all {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  font-size: 0.86rem;
  font-weight: 600;
  white-space: nowrap;
  color: var(--gold);

  svg {
    width: 14px;
    height: 14px;
  }

  &:hover {
    color: var(--gold-2);
  }
}

.scenes__list {
  --bleed: 6px;
  position: relative;
  display: grid;
  flex: 1;
  align-content: start;
  gap: 10px;
  min-height: 0;
  margin: calc(var(--bleed) * -1) calc(var(--bleed) * -1) 0;
  padding: var(--bleed);
  list-style: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 40px;
  scrollbar-width: none;
  mask-image: linear-gradient(
    to bottom,
    transparent,
    #000 var(--fade-top, 0px) calc(100% - var(--fade-bottom, 36px)),
    transparent
  );

  @include up($bp-md) {
    padding-bottom: 28px;
  }

  @include down($bp-md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.shot {
  position: relative;
  display: block;
  width: 100%;
  border-radius: 10px;
  text-align: left;

  :deep(.art) {
    border-radius: inherit;

    @include down($bp-md) {
      aspect-ratio: 4 / 3;
    }
  }

  &::before,
  &::after {
    content: "";
    position: absolute;
    pointer-events: none;
  }

  &::before {
    z-index: 1;
    inset: -1px;
    border: 1px solid var(--line-strong);
    border-radius: 11px;
    transition: border-color 0.25s $ease-out;
  }

  &::after {
    inset: 0;
    border-radius: inherit;
    background: linear-gradient(to top, rgb(8 9 7 / 0.92), transparent 68%);
  }

  &:hover::before,
  &.is-now::before {
    border-width: 2px;
    border-color: var(--gold);
  }

  &:focus-visible {
    outline-offset: 2px;
  }
}

.shot__play {
  position: absolute;
  z-index: 1;
  right: 8px;
  top: 8px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgb(11 12 9 / 0.72);
  color: var(--gold-2);
  transition:
    background-color 0.2s $ease-out,
    color 0.2s $ease-out;

  svg {
    width: 12px;
    height: 12px;
  }

  .shot:hover &,
  .shot.is-now & {
    background: var(--gold);
    color: #17130a;
  }
}

.shot__copy {
  position: absolute;
  z-index: 1;
  inset: auto 10px 8px;
  display: grid;
  gap: 2px;
}

.shot__title {
  font-family: var(--font-display);
  font-size: 1.08rem;
  font-weight: 700;
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--text);
}

.shot__meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.76rem;
  color: var(--paper);
}
</style>
