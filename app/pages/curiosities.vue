<template>
  <div class="cur">
    <header class="cur__hero container">
      <h1 class="cur__h1 stencil">{{ t("shorts.h1") }}</h1>
      <p class="cur__intro">{{ t("shorts.intro", { n: shorts.length }) }}</p>
      <div class="cur__eras" role="group" :aria-label="t('shorts.filter')">
        <button
          v-for="key in options"
          :key="key"
          type="button"
          class="chip"
          :aria-pressed="era === key"
          @click="pick(key)"
        >
          {{ t(`era.${key}`) }}
        </button>
      </div>
    </header>

    <ul class="cur__grid container">
      <li
        v-for="(short, index) in shorts"
        v-show="era === 'all' || short.topics.includes(era)"
        :key="short.id"
      >
        <ShortCard :short="short" :level="2" :eager="index < 4">
          <p v-if="links.get(short.id)?.length" class="cur__links">
            <NuxtLinkLocale
              v-for="link in links.get(short.id)"
              :key="link.to"
              :to="link.to"
              >{{ link.label }}</NuxtLinkLocale
            >
          </p>
        </ShortCard>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { Era, Locale } from "~~/types/data";

type Filter = "all" | Era;

const { t, locale } = useI18n();
const { shorts } = useShorts();
const { sceneOfEvent } = useScenes();
const { data } = await useIndexData();

const era = ref<Filter>("all");
const options = computed<Filter[]>(() => [
  "all",
  ...(["ww1", "interwar", "ww2"] as const).filter((key) =>
    shorts.value.some((short) => short.topics.includes(key))
  ),
]);

function pick(value: Filter) {
  era.value = value;
}

const links = computed(() => {
  const titles = new Map(data.value?.titles.map((item) => [item.id, item]));
  const events = new Map(data.value?.events.map((item) => [item.id, item]));
  return new Map(
    shorts.value.map((short) => {
      const list: { to: string; label: string }[] = [];
      for (const topic of short.topics) {
        const scene = sceneOfEvent(topic);
        const event = events.get(topic);
        const title = titles.get(topic);
        if (scene) list.push({ to: `/events/${scene.id}`, label: scene.title });
        else if (event)
          list.push({ to: `/timeline#${event.id}`, label: event.title });
        else if (title)
          list.push({ to: `/films/${title.id}`, label: title.title });
      }
      return [short.id, list.slice(0, 2)] as const;
    })
  );
});

usePageSeo(() => {
  const current = locale.value as Locale;
  const description = t("shorts.description", { n: shorts.value.length });
  return {
    path: "/curiosities",
    title: t("shorts.title"),
    description,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: t("shorts.title"),
        description,
        url: absoluteUrl("/curiosities", current),
        inLanguage: current,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: shorts.value.length,
          itemListElement: shorts.value.map((short, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: short.title,
            url: shortUrl(short.youtubeId),
          })),
        },
      },
      breadcrumbGraph(current, [
        { name: t("nav.map"), path: "/" },
        { name: t("shorts.nav"), path: "/curiosities" },
      ]),
    ],
  };
});
</script>

<style lang="scss" scoped>
.cur {
  padding-bottom: clamp(64px, 9vw, 128px);
}

.cur__hero {
  padding-block: clamp(32px, 6vw, 80px) clamp(28px, 4vw, 48px);
}

.cur__h1 {
  font-size: clamp(3.2rem, 11vw, 8.4rem);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.cur__intro {
  max-width: 48ch;
  margin-top: 18px;
  font-size: clamp(1.05rem, 1.5vw, 1.25rem);
  color: var(--muted);
}

.cur__eras {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 24px;

  .chip {
    min-height: 44px;
    padding-inline: 1.2em;
  }
}

.cur__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 16px;
  list-style: none;

  @include up($bp-sm) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 40px 24px;
  }

  @include up($bp-lg) {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.cur__links {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    @include tap;
    font-size: 0.88rem;
    color: var(--muted);
    text-decoration: underline;
    text-decoration-color: var(--line-strong);
    text-underline-offset: 4px;

    @media (pointer: coarse) {
      min-height: 44px;
    }

    &:hover {
      color: var(--gold-2);
    }
  }
}
</style>
