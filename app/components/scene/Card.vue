<template>
  <article
    class="scene"
    :class="{ 'scene--wide': wide }"
    @pointerenter="hover = $event.pointerType === 'mouse'"
    @pointerleave="hover = false"
    @focusin="hover = true"
    @focusout="hover = false"
  >
    <div ref="media" class="scene__media">
      <SceneArt
        :scene="scene"
        :live="hover"
        :auto="auto"
        :eager="eager"
        :sizes="
          sizes ??
          (wide
            ? '(min-width: 900px) 1320px, 92vw'
            : '(min-width: 900px) 420px, 92vw')
        "
      />
      <span v-if="scene.playable" class="scene__time mono">{{
        duration(scene.duration)
      }}</span>
    </div>
    <div class="scene__body">
      <p class="scene__meta">
        <time :datetime="scene.date">{{ formatDate(scene.date, locale) }}</time>
        <span>{{ scene.place }}</span>
      </p>
      <component :is="`h${level}`" class="scene__title">
        <NuxtLinkLocale
          :to="`/events/${scene.id}`"
          class="scene__link"
          @click="morphFrom(media, 'scene')"
          >{{ scene.title }}</NuxtLinkLocale
        >
      </component>
      <p class="scene__teaser">{{ scene.teaser }}</p>
      <NuxtLinkLocale
        v-if="scene.playable"
        :to="{ path: '/', query: { event: scene.id } }"
        class="btn btn--gold scene__play"
        :aria-label="t('scenes.playTitle', { title: scene.title })"
      >
        <Icon name="play" />{{ t("scenes.play") }}
      </NuxtLinkLocale>
      <NuxtLinkLocale
        v-else
        :to="`/events/${scene.id}`"
        class="btn scene__play"
        :aria-label="`${t('scenes.story')}: ${scene.title}`"
        @click="morphFrom(media, 'scene')"
      >
        {{ t("scenes.story") }}<Icon name="arrow-right" />
      </NuxtLinkLocale>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { Scene } from "~/composables/useScenes";

withDefaults(
  defineProps<{
    scene: Scene;
    level?: 2 | 3;
    wide?: boolean;
    auto?: boolean;
    eager?: boolean;
    sizes?: string;
  }>(),
  { level: 3, sizes: undefined }
);

const { t, locale } = useI18n();
const { duration } = useScenes();
const hover = ref(false);
const media = ref<HTMLElement>();
</script>

<style lang="scss" scoped>
.scene {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: var(--radius);
  background: var(--surface);
  overflow: hidden;
  transition: transform 0.45s $ease-out;

  @media (hover: hover) {
    &:hover {
      transform: translateY(-4px);
    }
  }
}

.scene__media {
  position: relative;
}

.scene__time {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgb(11 12 9 / 0.82);
  font-size: 0.78rem;
  color: var(--paper);
}

.scene__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 18px 20px 20px;
}

.scene__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  font-size: 0.86rem;
  color: var(--muted);

  time {
    color: var(--gold-2);
  }
}

.scene__title {
  font-size: clamp(1.6rem, 2.4vw, 2rem);
  text-transform: uppercase;
}

.scene__link {
  &::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  &:focus-visible {
    outline: none;

    &::after {
      @include focus-ring;
      outline-offset: -3px;
      border-radius: var(--radius);
    }
  }
}

.scene__teaser {
  margin-bottom: 8px;
  color: var(--muted);
}

.scene__play {
  position: relative;
  z-index: 1;
  margin-top: auto;
}

.scene--wide {
  @include up($bp-md) {
    width: 100%;
    aspect-ratio: 21 / 9;
    min-height: 440px;
    justify-content: flex-end;
    isolation: isolate;

    .scene__media {
      position: absolute;
      inset: 0;
      z-index: -1;

      &::after {
        content: "";
        position: absolute;
        inset: 0;
        background:
          linear-gradient(to top, rgb(8 9 7 / 0.88), transparent 62%),
          linear-gradient(to right, rgb(8 9 7 / 0.62), transparent 58%);
      }

      :deep(.art) {
        width: 100%;
        height: 100%;
        aspect-ratio: auto;
      }

      :deep(.art__frame) {
        object-position: 50% 22%;
      }
    }

    .scene__time {
      z-index: 1;
      top: 18px;
      right: 18px;
      bottom: auto;
    }

    .scene__body {
      flex: none;
      max-width: 560px;
      padding: 36px 40px 40px;
    }

    .scene__meta,
    .scene__teaser {
      font-size: 1.05rem;
      color: var(--text);
    }

    .scene__title {
      font-size: clamp(2.8rem, 5.4vw, 4.8rem);
    }

    .scene__play {
      margin-top: 4px;
    }
  }
}
</style>
