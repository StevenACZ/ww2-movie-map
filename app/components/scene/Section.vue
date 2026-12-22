<template>
  <section
    v-if="scenes.length"
    class="block container"
    :aria-labelledby="headingId"
  >
    <h2 :id="headingId" class="block__title">{{ title }}</h2>
    <ul
      class="block__list"
      :class="{ 'block__list--one': scenes.length === 1 }"
    >
      <li v-for="scene in scenes" :key="scene.id">
        <SceneCard :scene="scene" :wide="scenes.length === 1" auto />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import type { Scene } from "~/composables/useScenes";

const props = defineProps<{ scenes: Scene[]; label: "of" | "here" | "era" }>();
const { t } = useI18n();
const headingId = useId();
const title = computed(() => {
  const key = props.scenes.every((scene) => scene.playable)
    ? props.label
    : `${props.label}Story`;
  return t(`scenes.${key}`, props.scenes.length);
});
</script>

<style lang="scss" scoped>
.block {
  padding-block: clamp(48px, 7vw, 96px) 0;
}

.block__title {
  margin-bottom: clamp(20px, 3vw, 36px);
  font-size: clamp(2rem, 5vw, 3.4rem);
  text-transform: uppercase;
  color: var(--paper);
}

.block__list {
  display: grid;
  gap: 20px;
  list-style: none;

  @include up($bp-sm) {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  }

  &--one {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
