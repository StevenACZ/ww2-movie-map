<template>
  <div class="films">
    <header class="hero container">
      <p class="hero__eyebrow eyebrow">
        <span class="hero__dot" aria-hidden="true" />{{
          t("filmsPage.eyebrow", { n: count })
        }}
      </p>
      <h1 class="hero__title">{{ t("films.h1") }}</h1>
      <p class="hero__intro">{{ t("films.intro", { count }) }}</p>
      <HomeEraCards class="hero__eras" :counts="eraCounts" eager />
    </header>

    <CollectionGold v-if="gold.length" :titles="gold" />

    <CollectionBrowser :titles="titles" />
  </div>
</template>

<script setup lang="ts">
import type { Era, Locale } from "~~/types/data";

const { t, locale } = useI18n();
const { data } = await useIndexData();

const titles = computed(() => data.value?.titles ?? []);
const count = computed(() => titles.value.length);
const eraCounts = computed(() => {
  const counts: Record<Era, number> = { ww1: 0, interwar: 0, ww2: 0 };
  for (const title of titles.value) counts[title.era] += 1;
  return counts;
});
const gold = computed(() => titles.value.filter((title) => title.gold));

usePageSeo(() => {
  const current = locale.value as Locale;
  const description = t("films.intro", { count: count.value });
  return {
    path: "/films",
    title: t("films.title"),
    description,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: t("films.title"),
        description,
        url: absoluteUrl("/films", current),
        inLanguage: current,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: titles.value.length,
          itemListElement: titles.value.map((title, index) => ({
            "@type": "ListItem",
            position: index + 1,
            url: absoluteUrl(`/films/${title.id}`, current),
            name: title.title,
          })),
        },
      },
      breadcrumbGraph(current, [
        { name: t("nav.map"), path: "/" },
        { name: t("nav.films"), path: "/films" },
      ]),
    ],
  };
});
</script>

<style lang="scss" scoped>
.hero {
  position: relative;
  padding-block: clamp(48px, 10vw, 120px) clamp(40px, 7vw, 80px);
}

.hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 0.7em;
}

.hero__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--red-2);
  box-shadow: 0 0 0 4px rgb(227 89 63 / 0.18);
}

.hero__title {
  margin-top: 18px;
  font-family: var(--font-stencil);
  font-size: clamp(3.6rem, 15vw, 11rem);
  font-weight: 800;
  line-height: var(--lh-display);
  text-transform: uppercase;
  background: linear-gradient(
    180deg,
    var(--paper) 30%,
    rgb(233 225 201 / 0.55)
  );
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;

  @include motion {
    animation: hero-in 0.9s $ease-out both;
  }
}

.hero__intro {
  margin-top: clamp(18px, 3vw, 28px);
  max-width: 58ch;
  font-size: clamp(1rem, 1.6vw, 1.15rem);
  color: var(--muted);

  @include motion {
    animation: hero-in 0.9s 0.12s $ease-out both;
  }
}

.hero__eras {
  margin-top: clamp(28px, 4vw, 44px);

  @include motion {
    animation: hero-in 0.9s 0.24s $ease-out both;
  }
}

@keyframes hero-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}
</style>
