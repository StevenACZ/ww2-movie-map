<template>
  <noscript v-html="html" />
</template>

<script setup lang="ts">
const props = defineProps<{ src: string; alt?: string; look?: string }>();

const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
const html = `<img src="${escape(props.src)}" alt="${escape(props.alt ?? "")}" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;${props.look ?? ""}">`;
</script>
