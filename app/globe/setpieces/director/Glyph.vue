<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    v-html="GLYPHS[name]"
  />
</template>

<script setup lang="ts">
import { GLYPHS, type GlyphName } from "./glyphs";

defineProps<{ name: GlyphName }>();
</script>
