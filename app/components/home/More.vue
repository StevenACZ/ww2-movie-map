<template>
  <div ref="root" class="more">
    <section class="more__block container" aria-labelledby="more-scenes">
      <header class="more__head">
        <h2 id="more-scenes" class="more__title">{{ t("scenes.h1") }}</h2>
        <div class="more__tools">
          <NuxtLinkLocale to="/events" class="more__all">
            {{ t("home.allScenes", { n: scenes.length })
            }}<Icon name="arrow-right" />
          </NuxtLinkLocale>
          <RailNav :rail="rail" />
        </div>
        <p class="more__intro">{{ t("home.scenesIntro") }}</p>
      </header>
      <ul ref="rail" class="more__scenes" data-lenis-prevent-horizontal>
        <li v-for="scene in playableFirst" :key="scene.id">
          <SceneCard :scene="scene" sizes="(min-width: 475px) 380px, 80vw" />
        </li>
      </ul>
    </section>

    <section class="more__block container" aria-labelledby="more-eras">
      <header class="more__head">
        <h2 id="more-eras" class="more__title">{{ t("home.eras") }}</h2>
        <NuxtLinkLocale to="/timeline" class="more__all">
          {{ t("home.timeline") }}<Icon name="arrow-right" />
        </NuxtLinkLocale>
      </header>
      <HomeEraCards :counts="home.eras" heading />
    </section>

    <CollectionGold class="more__gold" :titles="home.gold" />

    <section class="more__block container" aria-labelledby="more-places">
      <header class="more__head">
        <h2 id="more-places" class="more__title">{{ t("home.places") }}</h2>
        <NuxtLinkLocale to="/places" class="more__all">
          {{ t("home.allPlaces", { n: placeCount })
          }}<Icon name="arrow-right" />
        </NuxtLinkLocale>
      </header>
      <ul class="more__places">
        <li v-for="place in home.places" :key="place.id">
          <PlaceCard :place="place" />
        </li>
      </ul>
    </section>

    <ShortRail :shorts="latest" :title="t('shorts.h1')" />
  </div>
</template>

<script setup lang="ts">
import type { HomePayload } from "~~/types/scenes";

defineProps<{ home: HomePayload }>();

const { t } = useI18n();
const { scenes, playableFirst } = useScenes();
const { shorts } = useShorts();
const { placeCount } = useRuntimeConfig().public;
const rail = ref<HTMLElement>();
const root = ref<HTMLElement>();
provideNearImages(root);
const latest = computed(() => shorts.value.slice(0, 8));
</script>

<style lang="scss" scoped>
.more {
  position: relative;
  padding-bottom: clamp(56px, 8vw, 112px);
  background: var(--bg);
}

.more__block {
  padding-block: clamp(48px, 7vw, 96px) 0;
}

.more__gold {
  margin-top: clamp(48px, 7vw, 96px);
}

.more__head {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: clamp(20px, 3vw, 36px);
}

.more__title {
  font-size: clamp(2.2rem, 6vw, 3.8rem);
  text-transform: uppercase;
  color: var(--paper);
}

.more__tools {
  display: flex;
  align-items: center;
  gap: 24px;
}

.more__intro {
  flex-basis: 100%;
  padding-right: max(0px, calc(100% - 62ch));
  color: var(--muted);
}

.more__all {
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

.more__scenes {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: min(80vw, 380px);
  gap: 16px;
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

.more__places {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  list-style: none;

  @include up($bp-lg) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
