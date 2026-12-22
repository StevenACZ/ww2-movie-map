<template>
  <article
    ref="panel"
    class="panel"
    :class="[
      `panel--${card.era}`,
      {
        'panel--gold': card.gold,
        'is-tall': tall,
        'is-dragging': dragging,
      },
    ]"
    :aria-label="card.title"
  >
    <div class="panel__media" v-on="handle">
      <img
        v-if="card.backdrop"
        class="panel__backdrop"
        :src="`${TMDB_IMAGE}/w780${card.backdrop}`"
        alt=""
        decoding="async"
      />
      <span v-else class="panel__watermark" aria-hidden="true">{{
        card.title
      }}</span>
      <button
        type="button"
        class="btn btn--icon panel__close"
        :aria-label="t('common.close')"
        @click="$emit('close')"
      >
        <Icon name="x" />
      </button>
    </div>

    <div class="panel__scroll" data-lenis-prevent>
      <header class="panel__head">
        <TitlePoster
          class="panel__poster"
          :path="card.poster"
          :title="card.title"
          :year="card.year"
          :era="card.era"
          :kind="card.kind"
          :gold="card.gold"
          sizes="120px"
          eager
        />
        <div class="panel__heading">
          <p class="panel__kind facts">
            <span>{{ t(`era.${card.era}`) }}</span>
            <span>{{ t(`kind.${card.kind}`) }}</span>
          </p>
          <h2 class="panel__title">{{ card.title }}</h2>
          <p class="panel__sub facts">
            <span>{{
              card.endYear ? `${card.year}–${card.endYear}` : card.year
            }}</span>
            <span v-if="card.altTitle">{{ card.altTitle }}</span>
          </p>
          <span v-if="card.gold" class="gold-badge"
            ><Icon name="medal" />{{ t("gold.label") }}</span
          >
        </div>
      </header>

      <p v-if="detail?.goldReason" class="panel__why">
        <strong>{{ t("gold.why") }}</strong>
        {{ detail.goldReason }}
      </p>

      <p class="panel__synopsis">{{ card.synopsis }}</p>

      <div class="panel__actions">
        <button
          v-if="detail?.trailer"
          type="button"
          class="btn btn--gold"
          @click="openTrailer"
        >
          <Icon name="play" />{{ t("title.trailer") }}
        </button>
        <NuxtLinkLocale :to="`/films/${card.id}`" class="btn btn--ghost">
          {{ t("title.details") }}<Icon name="arrow-right" />
        </NuxtLinkLocale>
      </div>

      <section class="panel__section">
        <div class="panel__section-head">
          <h3>{{ t("title.journey") }}</h3>
          <button
            v-if="stops.length > 1"
            type="button"
            class="chip"
            :aria-pressed="touring"
            @click="$emit('tour')"
          >
            <Icon :name="touring ? 'pause' : 'route'" />{{
              t("title.playJourney")
            }}
          </button>
        </div>
        <ol class="stops">
          <li
            v-for="(stop, index) in stops"
            :key="`${stop.place}-${index}`"
            class="stop"
            :class="{
              'is-active': index === activeStop,
              'is-primary': stop.primary,
            }"
          >
            <button
              type="button"
              class="stop__btn"
              :aria-expanded="index === activeStop"
              @click="$emit('stop', index)"
            >
              <span class="stop__num mono">{{ index + 1 }}</span>
              <span class="stop__text">
                <span class="stop__name">{{ stop.name }}</span>
                <span class="stop__meta facts">
                  <span>{{ formatDate(stop.date, locale) }}</span>
                  <span>{{ t(`stopKind.${stop.kind}`) }}</span>
                </span>
              </span>
            </button>
            <div
              v-if="index === activeStop && detailStop(index)"
              class="stop__story"
            >
              <p>{{ detailStop(index)!.story }}</p>
              <p v-if="detailStop(index)!.history" class="stop__history">
                <strong>{{ t("title.history") }}</strong>
                {{ detailStop(index)!.history }}
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section v-if="scenes.length || shorts.length" class="panel__section">
        <h3>{{ heading }}</h3>
        <ul v-if="scenes.length" class="panel__scenes">
          <li v-for="scene in scenes" :key="scene.id">
            <button
              v-if="scene.playable"
              type="button"
              class="panel__scene"
              @click="$emit('watch', scene.id)"
            >
              <SceneArt :scene="scene" sizes="340px" />
              <span><Icon name="play" />{{ scene.title }}</span>
            </button>
            <NuxtLinkLocale
              v-else
              :to="`/events/${scene.id}`"
              class="panel__scene"
            >
              <SceneArt :scene="scene" sizes="340px" />
              <span><Icon name="arrow-right" />{{ scene.title }}</span>
            </NuxtLinkLocale>
          </li>
        </ul>
        <SceneLinks v-if="shorts.length" :event="card.id" :limit="2" />
      </section>

      <section v-if="detail?.history?.length" class="panel__section">
        <h3>{{ t("title.context") }}</h3>
        <p class="panel__history">{{ detail.history[0] }}</p>
        <NuxtLinkLocale :to="`/films/${card.id}`" class="panel__more">
          {{ t("common.more") }}<Icon name="arrow-right" />
        </NuxtLinkLocale>
      </section>

      <section class="panel__section">
        <h3>{{ t("title.watch") }}</h3>
        <TitleWatchProviders
          :id="card.id"
          :title="detail?.originalTitle ?? card.altTitle ?? card.title"
          :available="detail?.streaming"
        />
      </section>
    </div>

    <TitleTrailerDialog
      v-if="detail?.trailer"
      ref="trailer"
      :video-key="detail.trailer"
      :label="`${t('title.trailer')}: ${card.title}`"
    />
  </article>
</template>

<script setup lang="ts">
import type { StopCard, TitleCard, TitleDetail } from "~~/types/view";
import { formatDate } from "~~/shared/utils/time";
import { TMDB_IMAGE } from "~/utils/seo";
import type { SetPieceId } from "~/globe/setpieces/catalog";

const props = defineProps<{
  card: TitleCard;
  detail: TitleDetail | null;
  activeStop: number | null;
  touring: boolean;
}>();

const emit = defineEmits<{
  close: [];
  stop: [index: number];
  tour: [];
  watch: [id: SetPieceId];
}>();

const { t, locale } = useI18n();
const sound = useSound();
const trailer = ref<{ show: () => void }>();

const panel = ref<HTMLElement>();
const { tall, dragging, handle } = useSwipePanel(panel, () => emit("close"));
const { scenesOfStops } = useScenes();
const { shortsAbout } = useShorts();
const scenes = computed(() => scenesOfStops(props.card.stops));
const shorts = computed(() => shortsAbout([props.card.id], 2));
const heading = computed(() => {
  if (!scenes.value.length) return t("shorts.about");
  const all = scenes.value.every((scene) => scene.playable);
  return t(all ? "scenes.here" : "scenes.hereStory");
});

const stops = computed<StopCard[]>(
  () => props.detail?.journey ?? props.card.stops
);

function detailStop(index: number) {
  return props.detail?.journey[index];
}

function openTrailer() {
  sound.play("click");
  trailer.value?.show();
}
</script>

<style lang="scss" scoped>
.panel {
  @include panel(1);
  --tint: #2b3120;
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;

  &--ww1 {
    --tint: #3d3325;
  }

  &--interwar {
    --tint: #3a2522;
  }

  &--gold {
    border-color: rgb(216 174 82 / 0.45);
  }

  @include motion {
    animation: panel-in 0.55s $ease-out both;
  }
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateX(28px);
  }
}

.panel__media {
  position: relative;
  flex: none;
  height: 120px;
  overflow: hidden;
  background: radial-gradient(120% 120% at 20% 0%, var(--tint), #0d0e0a);

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(
      to bottom,
      rgb(11 12 9 / 0.1),
      rgb(14 15 11 / 0.95)
    );
  }
}

.panel__backdrop {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.panel__watermark {
  position: absolute;
  left: -8px;
  bottom: -18px;
  font-family: var(--font-stencil);
  font-size: 5.4rem;
  font-weight: 800;
  line-height: 0.85;
  text-transform: uppercase;
  white-space: nowrap;
  color: rgb(236 230 214 / 0.07);
}

.panel__close {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 2;
  width: 38px;
  min-height: 38px;
  @include tap;
  background: rgb(11 12 9 / 0.7);
}

.panel__scroll {
  flex: 1;
  min-height: 0;
  margin-top: -64px;
  position: relative;
  z-index: 1;
  padding: 0 18px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.panel__head {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: 14px;
  align-items: end;
}

.panel__poster {
  width: 96px;
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.6);
}

.panel__heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;

  .eyebrow {
    color: var(--gold);
  }
}

.panel__title {
  @include display(clamp(1.6rem, 2.4vw, 2.1rem));
  overflow-wrap: anywhere;
}

.panel__sub {
  font-size: 0.86rem;
  color: var(--muted);
}

.panel__why {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  border: 1px solid rgb(216 174 82 / 0.4);
  background: linear-gradient(
    135deg,
    rgb(216 174 82 / 0.14),
    rgb(216 174 82 / 0.03)
  );
  font-size: 0.86rem;
  line-height: 1.5;

  strong {
    display: block;
    margin-bottom: 2px;
    font-family: var(--font-mono);
    font-size: 0.66rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--gold);
  }
}

.panel__synopsis {
  margin-top: 14px;
  font-size: 0.92rem;
  line-height: 1.6;
  color: var(--text);
}

.panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;

  .btn {
    min-height: 40px;
    @include tap;
    font-size: 0.92rem;
  }
}

.panel__section {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid var(--line);

  h3 {
    @include eyebrow;
    color: var(--text);
    margin-bottom: 12px;
  }
}

.panel__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;

  h3 {
    margin: 0;
  }
}

.stops {
  list-style: none;
  position: relative;

  &::before {
    content: "";
    position: absolute;
    left: 13px;
    top: 14px;
    bottom: 14px;
    border-left: 1.5px dashed rgb(243 215 142 / 0.35);
  }
}

.stop {
  position: relative;
}

.stop__btn {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 6px 4px 6px 0;
  text-align: left;
  border-radius: 8px;

  &:hover .stop__name {
    color: var(--gold-2);
  }
}

.stop__num {
  flex: none;
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  border: 1.5px solid var(--gold);
  background: var(--bg);
  font-size: 0.72rem;
  color: var(--gold);
  transition:
    background-color 0.2s $ease-out,
    color 0.2s $ease-out;

  .is-active & {
    background: var(--gold);
    color: #17130a;
  }
}

.stop__text {
  display: flex;
  flex-direction: column;
  padding-top: 2px;
}

.stop__name {
  font-weight: 600;
  line-height: 1.3;
  transition: color 0.2s $ease-out;
}

.stop__meta {
  font-size: 0.8rem;
  color: var(--muted);
}

.stop__story {
  margin: 4px 0 10px 39px;
  font-size: 0.86rem;
  line-height: 1.55;
  color: var(--muted);

  @include motion {
    animation: story-in 0.4s $ease-out both;
  }
}

@keyframes story-in {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
}

.stop__history {
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid rgb(224 69 47 / 0.3);
  border-radius: var(--radius-sm);
  background: rgb(224 69 47 / 0.07);

  strong {
    display: block;
    font-family: var(--font-mono);
    font-size: 0.62rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--red-2);
  }
}

.panel__history {
  font-size: 0.88rem;
  line-height: 1.6;
  color: var(--muted);
}

.panel__more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  font-weight: 600;
  color: var(--gold);

  svg {
    width: 14px;
    height: 14px;
  }
}

.panel__kind {
  font-size: 0.86rem;
  color: var(--gold-2);
}

.panel__scenes {
  display: grid;
  gap: 10px;
  list-style: none;
}

.panel__scene {
  position: relative;
  display: block;
  width: 100%;
  overflow: hidden;
  border-radius: 12px;
  text-align: left;

  > span {
    position: absolute;
    inset: auto 0 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 34px 14px 12px;
    background: linear-gradient(transparent, rgb(8 9 7 / 0.9));
    font-family: var(--font-display);
    font-size: 1.2rem;
    font-weight: 800;
    line-height: 1;
    color: var(--paper);
  }

  svg {
    flex: none;
    width: 30px;
    height: 30px;
    padding: 8px;
    border-radius: 50%;
    background: var(--gold);
    color: #17130a;
  }
}

@include down($bp-md) {
  .panel {
    transition:
      transform 0.4s $ease-out,
      height 0.4s $ease-out;

    &.is-tall {
      height: calc(100dvh - var(--header-h) - 12px);
    }

    &.is-dragging {
      transition: none;
    }
  }

  .panel__media {
    touch-action: none;

    &::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 9px;
      width: 44px;
      height: 4px;
      translate: -50% 0;
      border-radius: 4px;
      background: rgb(236 230 214 / 0.6);
    }
  }
}
</style>
