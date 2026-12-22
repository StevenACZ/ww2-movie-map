<template>
  <section
    v-if="shorts.length"
    class="rail container"
    :aria-labelledby="headingId"
  >
    <header class="rail__head">
      <h2 :id="headingId" class="rail__title">
        {{ title ?? t("shorts.about") }}
      </h2>
      <div class="rail__tools">
        <NuxtLinkLocale to="/curiosities" class="rail__more">
          {{ t("shorts.more") }}<Icon name="arrow-right" />
        </NuxtLinkLocale>
        <RailNav :rail="list" />
      </div>
    </header>
    <ul ref="list" class="rail__list" data-lenis-prevent-horizontal>
      <li v-for="short in shorts" :key="short.id">
        <ShortCard :short="short" />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { Short } from "~~/types/scenes";

defineProps<{ shorts: Short[]; title?: string }>();

const { t } = useI18n();
const headingId = useId();
const list = ref<HTMLElement>();
</script>

<style lang="scss" scoped>
.rail {
  padding-block: clamp(48px, 7vw, 96px) 0;
}

.rail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: clamp(20px, 3vw, 36px);
}

.rail__title {
  font-size: clamp(2rem, 5vw, 3.4rem);
  text-transform: uppercase;
  color: var(--paper);
}

.rail__tools {
  display: flex;
  align-items: center;
  gap: 24px;
}

.rail__more {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-weight: 600;
  color: var(--gold);

  svg {
    width: 16px;
    height: 16px;
    transition: transform 0.3s $ease-out;
  }

  &:hover svg {
    transform: translateX(4px);
  }
}

.rail__list {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: min(64vw, 240px);
  gap: 20px;
  margin-inline: calc(var(--gutter) * -1);
  padding: 4px var(--gutter) 12px;
  list-style: none;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x proximity;
  scroll-padding-inline: var(--gutter);
  scrollbar-width: none;

  @include rail-edges;

  > li {
    scroll-snap-align: start;
  }
}
</style>
