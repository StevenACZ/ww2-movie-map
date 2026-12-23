<template>
  <article class="short">
    <div ref="media" class="short__media">
      <img
        :src="near ? short.cover : undefined"
        alt=""
        width="405"
        height="720"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
      />
      <HeldImage v-if="held" :src="short.cover" />
      <span class="short__play" aria-hidden="true"><Icon name="play" /></span>
    </div>
    <div class="short__body">
      <component :is="`h${level}`" class="short__title">
        <a
          :href="shortUrl(short.youtubeId)"
          target="_blank"
          rel="noopener"
          class="short__link"
          >{{ short.title
          }}<span class="visually-hidden">
            {{ t("shorts.watch") }} {{ t("common.external") }}</span
          ></a
        >
      </component>
      <p class="short__hook">{{ short.hook }}</p>
      <p class="short__cta" aria-hidden="true">
        {{ t("shorts.watch") }}<Icon name="external" />
      </p>
      <p v-if="short.lang !== locale" class="short__lang">
        {{
          t(short.dubs?.includes(locale) ? "shorts.dubbed" : "shorts.language")
        }}
      </p>
      <slot />
    </div>
  </article>
</template>

<script setup lang="ts">
import type { Short } from "~~/types/scenes";

withDefaults(
  defineProps<{ short: Short; level?: 2 | 3 | 4; eager?: boolean }>(),
  { level: 3 }
);

const { t, locale } = useI18n();
const media = ref<HTMLElement>();
const { near, held } = useNearImage(media);
</script>

<style lang="scss" scoped>
.short {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.short__media {
  position: relative;
  aspect-ratio: 9 / 16;
  overflow: hidden;
  border-radius: var(--radius);
  background: var(--surface-2);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.7s $ease-out;

    @media (hover: hover) {
      .short:hover & {
        transform: scale(1.04);
      }
    }
  }
}

.short__play {
  position: absolute;
  left: 50%;
  top: 50%;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  translate: -50% -50%;
  border-radius: 50%;
  background: rgb(11 12 9 / 0.72);
  color: var(--gold-2);
  transition:
    transform 0.35s $ease-spring,
    background-color 0.2s $ease-out;

  svg {
    width: 22px;
    height: 22px;
  }

  .short:hover &,
  .short:focus-within & {
    transform: scale(1.1);
    background: var(--gold);
    color: #17130a;
  }
}

.short__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  padding-top: 14px;
}

.short__title {
  font-size: 1.36rem;
  line-height: 1.16;
}

.short__link {
  &::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  &:focus-visible {
    outline: none;

    &::after {
      @include focus-ring;
      border-radius: var(--radius);
    }
  }
}

.short__hook {
  font-size: 0.94rem;
  line-height: 1.5;
  color: var(--muted);
}

.short__cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-weight: 600;
  color: var(--gold);

  svg {
    width: 14px;
    height: 14px;
  }
}

.short__lang {
  font-size: 0.82rem;
  color: var(--faint);
}
</style>
