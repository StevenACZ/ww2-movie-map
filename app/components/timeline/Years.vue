<template>
  <nav
    id="timeline-years"
    ref="panel"
    class="years"
    popover="auto"
    :aria-label="t('timelinePage.years')"
    data-lenis-prevent
    @toggle="open = ($event as ToggleEvent).newState === 'open'"
  >
    <p class="years__title">{{ t("timelinePage.years") }}</p>
    <div
      v-for="chapter in chapters"
      :key="chapter.era"
      class="years__era"
      :class="`years__era--${chapter.era}`"
    >
      <p class="years__name">{{ t(`era.short.${chapter.era}`) }}</p>
      <ul class="years__list">
        <li v-for="group in chapter.years" :key="group.key">
          <a
            :href="`#${group.key}`"
            class="years__link mono"
            :class="{ 'is-active': group.key === current }"
            :aria-current="group.key === current ? 'true' : undefined"
            @click.prevent.stop="pick(group.key)"
            >{{ group.year }}</a
          >
        </li>
      </ul>
    </div>
  </nav>
</template>

<script setup lang="ts">
import type { Era } from "~~/types/data";

defineProps<{
  chapters: { era: Era; years: { key: string; year: number }[] }[];
  current: string;
}>();
const emit = defineEmits<{ jump: [key: string] }>();

const { t } = useI18n();
const panel = ref<HTMLElement>();
const open = ref(false);

function pick(key: string) {
  if (open.value) panel.value?.hidePopover();
  emit("jump", key);
}
</script>

<style lang="scss" scoped>
.years {
  color: var(--text);

  &:popover-open {
    position: fixed;
    inset: auto 0 0;
    width: min(100%, 560px);
    max-height: 84dvh;
    margin: 0 auto;
    padding: 22px 16px calc(22px + env(safe-area-inset-bottom));
    border: 1px solid var(--line-strong);
    border-bottom: 0;
    border-radius: 20px 20px 0 0;
    background: var(--surface);
    overflow-y: auto;
    overscroll-behavior: contain;

    @include motion {
      animation-name: sheet-in;
      animation-duration: 0.34s;
      animation-timing-function: $ease-out;
    }
  }

  &::backdrop {
    background: rgb(5 6 4 / 0.62);
  }

  @include up($bp-lg) {
    position: static;
    display: block;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    overflow: visible;
  }
}

.years__title {
  @include display(1.7rem);

  @include up($bp-lg) {
    @include visually-hidden;
  }
}

.years__era {
  --c: var(--c-ww1);
  margin-top: 16px;

  &--interwar {
    --c: var(--c-interwar);
  }

  &--ww2 {
    --c: var(--c-ww2);
  }

  @include up($bp-lg) {
    margin-top: 12px;
  }
}

.years__name {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--c);
}

.years__list {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  margin-top: 6px;
  list-style: none;

  @include up($bp-lg) {
    gap: 2px;
    margin-inline: -6px;
  }
}

.years__link {
  display: grid;
  place-items: center;
  min-height: 46px;
  border-radius: 10px;
  background: rgb(236 230 214 / 0.05);
  font-size: 0.95rem;
  color: var(--text);
  transition:
    background-color 0.2s $ease-out,
    color 0.2s $ease-out;

  &:hover {
    background: rgb(236 230 214 / 0.12);
  }

  &.is-active {
    background: var(--c);
    color: #12130d;
  }

  @include up($bp-lg) {
    min-height: 30px;
    border-radius: 7px;
    background: none;
    font-size: 0.8rem;
    color: var(--muted);
  }
}

@keyframes sheet-in {
  from {
    transform: translateY(100%);
  }
  to {
    transform: none;
  }
}
</style>
