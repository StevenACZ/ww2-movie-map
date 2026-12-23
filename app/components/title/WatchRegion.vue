<template>
  <span class="region">
    <label class="visually-hidden" :for="id">{{ t("watch.country") }}</label>
    <select :id="id" v-model="picked" autocomplete="off">
      <option v-for="code in codes" :key="code" :value="code">
        {{ regionName(code) }}
      </option>
    </select>
    <Icon name="chevron-down" />
  </span>
</template>

<script setup lang="ts">
const { t, locale } = useI18n();
const { region, choose, regionName } = useRegion();
const id = useId();
const picked = computed({ get: () => region.value, set: choose });

const codes = computed(() => {
  const known: string[] = [...WATCH_COUNTRIES];
  if (region.value !== OTHER_COUNTRY && !known.includes(region.value))
    known.push(region.value);
  known.sort((a, b) =>
    regionName(a).localeCompare(regionName(b), locale.value)
  );
  return [...known, OTHER_COUNTRY];
});
</script>

<style lang="scss" scoped>
.region {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;

  select {
    appearance: none;
    min-height: 44px;
    max-width: 100%;
    padding: 0 38px 0 16px;
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    background: var(--surface-2);
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.2s $ease-out;

    &:hover {
      border-color: var(--gold);
    }

    &:focus-visible {
      @include focus-ring;
    }
  }

  svg {
    position: absolute;
    right: 14px;
    width: 15px;
    height: 15px;
    color: var(--muted);
    pointer-events: none;
  }
}
</style>
