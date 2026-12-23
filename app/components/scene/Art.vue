<template>
  <div
    ref="root"
    class="art"
    :class="{ 'is-running': running, 'art--plain': !scene.frames.length }"
  >
    <template v-if="scene.frames.length">
      <img
        v-for="index in mounted"
        :key="index"
        class="art__frame"
        :class="{
          'is-on': index === current,
          'is-base': index === scene.cover,
        }"
        :src="near ? scene.frames[index]!.src : undefined"
        :srcset="
          near
            ? `${scene.frames[index]!.sm} 640w, ${scene.frames[index]!.src} 1280w`
            : undefined
        "
        :sizes="sizes"
        :alt="index === scene.cover ? alt : ''"
        width="1280"
        height="720"
        :loading="eager && index === scene.cover ? 'eager' : 'lazy'"
        :fetchpriority="eager && index === scene.cover ? 'high' : undefined"
        decoding="async"
      />
      <HeldImage v-if="held" :src="scene.frames[scene.cover]!.src" :alt="alt" />
    </template>
    <svg
      v-else
      class="art__vignette"
      viewBox="0 0 64 56"
      :role="alt ? 'img' : undefined"
      :aria-label="alt || undefined"
      :aria-hidden="alt ? undefined : 'true'"
      v-html="scene.vignette"
    />
  </div>
</template>

<script setup lang="ts">
import type { Scene } from "~/composables/useScenes";

const STEP_MS = 1500;

const props = withDefaults(
  defineProps<{
    scene: Scene;
    /** Cycle the frames: on demand, or by itself while it is on screen. */
    live?: boolean;
    auto?: boolean;
    alt?: string;
    sizes?: string;
    eager?: boolean;
  }>(),
  { alt: "", sizes: "(min-width: 900px) 420px, 92vw" }
);

const root = ref<HTMLElement>();
const { near, held } = useNearImage(root);
const current = ref(props.scene.cover);
const started = ref(false);
const visible = ref(false);
const running = computed(
  () => (props.live || (props.auto && visible.value)) && !reduced.value
);
const reduced = ref(true);
const mounted = computed(() =>
  started.value ? props.scene.frames.map((_, i) => i) : [props.scene.cover]
);

let timer: ReturnType<typeof setInterval> | undefined;
let observer: IntersectionObserver | undefined;

watch(running, (value) => {
  clearInterval(timer);
  if (value && props.scene.frames.length > 1) {
    started.value = true;
    timer = setInterval(() => {
      if (document.hidden) return;
      const next = (current.value + 1) % props.scene.frames.length;
      const image = root.value?.querySelectorAll<HTMLImageElement>("img")[next];
      if (!image) return;
      image.loading = "eager";
      image.decode().then(
        () => {
          if (running.value) current.value = next;
        },
        () => {}
      );
    }, STEP_MS);
  } else {
    current.value = props.scene.cover;
  }
});

onMounted(() => {
  reduced.value = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!props.auto || !root.value) return;
  observer = new IntersectionObserver(
    (entries) => {
      visible.value = entries.some((entry) => entry.isIntersecting);
    },
    { rootMargin: "-22% 0px", threshold: 0.6 }
  );
  observer.observe(root.value);
});

onBeforeUnmount(() => {
  clearInterval(timer);
  observer?.disconnect();
});
</script>

<style lang="scss" scoped>
.art {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  isolation: isolate;
  background: radial-gradient(90% 120% at 50% 100%, #2b2412, #0d0e0a 75%);
}

.art__frame {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform: scale(1.01);
  transition:
    opacity 0.7s linear,
    transform 2.6s linear;

  &.is-on,
  &.is-base {
    opacity: 1;
  }

  &.is-base {
    z-index: 0;
  }

  .is-running &.is-on {
    transform: scale(1.06);
  }
}

.art__vignette {
  position: absolute;
  inset: 12% 0;
  width: 100%;
  height: 76%;
  color: var(--gold);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
