<template>
  <svg
    ref="root"
    class="locator"
    viewBox="-20 -10 40 20"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    focusable="false"
  >
    <g :transform="`scale(${squeeze} 1) translate(${-x} ${-y})`">
      <image
        :href="near ? '/img/globe/coast-1938-20261223.svg' : undefined"
        x="-180"
        y="-90"
        width="360"
        height="180"
      />
      <path class="locator__grid" :d="grid" />
    </g>
    <circle class="locator__ping" r="1" />
    <circle class="locator__halo" r="1.5" />
    <circle class="locator__dot" r="0.62" />
  </svg>
</template>

<script setup lang="ts">
import type { LonLat } from "~~/types/data";

const STEP = 10;
const REACH = 6;

const props = defineProps<{ coordinates: LonLat }>();

const root = ref<HTMLElement>();
const { near } = useNearImage(root);
const x = computed(() => props.coordinates[0]);
const y = computed(() => -props.coordinates[1]);
const squeeze = computed(() =>
  Math.max(0.35, Math.cos((y.value * Math.PI) / 180)).toFixed(4)
);
const grid = computed(() => {
  const west = Math.floor(x.value / STEP) * STEP;
  const north = Math.floor(y.value / STEP) * STEP;
  let d = "";
  for (let i = -REACH; i <= REACH; i++) {
    d += `M${west + i * STEP} ${north - 30}v70`;
    if (Math.abs(i) < 3) d += `M${west - 60} ${north + i * STEP}h130`;
  }
  return d;
});
</script>

<style lang="scss" scoped>
.locator {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 2 / 1;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: #121812;
}

.locator__grid {
  fill: none;
  stroke: rgb(236 230 214 / 0.09);
  vector-effect: non-scaling-stroke;
}

.locator__dot {
  fill: var(--gold);
  stroke: var(--bg);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.locator__halo {
  fill: rgb(216 174 82 / 0.18);
}

.locator__ping {
  fill: none;
  stroke: var(--gold);
  stroke-width: 1.5;
  opacity: 0;
  vector-effect: non-scaling-stroke;
  transform-box: fill-box;
  transform-origin: center;
}

@include motion {
  .locator__halo {
    transform-box: fill-box;
    transform-origin: center;
    animation: locator-pulse 2.6s $ease-in-out infinite;
  }

  :where(a:hover, a:focus-visible) .locator__ping {
    animation: locator-ping 1.1s $ease-out infinite;
  }
}

@keyframes locator-pulse {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.7);
  }
  50% {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes locator-ping {
  from {
    opacity: 0.9;
    transform: scale(0.6);
  }
  to {
    opacity: 0;
    transform: scale(3.2);
  }
}
</style>
