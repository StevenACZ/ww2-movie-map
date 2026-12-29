<template>
  <div class="platforms container" role="group" :aria-label="t('watch.ask')">
    <div class="platforms__head">
      <p class="platforms__ask">{{ t("watch.ask") }}</p>
      <TitleWatchRegion />
    </div>
    <ul class="platforms__list">
      <li v-for="platform in shown" :key="platform.id">
        <button
          type="button"
          class="platform"
          :aria-pressed="model.includes(platform.id)"
          @click="toggle(platform.id)"
        >
          <TitlePlatformLogo :id="platform.id" :image="platform.logo" />
          <span class="platform__name">{{ label(platform) }}</span>
          <span class="platform__count mono">{{ platform.count }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { TitleCard } from "~~/types/view";

const props = defineProps<{ titles: TitleCard[] }>();
const model = defineModel<string[]>({ required: true });

const { t } = useI18n();
const { platforms, platformsOf } = useWatchIndex();
const { platformName: label } = useOfferText();

const shown = computed(() => {
  const counts = new Map<string, number>();
  for (const { id } of props.titles)
    for (const platform of platformsOf(id))
      counts.set(platform, (counts.get(platform) ?? 0) + 1);
  return platforms.value
    .map((platform) => ({ ...platform, count: counts.get(platform.id) ?? 0 }))
    .filter(({ id, count }) => count || model.value.includes(id));
});

function toggle(id: string) {
  model.value = model.value.includes(id)
    ? model.value.filter((item) => item !== id)
    : [...model.value, id];
}
</script>

<style lang="scss" scoped>
.platforms {
  display: grid;
  gap: 14px;
  margin-bottom: 24px;
}

.platforms__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}

.platforms__ask {
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 700;
  color: var(--paper);
}

.platforms__list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  list-style: none;

  @include up($bp-sm) {
    display: flex;
    flex-wrap: wrap;
  }
}

.platform {
  --logo: 34px;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  min-height: 52px;
  padding: 8px 10px 8px 9px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  transition:
    border-color 0.25s $ease-out,
    background-color 0.25s $ease-out,
    color 0.25s $ease-out,
    transform 0.25s $ease-out;

  &:hover {
    border-color: var(--gold);
  }

  &:active {
    transform: scale(0.97);
  }

  &:focus-visible {
    @include focus-ring;
  }

  &[aria-pressed="true"] {
    border-color: var(--gold);
    background: var(--gold);
    color: #17130a;

    .platform__count {
      color: rgb(23 19 10 / 0.72);
    }
  }
}

.platform__name {
  font-weight: 600;
  line-height: 1.15;
  text-align: left;
  overflow-wrap: anywhere;
}

.platform__count {
  margin-left: auto;
  font-size: 0.8rem;
  color: var(--muted);
}
</style>
