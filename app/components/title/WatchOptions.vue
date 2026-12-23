<template>
  <div class="options">
    <div class="options__where">
      <p class="options__label">{{ t("watch.country") }}</p>
      <TitleWatchRegion />
    </div>

    <div v-if="groups.length" class="options__groups" aria-live="polite">
      <section v-for="group in groups" :key="group.type" class="group">
        <h3 class="group__title">{{ t(`watch.${group.type}`) }}</h3>
        <ul class="group__list">
          <li
            v-for="offer in group.offers"
            :key="offer.key"
            class="group__item"
          >
            <TitleWatchOffer
              :href="offer.href"
              :logo="offer.provider"
              :image="offer.logo"
              :main="offer.main"
              :sub="offer.sub"
            />
            <p v-if="offer.note" class="group__note">{{ offer.note }}</p>
            <ol v-if="offer.parts.length" class="parts">
              <li v-for="(part, index) in offer.parts" :key="part">
                <a
                  :href="part"
                  target="_blank"
                  rel="noopener"
                  class="parts__link mono"
                  :aria-label="`${t('watch.part', { n: index + 1 })} ${t('common.external')}`"
                  >{{ index + 1 }}</a
                >
              </li>
            </ol>
          </li>
        </ul>
      </section>
    </div>

    <section class="group">
      <h3 class="group__title">
        {{ t(groups.length ? "watch.notListed" : "watch.unknown") }}
      </h3>
      <ul class="group__list group__list--search">
        <li v-if="watch.disc" class="group__item">
          <TitleWatchOffer
            :href="watch.disc.url"
            logo="disc"
            :main="t('watch.discMain')"
            :sub="t('watch.discOn', { name: 'Criterion' })"
          />
        </li>
        <li class="group__item">
          <TitleWatchOffer
            :href="discSearch(watch.physical, region, query)"
            logo="disc"
            :main="t('watch.discMain')"
            :sub="t('watch.discSub')"
          />
        </li>
        <li class="group__item">
          <TitleWatchOffer
            :href="justWatchSearch(region, query)"
            logo="search"
            :main="t('watch.searchMain')"
            :sub="t('watch.searchSub')"
          />
        </li>
      </ul>
    </section>

    <section v-if="regionsWith(watch.options).length" class="lands">
      <h3 class="group__title">{{ t("watch.byCountry") }}</h3>
      <ul class="lands__list">
        <li v-for="land in lands" :key="land.code">
          <button
            type="button"
            class="land"
            :aria-pressed="land.code === region"
            @click="choose(land.code)"
          >
            <span class="land__name">{{ regionName(land.code) }}</span>
            <span v-if="!land.choices.length" class="land__none">{{
              t("watch.noneThere")
            }}</span>
            <span
              v-for="choice in land.choices"
              :key="choice.key"
              class="land__offer"
            >
              <TitlePlatformLogo :id="choice.provider" :image="choice.logo" />
              <span class="visually-hidden">{{ choice.name }}:</span>
              <span>{{ t(`watch.${choice.type}`) }}</span>
              <strong v-if="choice.price">{{ choice.price }}</strong>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <p v-if="checked" class="options__foot">
      {{
        t(priced ? "watch.applePrices" : "watch.checked", {
          date: formatDate(checked, locale),
        })
      }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { OfferType } from "~~/types/watch";
import type { TitleWatch } from "~~/types/view";

const LAND_LIMIT = 3;

const props = defineProps<{ watch: TitleWatch; query: string }>();

const { t, locale } = useI18n();
const { region, choose, regionName } = useRegion();
const { offerText, languages } = useOfferText();

const choices = computed(() =>
  choicesIn(props.watch.options, region.value, locale.value)
);

const groups = computed(() =>
  WATCH_RANK.map((type) => ({ type, offers: offersOf(type) })).filter(
    ({ offers }) => offers.length
  )
);

function offersOf(type: OfferType) {
  return choices.value
    .filter((choice) => choice.type === type)
    .flatMap((choice) =>
      choice.versions.map((version, index) => {
        const { main } = offerText(choice);
        const spoken = languages(version);
        return {
          key: `${choice.key}-${index}`,
          provider: choice.provider,
          logo: choice.logo,
          href: offerUrl(version.url, region.value),
          main: version.channel ? choice.name : (choice.price ?? main),
          sub: version.channel
            ? [t("watch.channel", { name: version.channel }), spoken]
                .filter(Boolean)
                .join(". ")
            : choice.price || type === "free" || type === "ads"
              ? t("watch.on", { name: choice.name })
              : t(`watch.${type}`),
          note: version.note,
          parts: version.parts ?? [],
        };
      })
    );
}

const lands = computed(() =>
  WATCH_COUNTRIES.map((code) => ({
    code,
    choices: choicesIn(props.watch.options, code, locale.value).slice(
      0,
      LAND_LIMIT
    ),
  }))
);
const priced = computed(() => props.watch.options.some(({ price }) => price));
const checked = computed(
  () => props.watch.options.map(({ checkedAt }) => checkedAt).sort()[0]
);
</script>

<style lang="scss" scoped>
.options {
  display: grid;
  gap: 28px;
}

.options__where {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}

.options__label {
  color: var(--muted);
}

.options__groups {
  display: grid;
  gap: 28px;

  @include up($bp-md) {
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    column-gap: 40px;
  }
}

.group {
  min-width: 0;
}

.group__title {
  margin-bottom: 12px;
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 700;
  line-height: 1.1;
  color: var(--paper);
}

.group__list {
  display: grid;
  gap: 10px;
  list-style: none;
}

.group__list--search {
  @include up($bp-md) {
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  }
}

.group__item {
  display: grid;
  align-content: start;
  gap: 8px;
}

.group__note {
  font-size: 0.88rem;
  color: var(--muted);
}

.parts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  list-style: none;
}

.parts__link {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  transition: border-color 0.2s $ease-out;

  &:hover {
    border-color: var(--gold);
  }
}

.lands__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 164px), 1fr));
  gap: 10px;
  list-style: none;
}

.land {
  --logo: 24px;
  display: grid;
  align-content: start;
  gap: 8px;
  width: 100%;
  height: 100%;
  min-height: 44px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--surface);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.25s $ease-out,
    background-color 0.25s $ease-out;

  &:hover {
    border-color: var(--line-strong);
    background: var(--surface-2);
  }

  &:focus-visible {
    @include focus-ring;
  }

  &[aria-pressed="true"] {
    border-color: var(--gold);
    background: var(--surface-2);
  }
}

.land__name {
  font-family: var(--font-display);
  font-size: 1.14rem;
  font-weight: 700;
  color: var(--paper);
}

.land__none {
  font-size: 0.86rem;
  color: var(--faint);
}

.land__offer {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.86rem;
  color: var(--muted);

  strong {
    margin-left: auto;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    color: var(--paper);
  }
}

.options__foot {
  font-size: 0.86rem;
  color: var(--muted);
}
</style>
