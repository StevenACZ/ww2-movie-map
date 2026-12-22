<template>
  <div class="boot" :class="`boot--${status}`">
    <picture v-if="poster" class="boot__poster">
      <source
        media="(max-width: 899px)"
        srcset="/img/globe/boot-390.webp"
        width="780"
        height="1336"
      />
      <img
        src="/img/globe/boot-1440.webp"
        alt=""
        width="1440"
        height="900"
        fetchpriority="high"
        decoding="async"
      />
    </picture>
    <svg v-else class="boot__sphere" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="96" />
      <ellipse cx="100" cy="100" rx="96" ry="30" />
      <path d="M14 58h172M14 142h172" />
      <ellipse
        v-for="n in 3"
        :key="n"
        class="boot__meridian"
        :style="{ '--n': n }"
        cx="100"
        cy="100"
        rx="96"
        ry="96"
      />
    </svg>
    <div class="boot__note" role="status">
      <template v-if="status === 'loading'">
        <span class="boot__line" aria-hidden="true"><i /></span>
        <p>{{ slow ? t("boot.slow") : t("boot.loading") }}</p>
      </template>
      <template v-else-if="status === 'no-webgl'">
        <p>{{ t("boot.noWebgl") }}</p>
      </template>
      <template v-else>
        <p>{{ t("boot.error") }}</p>
        <button type="button" class="btn btn--gold" @click="$emit('retry')">
          {{ t("boot.retry") }}
        </button>
      </template>
      <p class="boot__noscript">{{ t("boot.noscript") }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { GlobeStatus } from "~/globe/boot";

const SLOW_MS = 9000;

defineProps<{ status: GlobeStatus; poster?: boolean }>();
defineEmits<{ retry: [] }>();

const { t } = useI18n();
const slow = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

onMounted(() => {
  timer = setTimeout(() => {
    slow.value = true;
  }, SLOW_MS);
});

onBeforeUnmount(() => clearTimeout(timer));
</script>

<style lang="scss" scoped>
.boot {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  container-type: size;
  pointer-events: none;
}

.boot__poster img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.boot__sphere {
  width: min(68cqh, 78cqw);
  fill: none;
  stroke: rgb(216 174 82 / 0.34);
  stroke-width: 0.7;
}

.boot__meridian {
  transform-origin: 100px 100px;
  transform: scaleX(calc(var(--n) * 0.28));

  @include motion {
    animation: meridian 5.4s linear infinite;
    animation-delay: calc(var(--n) * -1.8s);
  }
}

@keyframes meridian {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(-1);
  }
}

.boot__note {
  position: absolute;
  bottom: max(28cqh, 40px);
  display: grid;
  justify-items: center;
  gap: 14px;
  max-width: min(86cqw, 380px);
  text-align: center;
  color: var(--paper);

  .btn {
    pointer-events: auto;
  }
}

.boot--error .boot__note,
.boot--no-webgl .boot__note {
  padding: 18px 22px;
  border-radius: var(--radius);
  @include panel(0.96);
}

.boot__noscript {
  display: none;
}

@media (scripting: none) {
  .boot__note > :not(.boot__noscript) {
    display: none;
  }

  .boot__noscript {
    display: block;
  }
}

.boot--loading .boot__note {
  padding: 12px 20px 14px;
  border-radius: 999px;
  background: rgb(8 9 7 / 0.72);
}

.boot__line {
  width: 160px;
  height: 2px;
  overflow: hidden;
  border-radius: 2px;
  background: rgb(236 230 214 / 0.16);

  i {
    display: block;
    width: 40%;
    height: 100%;
    background: var(--gold);

    @include motion {
      animation: sweep 1.5s $ease-in-out infinite;
    }
  }
}

@keyframes sweep {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(250%);
  }
}
</style>
