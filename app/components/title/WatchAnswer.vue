<template>
  <section class="answer" :aria-label="t('title.watch')">
    <header class="answer__head">
      <p class="answer__title">{{ t("watch.in") }}</p>
      <TitleWatchRegion />
    </header>

    <div class="answer__body" aria-live="polite">
      <p v-if="!choices.length" class="answer__none">
        {{ t("watch.unknown") }}
      </p>
      <ul class="answer__list">
        <li v-for="choice in shown" :key="choice.key">
          <TitleWatchOffer
            :href="choice.url"
            :logo="choice.provider"
            :image="choice.logo"
            v-bind="offerText(choice)"
          />
        </li>
        <template v-if="!choices.length">
          <li>
            <TitleWatchOffer
              :href="justWatchSearch(region, query)"
              logo="search"
              :main="t('watch.searchMain')"
              :sub="t('watch.searchSub')"
            />
          </li>
          <li>
            <TitleWatchOffer
              :href="discUrl"
              logo="disc"
              :main="t('watch.discMain')"
              :sub="discName"
            />
          </li>
        </template>
      </ul>
    </div>

    <p v-if="watch.options.length" class="answer__foot">
      <span v-if="checked">{{
        t("watch.checked", { date: formatDate(checked, locale) })
      }}</span>
      <span v-else-if="elsewhere.length">{{
        t("watch.elsewhere", { countries: elsewhere.join(", ") })
      }}</span>
      <a
        v-if="anchor && watch.options.length"
        href="#watch"
        class="answer__more"
        >{{ moreText }}<Icon name="arrow-down"
      /></a>
    </p>
  </section>
</template>

<script setup lang="ts">
import type { TitleWatch } from "~~/types/view";

const LIMIT = 3;

const props = defineProps<{
  watch: TitleWatch;
  query: string;
  anchor?: boolean;
}>();

const { t, locale } = useI18n();
const { region, regionName } = useRegion();
const { offerText } = useOfferText();

const choices = computed(() =>
  choicesIn(props.watch.options, region.value, locale.value)
);
const shown = computed(() => choices.value.slice(0, LIMIT));
const more = computed(() => choices.value.length - shown.value.length);
const moreText = computed(() => {
  if (more.value > 0) return t("watch.moreOptions", { n: more.value });
  return t(
    props.watch.options.some(({ price }) => price)
      ? "watch.moreCountries"
      : "watch.allOptions"
  );
});
const checked = computed(
  () =>
    shown.value
      .flatMap(({ versions }) => versions.map(({ checkedAt }) => checkedAt))
      .sort()[0]
);
const elsewhere = computed(() =>
  regionsWith(props.watch.options).map(regionName)
);
const discUrl = computed(() =>
  props.watch.disc
    ? props.watch.disc.url
    : discSearch(props.watch.physical, region.value, props.query)
);
const discName = computed(() =>
  props.watch.disc
    ? t("watch.discOn", { name: "Criterion" })
    : t("watch.discSub")
);
</script>

<style lang="scss" scoped>
.answer {
  display: grid;
  gap: 12px;
  max-width: 720px;
  padding: 14px;
  @include panel(0.82);
  border-color: var(--line-strong);
  border-radius: var(--radius);
}

.answer__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

.answer__title {
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--gold-2);
}

.answer__body {
  display: grid;
  gap: 12px;
}

.answer__none {
  color: var(--paper);
}

.answer__list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
  gap: 8px;
  list-style: none;
}

.answer__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 2px 18px;
  font-size: 0.84rem;
  color: var(--muted);
}

.answer__more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  @include tap;
  color: var(--text);
  text-decoration: underline;
  text-decoration-color: var(--line-strong);
  text-underline-offset: 4px;
  transition: color 0.2s $ease-out;

  &:hover {
    color: var(--gold-2);
  }

  svg {
    width: 14px;
    height: 14px;
  }
}
</style>
