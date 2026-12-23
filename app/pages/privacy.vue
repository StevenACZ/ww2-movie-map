<template>
  <article class="privacy container">
    <header class="head">
      <h1 class="head__title stencil">{{ t("privacyPage.h1") }}</h1>
      <p class="head__intro">{{ t("privacyPage.intro") }}</p>
      <p class="head__date">
        <time :datetime="UPDATED">{{
          t("common.updated", { date: formatDate(UPDATED, locale) })
        }}</time>
      </p>
    </header>

    <section class="part" aria-labelledby="browser-title">
      <h2 id="browser-title" class="part__title">
        {{ t("privacyPage.browser.title") }}
      </h2>
      <div class="part__body">
        <p>{{ t("privacyPage.browser.text") }}</p>
        <dl class="kept">
          <div v-for="key in KEPT" :key="key" class="kept__row">
            <dt class="mono">{{ key }}</dt>
            <dd>{{ t(`privacyPage.browser.items.${key}`) }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section
      v-for="part in ['visits', 'video'] as const"
      :key="part"
      class="part"
      :aria-labelledby="`${part}-title`"
    >
      <h2 :id="`${part}-title`" class="part__title">
        {{ t(`privacyPage.${part}.title`) }}
      </h2>
      <div class="part__body">
        <p>{{ t(`privacyPage.${part}.text`) }}</p>
        <ul class="links">
          <li>
            <a :href="POLICIES[part]" target="_blank" rel="noopener"
              >{{ t(`privacyPage.${part}.link`) }}<Icon name="external" /><span
                class="visually-hidden"
                >{{ t("common.external") }}</span
              ></a
            >
          </li>
        </ul>
      </div>
    </section>

    <section class="part" aria-labelledby="ads-title">
      <h2 id="ads-title" class="part__title">
        {{ t("privacyPage.ads.title") }}
      </h2>
      <div class="part__body">
        <p>{{ t("privacyPage.ads.intro") }}</p>
        <p>{{ t("privacyPage.ads.vendors") }}</p>
        <p>{{ t("privacyPage.ads.partners") }}</p>
        <p>{{ t("privacyPage.ads.optOut") }}</p>
        <ul class="links">
          <li v-for="(href, key) in AD_LINKS" :key="key">
            <a :href="href" target="_blank" rel="noopener"
              >{{ t(`privacyPage.ads.links.${key}`)
              }}<Icon name="external" /><span class="visually-hidden">{{
                t("common.external")
              }}</span></a
            >
          </li>
        </ul>
      </div>
    </section>

    <section id="ad-choices" class="part" aria-labelledby="consent-title">
      <h2 id="consent-title" class="part__title">
        {{ t("privacyPage.consent.title") }}
      </h2>
      <div class="part__body">
        <p>{{ t("privacyPage.consent.text") }}</p>
        <button
          v-if="adConsent.applies"
          type="button"
          class="btn choices"
          @click="change"
        >
          {{ t("privacyPage.consent.button") }}
        </button>
        <p v-if="failed" role="status">{{ t("privacyPage.consent.failed") }}</p>
      </div>
    </section>

    <section class="part" aria-labelledby="contact-title">
      <h2 id="contact-title" class="part__title">
        {{ t("privacyPage.contact.title") }}
      </h2>
      <div class="part__body">
        <p>{{ t("privacyPage.contact.text") }}</p>
        <ul class="links">
          <li>
            <a
              href="https://github.com/StevenACZ/ww2-movie-map/issues"
              target="_blank"
              rel="noopener"
              >{{ t("privacyPage.contact.link") }}<Icon name="external" /><span
                class="visually-hidden"
                >{{ t("common.external") }}</span
              ></a
            >
          </li>
        </ul>
      </div>
    </section>
  </article>
</template>

<script setup lang="ts">
import type { Locale } from "~~/types/data";
import { ADS_ON } from "~~/shared/ads";
import { formatDate } from "~~/shared/utils/time";

const UPDATED = "2026-12-23";
const KEPT = [
  "ww2_locale",
  "ww2_region",
  "ww2_sound",
  "ww2:side",
  "ww2:director",
  "vue-router:scroll",
  ...(ADS_ON ? ["ww2_ad_consent"] : []),
];
const POLICIES = {
  visits: "https://www.cloudflare.com/privacypolicy/",
  video: "https://policies.google.com/privacy",
};
const AD_LINKS = {
  settings: "https://www.google.com/settings/ads",
  aboutads: "https://www.aboutads.info/choices/",
  eu: "https://www.youronlinechoices.eu/",
  partner: "https://policies.google.com/technologies/partner-sites",
  vendorList: "https://support.google.com/admanager/answer/94149",
};

const { t, locale } = useI18n();
const route = useRoute();
const failed = ref(false);

async function change() {
  failed.value = false;
  try {
    await reopenConsent();
  } catch {
    failed.value = true;
  }
}

onMounted(() => {
  recallConsent();
  if (adConsent.applies && route.hash === "#ad-choices") void change();
});

usePageSeo(() => {
  const current = locale.value as Locale;
  const title = t("privacyPage.title");
  const description = t("privacyPage.description");
  return {
    path: "/privacy",
    title,
    description,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": `${absoluteUrl("/privacy", current)}#page`,
        url: absoluteUrl("/privacy", current),
        name: title,
        description,
        inLanguage: current,
        dateModified: UPDATED,
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      breadcrumbGraph(current, [
        { name: t("nav.map"), path: "/" },
        { name: t("privacyPage.h1"), path: "/privacy" },
      ]),
    ],
  };
});
</script>

<style lang="scss" scoped>
.privacy {
  padding-block: clamp(36px, 6vw, 80px) clamp(56px, 8vw, 110px);
}

.head__title {
  font-size: clamp(3.2rem, 12vw, 8rem);
  font-weight: 800;
  line-height: var(--lh-display);
  text-transform: uppercase;
  color: var(--paper);
}

.head__intro {
  max-width: 56ch;
  margin-top: 18px;
  font-size: clamp(1.08rem, 1.8vw, 1.3rem);
  line-height: 1.55;
}

.head__date {
  margin-top: 14px;
  font-size: 0.88rem;
  color: var(--muted);
}

.part {
  display: grid;
  gap: 18px 56px;
  margin-top: clamp(36px, 5vw, 64px);
  padding-top: clamp(28px, 4vw, 48px);
  border-top: 1px solid var(--line);
  scroll-margin-top: var(--header-h);

  @include up($bp-md) {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr);
  }
}

.part__title {
  font-size: clamp(1.8rem, 3.4vw, 2.6rem);
  text-transform: uppercase;
  color: var(--paper);
}

.part__body {
  max-width: 68ch;
  line-height: 1.7;

  > * + * {
    margin-top: 16px;
  }
}

.kept__row {
  display: grid;
  gap: 2px 24px;
  padding-block: 12px;
  border-top: 1px solid var(--line);

  @include up($bp-sm) {
    grid-template-columns: 190px minmax(0, 1fr);
  }

  dt {
    font-size: 0.86rem;
    line-height: 1.9;
    color: var(--gold-2);
    overflow-wrap: anywhere;
  }
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 28px;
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
    flex: none;
    width: 15px;
    height: 15px;
  }
}

.choices {
  white-space: normal;
}
</style>
