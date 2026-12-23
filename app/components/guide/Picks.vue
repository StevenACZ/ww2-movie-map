<template>
  <ol class="picks">
    <li v-for="(pick, index) in picks" :key="pick.title.id">
      <NuxtLinkLocale :to="`/films/${pick.title.id}`" class="pick">
        <TitlePoster
          class="pick__poster"
          :path="pick.title.poster"
          :title="pick.title.title"
          :year="pick.title.year"
          :era="pick.title.era"
          :kind="pick.title.kind"
          :gold="pick.title.gold"
          sizes="110px"
        />
        <span class="pick__copy">
          <span class="pick__role">{{ t(`guide.${pick.role}`) }}</span>
          <component :is="`h${level}`" class="pick__title"
            ><span class="visually-hidden">{{ index + 1 }}. </span
            >{{ pick.title.title }}</component
          >
          <span class="pick__why">{{ pick.why }}</span>
          <span v-if="offers[index]" class="pick__offer">
            <TitlePlatformLogo
              :id="offers[index]!.provider"
              :image="offers[index]!.logo"
            />
            <span
              ><strong>{{ offers[index]!.main }}</strong>
              {{ offers[index]!.sub }}</span
            >
          </span>
        </span>
      </NuxtLinkLocale>
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { GuidePickView } from "~~/types/view";

const props = withDefaults(
  defineProps<{ picks: GuidePickView[]; level?: 3 | 4 }>(),
  { level: 3 }
);

const { t, locale } = useI18n();
const { region } = useRegion();
const { offerText } = useOfferText();

const offers = computed(() =>
  props.picks.map(({ options }) => {
    const best = choicesIn(options, region.value, locale.value)[0];
    return best && { ...best, ...offerText(best) };
  })
);
</script>

<style lang="scss" scoped>
.picks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 14px;
  margin: 0;
  list-style: none;
}

.pick {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 16px;
  height: 100%;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  transition:
    border-color 0.25s $ease-out,
    background-color 0.25s $ease-out,
    transform 0.25s $ease-out;

  &:hover {
    border-color: var(--gold);
    background: var(--surface-2);
    transform: translateY(-2px);
  }
}

.pick__poster {
  align-self: start;
}

.pick__copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.pick__role {
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--gold-2);
}

.pick__title {
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.04;
  text-transform: uppercase;
  color: var(--paper);
}

.pick__why {
  font-size: 0.94rem;
  line-height: 1.45;
  color: var(--muted);
}

.pick__offer {
  --logo: 28px;
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: auto;
  padding-top: 4px;
  font-size: 0.86rem;
  line-height: 1.25;
  color: var(--muted);

  strong {
    display: block;
    font-weight: 600;
    color: var(--paper);
  }
}
</style>
