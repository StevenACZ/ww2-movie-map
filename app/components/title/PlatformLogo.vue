<template>
  <span class="logo" :class="{ 'logo--icon': !brand && !image }">
    <svg
      v-if="brand"
      :viewBox="brand.box ?? '0 0 24 24'"
      aria-hidden="true"
      focusable="false"
    >
      <path :d="brand.path" :fill="brand.color" />
    </svg>
    <img
      v-else-if="image"
      :src="tmdbImage(image, 'w92')"
      alt=""
      width="44"
      height="44"
      loading="lazy"
      decoding="async"
    />
    <Icon v-else :name="FALLBACK[id] ?? 'tv'" />
  </span>
</template>

<script setup lang="ts">
import type { IconName } from "~/utils/icons";

const FALLBACK: Record<string, IconName> = {
  free: "play",
  commons: "film",
  criterion: "disc",
  disc: "disc",
  search: "search",
  rent: "clock",
  buy: "check",
};

const props = defineProps<{ id: string; image?: string }>();

const brand = computed(() => BRANDS[props.id]);
</script>

<style lang="scss" scoped>
.logo {
  flex: none;
  display: grid;
  place-items: center;
  width: var(--logo, 44px);
  height: var(--logo, 44px);
  overflow: hidden;
  border: 1px solid var(--line-strong);
  border-radius: calc(var(--logo, 44px) * 0.24);
  background: #060705;
  color: var(--gold-2);

  svg {
    width: 68%;
    height: 68%;
  }

  img {
    width: 100%;
    height: 100%;
  }
}

.logo--icon svg {
  width: 50%;
  height: 50%;
}
</style>
