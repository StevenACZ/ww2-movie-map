<template>
  <div class="map-shell">
    <a class="skip-link" href="#main">{{ t("nav.skip") }}</a>
    <AppHeader overlay />
    <main id="main" class="map-shell__main" tabindex="-1">
      <slot />
    </main>
    <AppFooter />
    <NuxtRouteAnnouncer />
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n();
useLenis();
</script>

<style lang="scss" scoped>
.map-shell {
  position: relative;
  min-height: 100dvh;
}

.map-shell__main {
  outline: none;
}
</style>
