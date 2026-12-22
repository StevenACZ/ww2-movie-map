<template>
  <div class="events">
    <header class="events__hero container">
      <h1 class="events__h1 stencil">{{ t("scenes.h1") }}</h1>
      <p class="events__intro">
        {{ t("scenes.intro", { n: playable.length }) }}
      </p>
    </header>

    <div class="container events__lead">
      <SceneCard v-if="lead" :scene="lead" :level="2" wide auto eager />
    </div>

    <ol class="events__grid container">
      <li v-for="scene in rest" :key="scene.id" class="reveal">
        <SceneCard :scene="scene" :level="2" auto />
      </li>
    </ol>

    <SceneAnswers v-if="help" :answers="help.answers" :updated="help.updated" />

    <ShortRail :shorts="related" />
  </div>
</template>

<script setup lang="ts">
import type { Locale } from "~~/types/data";
import type { AnswersPayload } from "~~/types/scenes";

const LEAD = "hiroshima";
const DESCRIPTION_MAX = 160;

const { t, locale } = useI18n();
const { scenes, playable, playableFirst } = useScenes();
const { shortsAbout } = useShorts();

const lead = computed(
  () =>
    playable.value.find((scene) => scene.id === LEAD) ?? playableFirst.value[0]
);
const rest = computed(() =>
  playableFirst.value.filter((scene) => scene.id !== lead.value?.id)
);
const related = computed(() =>
  shortsAbout(
    scenes.value.map((scene) => scene.event),
    8
  )
);

const { data: help } = await useFetch<AnswersPayload>(
  () => `/api/answers/${locale.value}`,
  { key: `answers-${locale.value}` }
);

function describe(current: Locale) {
  const names = [...playable.value]
    .sort((a, b) => Number(b.era === "ww2") - Number(a.era === "ww2"))
    .map((scene) => scene.name);
  const list = new Intl.ListFormat(current);
  let text = "";
  for (let shown = names.length; shown > 0; shown--) {
    const left = names.length - shown;
    text = t("scenes.description", {
      names: list.format([
        ...names.slice(0, shown),
        ...(left ? [t("scenes.andMore", { n: left })] : []),
      ]),
    });
    if (text.length <= DESCRIPTION_MAX) break;
  }
  return text;
}

usePageSeo(() => {
  const current = locale.value as Locale;
  const description = describe(current);
  return {
    path: "/events",
    title: t("scenes.title"),
    description,
    ...(lead.value ? socialImage(lead.value) : {}),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: t("scenes.title"),
        description,
        url: absoluteUrl("/events", current),
        inLanguage: current,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: scenes.value.length,
          itemListElement: scenes.value.map((scene, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: scene.playable
              ? sceneResource(scene, current, t("scenes.resource"))
              : {
                  "@type": "WebPage",
                  name: scene.title,
                  description: scene.teaser,
                  url: absoluteUrl(`/events/${scene.id}`, current),
                },
          })),
        },
      },
      ...(help.value
        ? [
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              url: absoluteUrl("/events", current),
              inLanguage: current,
              dateModified: help.value.updated,
              mainEntity: help.value.answers.map(({ q, a }) => ({
                "@type": "Question",
                name: q,
                acceptedAnswer: { "@type": "Answer", text: a },
              })),
            },
          ]
        : []),
      breadcrumbGraph(current, [
        { name: t("nav.map"), path: "/" },
        { name: t("nav.events"), path: "/events" },
      ]),
    ],
  };
});
</script>

<style lang="scss" scoped>
.events {
  padding-bottom: clamp(64px, 9vw, 128px);
}

.events__hero {
  padding-block: clamp(32px, 6vw, 80px) clamp(24px, 3vw, 40px);
}

.events__h1 {
  font-size: clamp(3.4rem, 12vw, 9rem);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.events__intro {
  max-width: 46ch;
  margin-top: 18px;
  font-size: clamp(1.05rem, 1.5vw, 1.25rem);
  color: var(--muted);
}

.events__lead {
  margin-bottom: 24px;
}

.events__grid {
  display: grid;
  gap: 24px;
  list-style: none;

  @include up($bp-sm) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @include up($bp-lg) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
