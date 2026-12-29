<template>
  <a class="offer" :href="href" target="_blank" rel="noopener">
    <TitlePlatformLogo :id="logo" :image="image" />
    <span class="offer__copy">
      <span class="offer__main">{{ main }}</span>
      <span v-if="sub" class="offer__sub">{{ sub }}</span>
    </span>
    <Icon name="external" class="offer__go" />
    <span class="visually-hidden">{{ t("common.external") }}</span>
  </a>
</template>

<script setup lang="ts">
defineProps<{
  href: string;
  logo: string;
  image?: string;
  main: string;
  sub?: string;
}>();

const { t } = useI18n();
</script>

<style lang="scss" scoped>
.offer {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 100%;
  min-height: 68px;
  padding: 11px 14px 11px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  background: rgb(29 32 22 / 0.86);
  transition:
    border-color 0.25s $ease-out,
    background-color 0.25s $ease-out,
    transform 0.25s $ease-out;

  &:hover {
    border-color: var(--gold);
    background: var(--surface-3);
    transform: translateY(-2px);
  }

  &:active {
    transform: scale(0.98);
  }
}

.offer__copy {
  display: grid;
  gap: 3px;
  min-width: 0;
}

.offer__main {
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.01em;
  color: var(--paper);
}

.offer__sub {
  font-size: 0.82rem;
  line-height: 1.25;
  color: var(--muted);
}

.offer__go {
  flex: none;
  align-self: flex-start;
  width: 13px;
  height: 13px;
  margin-left: auto;
  color: var(--faint);
  transition: color 0.25s $ease-out;

  .offer:hover & {
    color: var(--gold);
  }
}
</style>
