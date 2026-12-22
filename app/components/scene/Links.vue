<template>
  <ul v-if="scene || shorts.length" class="links">
    <li v-if="scene">
      <NuxtLinkLocale :to="`/events/${scene.id}`" class="link">
        <span class="link__thumb">
          <img
            v-if="cover"
            :src="cover.sm"
            alt=""
            width="640"
            height="360"
            loading="lazy"
            decoding="async"
          />
          <Icon v-if="scene.playable" name="play" />
        </span>
        <span class="link__copy">
          <strong>{{
            t(scene.playable ? "scenes.play" : "scenes.story")
          }}</strong>
          <span>{{
            scene.playable ? duration(scene.duration) : t("scenes.minute")
          }}</span>
        </span>
      </NuxtLinkLocale>
    </li>
    <li v-for="short in shorts" :key="short.id">
      <a
        :href="shortUrl(short.youtubeId)"
        target="_blank"
        rel="noopener"
        class="link"
      >
        <span class="link__thumb link__thumb--tall">
          <img
            :src="short.cover"
            alt=""
            width="405"
            height="720"
            loading="lazy"
            decoding="async"
          />
          <Icon name="play" />
        </span>
        <span class="link__copy">
          <strong>{{ short.title }}</strong>
          <span>{{ t("shorts.watch") }}</span>
        </span>
        <span class="visually-hidden">{{ t("common.external") }}</span>
      </a>
    </li>
  </ul>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ event: string; limit?: number }>(), {
  limit: 1,
});

const { t } = useI18n();
const { sceneOfEvent, duration } = useScenes();
const { shortsAbout } = useShorts();

const scene = computed(() => sceneOfEvent(props.event));
const cover = computed(() => scene.value?.frames[scene.value.cover]);
const shorts = computed(() => shortsAbout([props.event], props.limit));
</script>

<style lang="scss" scoped>
.links {
  display: grid;
  gap: 8px;
  margin-top: 16px;
  list-style: none;
}

.link {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 64px;
  padding: 6px;
  border-radius: 12px;
  background: rgb(236 230 214 / 0.05);
  transition: background-color 0.2s $ease-out;

  &:hover {
    background: rgb(236 230 214 / 0.1);
  }
}

.link__thumb {
  position: relative;
  flex: none;
  width: 92px;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 8px;
  background: var(--surface-2);

  &--tall {
    width: 52px;
    height: 68px;
    margin-inline: 20px;
    aspect-ratio: auto;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  svg {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 28px;
    height: 28px;
    padding: 7px;
    translate: -50% -50%;
    border-radius: 50%;
    background: var(--gold);
    color: #17130a;
  }
}

.link__copy {
  display: grid;
  gap: 2px;
  min-width: 0;
  padding-right: 8px;
  font-size: 0.86rem;
  color: var(--muted);

  strong {
    font-family: var(--font-display);
    font-size: 1.16rem;
    line-height: 1.16;
    color: var(--text);
  }
}
</style>
