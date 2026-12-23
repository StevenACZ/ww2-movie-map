<template>
  <article v-if="scene" class="event">
    <header class="hero">
      <div class="hero__art" data-morph="scene">
        <SceneArt :scene="scene" :alt="scene.title" auto eager sizes="100vw" />
      </div>
      <div class="hero__copy container">
        <NuxtLinkLocale to="/events" class="hero__back">
          <Icon name="arrow-left" />{{ t("scenes.back") }}
        </NuxtLinkLocale>
        <h1 class="hero__title stencil">{{ scene.title }}</h1>
        <p class="hero__teaser">{{ scene.teaser }}</p>
        <dl class="hero__facts">
          <div>
            <dt>{{ t("scenes.date") }}</dt>
            <dd>
              <time :datetime="scene.date">{{
                formatDate(scene.date, locale)
              }}</time>
            </dd>
          </div>
          <div v-if="scene.clock">
            <dt>{{ t("scenes.time") }}</dt>
            <dd>{{ scene.clock }}</dd>
          </div>
          <div>
            <dt>{{ t("scenes.place") }}</dt>
            <dd>{{ scene.place }}</dd>
          </div>
          <div v-if="scene.playable">
            <dt>{{ t("scenes.duration") }}</dt>
            <dd>{{ duration(scene.duration) }}</dd>
          </div>
        </dl>
        <NuxtLinkLocale
          v-if="scene.playable"
          :to="playLink"
          class="btn btn--gold hero__play"
        >
          <Icon name="play" />{{ t("scenes.play") }}
        </NuxtLinkLocale>
        <a v-else href="#minute-title" class="btn btn--gold hero__play">
          {{ t("scenes.minute") }}<Icon name="arrow-down" />
        </a>
      </div>
    </header>

    <section
      v-if="detail?.event"
      class="block container story"
      aria-labelledby="story-title"
    >
      <figure v-if="detail.photo" class="story__photo">
        <img
          :src="detail.photo.src"
          :alt="detail.event.title"
          :width="detail.photo.width"
          :height="detail.photo.height"
          loading="lazy"
          decoding="async"
        />
        <figcaption>
          <a :href="detail.photo.source" target="_blank" rel="noopener">{{
            t("scenes.photo", { author: photoAuthor })
          }}</a>
          <a
            v-if="detail.photo.licenseUrl"
            :href="detail.photo.licenseUrl"
            target="_blank"
            rel="noopener license"
            >{{ photoLicense }}</a
          >
          <span v-else>{{ photoLicense }}</span>
        </figcaption>
      </figure>
      <div class="story__copy">
        <h2 id="story-title" class="block__title">
          {{ t("scenes.whatHappened") }}
        </h2>
        <p class="story__when">
          {{ detail.event.title }}<br />
          <span
            >{{ formatRange(detail.event.date, detail.event.endDate, locale)
            }}<template v-if="detail.event.place"
              >, {{ detail.event.place }}</template
            ></span
          >
        </p>
        <p class="story__text">{{ detail.event.summary }}</p>
        <p v-if="scene.playable && scene.see" class="story__text">
          {{ scene.see }}
        </p>
        <ul class="story__links">
          <li>
            <a :href="detail.event.wikipedia" target="_blank" rel="noopener"
              >{{ t("scenes.readMore") }}<Icon name="external"
            /></a>
          </li>
          <li v-for="source in sources" :key="source.href">
            <a :href="source.href" target="_blank" rel="noopener"
              >{{ source.host }}<Icon name="external"
            /></a>
          </li>
          <li>
            <NuxtLinkLocale :to="`/timeline#${detail.event.id}`"
              >{{ t("scenes.timelineLink") }}<Icon name="arrow-right"
            /></NuxtLinkLocale>
          </li>
        </ul>
        <p v-if="detail.updated" class="story__updated">
          <time :datetime="detail.updated">{{
            t("common.updated", { date: formatDate(detail.updated, locale) })
          }}</time>
        </p>
      </div>
    </section>

    <section class="block container" aria-labelledby="minute-title">
      <h2 id="minute-title" class="block__title">{{ t("scenes.minute") }}</h2>
      <p class="block__intro">{{ t("scenes.minuteIntro") }}</p>
      <ol class="beats">
        <li v-for="(beat, index) in beats" :key="index" class="beat">
          <img
            v-if="beat.frame"
            class="beat__image"
            :src="beat.frame.src"
            :srcset="`${beat.frame.sm} 640w, ${beat.frame.src} 1280w`"
            sizes="(min-width: 900px) 760px, 92vw"
            :alt="t('scenes.frame', { title: scene.title, text: beat.text })"
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
          />
          <div class="beat__copy">
            <p class="beat__time stencil">{{ beat.time }}</p>
            <h3 v-if="beat.label" class="beat__label">{{ beat.label }}</h3>
            <p class="beat__text">{{ beat.text }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section
      v-if="detail?.guide.length"
      class="block container"
      aria-labelledby="guide-title"
    >
      <h2 id="guide-title" class="block__title">{{ t("guide.title") }}</h2>
      <GuidePicks class="guide" :picks="detail.guide" />
    </section>

    <AdSlot place="event" :text="ownText" />

    <section
      v-if="detail?.films.length"
      class="block container"
      aria-labelledby="films-title"
    >
      <h2 id="films-title" class="block__title">{{ t("scenes.films") }}</h2>
      <ul class="films">
        <li v-for="film in detail.films" :key="film.id">
          <TitleTile
            :title="film"
            :level="3"
            sizes="(min-width: 900px) 200px, 42vw"
          />
        </li>
      </ul>
    </section>

    <ShortRail :shorts="shorts" />

    <section
      v-if="detail?.places.length"
      class="block container"
      aria-labelledby="places-title"
    >
      <h2 id="places-title" class="block__title">{{ t("scenes.places") }}</h2>
      <ul class="places">
        <li v-for="place in detail.places" :key="place.id">
          <NuxtLinkLocale :to="`/places/${place.id}`" class="btn">
            <Icon name="pin" />{{ place.name }}
          </NuxtLinkLocale>
        </li>
      </ul>
    </section>

    <section class="block container" aria-labelledby="others-title">
      <h2 id="others-title" class="block__title">{{ t("scenes.others") }}</h2>
      <ul class="others">
        <li v-for="other in others" :key="other.id">
          <SceneCard :scene="other" auto />
        </li>
      </ul>
      <ul v-if="rest.length" class="places">
        <li v-for="other in rest" :key="other.id">
          <NuxtLinkLocale :to="`/events/${other.id}`" class="btn">{{
            other.title
          }}</NuxtLinkLocale>
        </li>
      </ul>
    </section>
  </article>
</template>

<script setup lang="ts">
import type { Locale } from "~~/types/data";
import type { SceneDetail } from "~~/types/scenes";

const SEO_DESCRIPTION_MAX = 155;
const NEXT_CARDS = 3;

const route = useRoute();
const { t, tm, rt, locale } = useI18n();
const { scenes, sceneById, duration } = useScenes();
const { shortsAbout } = useShorts();
const id = String(route.params.id);

if (!sceneById(id)) {
  throw createError({
    statusCode: 404,
    statusMessage: "Event not found",
    fatal: true,
  });
}

const { data: detail } = await useFetch<SceneDetail>(
  () => `/api/scenes/${locale.value}/${id}`,
  { key: `scene-${locale.value}-${id}` }
);

const scene = computed(() => sceneById(id));
const { author: photoAuthor, license: photoLicense } = usePhotoCredit(
  () => detail.value?.photo
);
const playLink = { path: "/", query: { event: id } };

const beats = computed(() =>
  (
    tm(`setpieces.scenes.${id}.beats`) as unknown as {
      time: string;
      text: string;
    }[]
  ).map((beat, index) => {
    const when = rt(beat.time);
    const clock = /^(\d{2}:\d{2}), (.+)$/.exec(when);
    return {
      time: clock?.[1] ?? when,
      label: clock?.[2],
      text: rt(beat.text),
      frame: scene.value?.frames[index],
    };
  })
);

const sources = computed(() =>
  (detail.value?.sources ?? [])
    .filter((href) => href.startsWith("https://"))
    .map((href) => ({
      href,
      host: new URL(href).hostname.replace(/^www\./, ""),
    }))
);

const shorts = computed(() =>
  shortsAbout([
    scene.value?.event,
    ...(detail.value?.places.map((place) => place.id) ?? []),
  ]).filter((short) => short.topics.includes(scene.value!.era))
);

const ownText = computed(() => [
  detail.value?.event?.summary,
  scene.value?.see,
  ...beats.value.map((beat) => beat.text),
]);

const following = computed(() => {
  const index = scenes.value.findIndex((item) => item.id === id);
  return byPlayable([
    ...scenes.value.slice(index + 1),
    ...scenes.value.slice(0, index),
  ]);
});
const others = computed(() => following.value.slice(0, NEXT_CARDS));
const rest = computed(() => following.value.slice(NEXT_CARDS));

usePageSeo(() => {
  const current = locale.value as Locale;
  const item = scene.value!;
  const path = `/events/${item.id}`;
  const seo = item.playable ? "scenes.seo" : "scenes.story";
  const long = t(`${seo}Title`, { title: item.title });
  const title =
    long.length <= SEO_TITLE_MAX
      ? long
      : t(`${seo}Short`, { title: item.title });
  const full = t(`${seo}Description`, { teaser: item.teaser });
  const description =
    full.length <= SEO_DESCRIPTION_MAX
      ? full
      : t(`${seo}DescriptionShort`, { teaser: item.teaser });
  const event = detail.value?.event;
  const updated = detail.value?.updated
    ? { dateModified: detail.value.updated }
    : {};
  const subject = {
    about: {
      "@type": "Thing",
      name: event?.title ?? item.title,
      description: event?.summary ?? item.teaser,
      ...(event ? { sameAs: event.wikipedia } : {}),
    },
    temporalCoverage: event?.endDate
      ? `${event.date}/${event.endDate}`
      : item.date,
    spatialCoverage: {
      "@type": "Place",
      name: event?.place ?? item.place,
      geo: {
        "@type": "GeoCoordinates",
        latitude: item.at[1],
        longitude: item.at[0],
      },
    },
    citation: [
      ...(event ? [event.wikipedia] : []),
      ...sources.value.map(({ href }) => href),
    ],
    creator: { "@id": `${SITE_URL}/#person` },
  };
  return {
    path,
    title,
    description,
    type: "article",
    ...socialImage(item),
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: title,
        description,
        url: absoluteUrl(path, current),
        inLanguage: current,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        ...updated,
        ...(item.social
          ? {
              primaryImageOfPage: {
                "@type": "ImageObject",
                url: `${SITE_URL}${item.social}`,
                width: OG_IMAGE_WIDTH,
                height: OG_IMAGE_HEIGHT,
              },
            }
          : {}),
        ...(item.playable
          ? {
              mainEntity: {
                ...sceneResource(item, current, t("scenes.resource")),
                ...subject,
                ...updated,
              },
            }
          : subject),
        ...(detail.value?.films.length
          ? {
              mentions: detail.value.films.map((film) => ({
                "@type": film.kind === "series" ? "TVSeries" : "Movie",
                name: film.title,
                dateCreated: String(film.year),
                url: absoluteUrl(`/films/${film.id}`, current),
              })),
            }
          : {}),
      },
      breadcrumbGraph(current, [
        { name: t("nav.map"), path: "/" },
        { name: t("nav.events"), path: "/events" },
        { name: item.title, path },
      ]),
    ],
  };
});
</script>

<style lang="scss" scoped>
.event {
  padding-bottom: clamp(64px, 9vw, 128px);
}

.hero {
  position: relative;
  display: grid;
  margin-top: calc(var(--header-h) * -1);
  isolation: isolate;

  @include up($bp-md) {
    min-height: min(92dvh, 860px);
    align-items: end;
  }
}

.hero__art {
  view-transition-name: scene;
  overflow: hidden;

  :deep(.art) {
    aspect-ratio: 4 / 3;
  }

  @include up($bp-md) {
    position: absolute;
    inset: 0;
    z-index: -1;

    :deep(.art) {
      height: 100%;
      aspect-ratio: auto;
    }
  }

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(
        to bottom,
        rgb(11 12 9 / 0.86),
        rgb(11 12 9 / 0.6) 64px,
        rgb(11 12 9 / 0) 150px
      ),
      linear-gradient(
        to top,
        var(--bg) 2%,
        rgb(11 12 9 / 0.72) 26%,
        rgb(11 12 9 / 0) 62%
      );
  }

  @include down($bp-md) {
    position: relative;
  }
}

.hero__copy {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  margin-top: -64px;
  padding-block: 0 8px;

  @include up($bp-md) {
    margin-top: 0;
    padding-block: 140px 40px;
  }
}

.hero__back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  font-weight: 600;
  color: var(--paper);

  svg {
    width: 16px;
    height: 16px;
    color: var(--gold);
  }

  &:hover {
    color: var(--gold-2);
  }
}

.hero__title {
  max-width: 14ch;
  font-size: clamp(2.9rem, 9vw, 7.4rem);
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.hero__teaser {
  max-width: 48ch;
  font-size: clamp(1.08rem, 1.6vw, 1.32rem);
  line-height: 1.5;
  color: var(--text);
}

.hero__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 36px;

  @include down($bp-sm) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  dt {
    font-size: 0.84rem;
    color: var(--muted);
  }

  dd {
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.15;
    color: var(--gold-2);
  }
}

.hero__play {
  min-height: 56px;
  margin-top: 6px;
  padding-inline: 1.7em;
  font-size: 1.2rem;
}

.block {
  padding-block: clamp(48px, 7vw, 96px) 0;
}

.block__title {
  font-size: clamp(2rem, 5vw, 3.4rem);
  text-transform: uppercase;
  color: var(--paper);
}

.block__intro {
  margin-top: 10px;
  color: var(--muted);
}

.beats {
  display: grid;
  gap: 28px;
  margin-top: clamp(24px, 3vw, 40px);
  list-style: none;
}

.beat {
  display: grid;
  gap: 14px;

  @include up($bp-md) {
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    align-items: center;
    gap: 48px;

    &:nth-child(even) {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr);

      .beat__image {
        order: 2;
      }

      .beat__copy {
        justify-self: end;
      }
    }
  }
}

.beat__image {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: var(--radius);
  background: var(--surface-2);
}

.beat__copy {
  max-width: 40ch;
}

.beat__time {
  font-size: clamp(1.5rem, 2.6vw, 2.2rem);
  font-weight: 800;
  line-height: 1;
  color: var(--gold);
}

.beat__label {
  font-size: clamp(1.3rem, 2vw, 1.7rem);
  color: var(--paper);
}

.beat__text {
  margin-top: 10px;
  font-size: clamp(1.02rem, 1.3vw, 1.16rem);
  line-height: 1.6;
}

.story {
  display: grid;
  gap: 28px;

  @include up($bp-md) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: 56px;
  }
}

.story__photo {
  img {
    width: 100%;
    border-radius: var(--radius);
  }

  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
    margin-top: 8px;
    font-size: 0.8rem;
    color: var(--faint);
  }

  a {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}

.story__when {
  margin-top: 14px;
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--paper);

  span {
    color: var(--gold-2);
  }
}

.story__updated {
  margin-top: 8px;
  font-size: 0.86rem;
  color: var(--muted);
}

.story__text {
  max-width: 58ch;
  margin-top: 18px;
  font-size: clamp(1.05rem, 1.4vw, 1.2rem);
  line-height: 1.7;
}

.story__links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 28px;
  margin-top: 16px;
  list-style: none;

  a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-weight: 600;
    color: var(--gold);

    &:hover {
      color: var(--gold-2);
    }
  }

  svg {
    width: 15px;
    height: 15px;
  }
}

.block .guide {
  margin-top: clamp(20px, 3vw, 32px);
}

.films {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(150px, 42vw), 1fr));
  gap: 24px 16px;
  margin-top: clamp(20px, 3vw, 36px);
  list-style: none;
}

.places {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
  list-style: none;
}

.others {
  display: grid;
  gap: 24px;
  margin-top: clamp(20px, 3vw, 36px);
  list-style: none;

  @include up($bp-md) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
