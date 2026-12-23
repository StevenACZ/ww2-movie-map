<template>
  <ul ref="root" class="eras">
    <li v-for="era in ERAS" :key="era">
      <NuxtLinkLocale :to="`/era/${era}`" class="era" :class="`era--${era}`">
        <img
          class="era__img"
          :src="near ? ERA_IMAGES[era] : undefined"
          alt=""
          width="720"
          height="405"
          :loading="eager ? 'eager' : 'lazy'"
          :fetchpriority="eager ? 'high' : undefined"
          decoding="async"
        />
        <HeldImage
          v-if="held"
          :src="ERA_IMAGES[era]"
          look="z-index:-2;filter:grayscale(1) sepia(.25) brightness(.85)"
        />
        <span class="era__body">
          <component :is="heading ? 'h3' : 'span'" class="era__name">{{
            t(`era.${era}`)
          }}</component>
          <span class="era__meta">
            <span>{{ t(`era.years.${era}`) }}</span>
            <span>{{ t("films.count", { n: counts[era] }) }}</span>
          </span>
        </span>
        <span class="era__arrow" aria-hidden="true">
          <Icon name="arrow-right" />
        </span>
      </NuxtLinkLocale>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { Era } from "~~/types/data";

const ERAS: Era[] = ["ww1", "interwar", "ww2"];
const ERA_IMAGES: Record<Era, string> = {
  ww1: "/img/events/battle-of-the-somme.webp",
  interwar: "/img/events/wall-street-crash.webp",
  ww2: "/img/events/d-day.webp",
};

defineProps<{
  counts: Record<Era, number>;
  heading?: boolean;
  eager?: boolean;
}>();
const { t } = useI18n();
const root = ref<HTMLElement>();
const { near, held } = useNearImage(root);
</script>

<style lang="scss" scoped>
.eras {
  list-style: none;
  display: grid;
  gap: 12px;

  @include up($bp-sm) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.era {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  min-height: 168px;
  padding: 18px;
  border-radius: var(--radius);
  background: var(--surface);
  overflow: hidden;
  isolation: isolate;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(
      180deg,
      rgb(14 15 11 / 0.1) 0%,
      rgb(14 15 11 / 0.5) 45%,
      rgb(14 15 11 / 0.94) 100%
    );
  }

  @include up($bp-md) {
    min-height: 240px;
    padding: 22px;
  }
}

.era__img {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: grayscale(1) sepia(0.25) contrast(1.05) brightness(0.85);
  transition: transform 0.6s $ease-out;

  .era:hover &,
  .era:focus-visible & {
    transform: scale(1.05);
  }
}

.era__body {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.era__name {
  font-family: var(--font-display);
  font-size: clamp(1.7rem, 2.6vw, 2.3rem);
  font-weight: 800;
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.era__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  font-size: 0.9rem;
  color: var(--muted);

  span:first-child {
    color: var(--gold-2);
  }
}

.era__arrow {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgb(236 230 214 / 0.12);
  transition:
    transform 0.3s $ease-out,
    background-color 0.3s $ease-out,
    color 0.3s $ease-out;

  svg {
    width: 18px;
    height: 18px;
  }

  .era:hover &,
  .era:focus-visible & {
    transform: translateX(4px);
    background: var(--gold);
    color: #17130a;
  }
}
</style>
