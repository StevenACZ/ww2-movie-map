<template>
  <div v-if="overflows" class="rail-nav">
    <button
      type="button"
      class="btn btn--icon"
      :disabled="atStart"
      :aria-label="t('scenes.railPrevious')"
      @click="move(-1)"
    >
      <Icon name="arrow-left" />
    </button>
    <button
      type="button"
      class="btn btn--icon"
      :disabled="atEnd"
      :aria-label="t('scenes.railNext')"
      @click="move(1)"
    >
      <Icon name="arrow-right" />
    </button>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ rail?: HTMLElement }>();

const { t } = useI18n();
const overflows = ref(false);
const atStart = ref(true);
const atEnd = ref(false);

function measure() {
  const rail = props.rail;
  if (!rail) return;
  const room = rail.scrollWidth - rail.clientWidth;
  overflows.value = room > 8;
  atStart.value = rail.scrollLeft < 8;
  atEnd.value = rail.scrollLeft > room - 8;
}

function move(direction: 1 | -1) {
  const rail = props.rail;
  const item = rail?.firstElementChild as HTMLElement | null | undefined;
  if (!rail || !item) return;
  const step = item.offsetWidth + parseFloat(getComputedStyle(rail).columnGap);
  const visible = Math.max(1, Math.floor(rail.clientWidth / step));
  rail.scrollBy({
    left: direction * visible * step,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}

watch(
  () => props.rail,
  (rail, _, onCleanup) => {
    if (!rail) return;
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    rail.addEventListener("scroll", measure, { passive: true });
    onCleanup(() => {
      observer.disconnect();
      rail.removeEventListener("scroll", measure);
    });
  },
  { immediate: true }
);
</script>

<style lang="scss" scoped>
.rail-nav {
  display: none;

  @include up($bp-md) {
    display: flex;
    gap: 8px;
  }

  .btn {
    width: 44px;
    min-height: 44px;

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }

  svg {
    width: 16px;
    height: 16px;
  }
}
</style>
