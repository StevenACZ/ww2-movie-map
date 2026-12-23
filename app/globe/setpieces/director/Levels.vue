<template>
  <div class="lv" :class="{ 'is-dense': dense }">
    <button
      type="button"
      class="lv__mute"
      :aria-pressed="!enabled"
      @click="$emit('toggle')"
    >
      <Icon :name="enabled ? 'sound-on' : 'sound-off'" />
      <span>{{
        enabled ? t("director.soundOff") : t("director.soundOn")
      }}</span>
    </button>
    <div v-for="row in rows" :key="row.key" class="lv__row">
      <button
        v-if="row.key === 'music'"
        type="button"
        class="lv__switch"
        :aria-pressed="musicOn"
        :aria-label="musicOn ? t('director.musicOff') : t('director.musicOn')"
        :disabled="!enabled"
        @click="musicOn = !musicOn"
      >
        {{ row.label }}
      </button>
      <span v-else>{{ row.label }}</span>
      <input
        :aria-label="row.label"
        type="range"
        min="0"
        max="1"
        step="0.05"
        :value="row.value"
        :disabled="!enabled || (row.key === 'music' && !musicOn)"
        :style="{ '--u': row.value }"
        @input="set(row.key, $event)"
      />
    </div>
    <div class="lv__foot">
      <p v-if="score" class="lv__credit">
        <a :href="trackUrl(score)" target="_blank" rel="noopener">{{
          score.title
        }}</a
        >, Kevin MacLeod,
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noopener license"
          >CC BY 4.0</a
        >
      </p>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import { type Score, trackUrl } from "./music";

const props = defineProps<{
  score: Score | null;
  enabled: boolean;
  dense?: boolean;
}>();
defineEmits<{ toggle: [] }>();
const effects = defineModel<number>("effects", { required: true });
const music = defineModel<number>("music", { required: true });
const musicOn = defineModel<boolean>("musicOn", { required: true });
const { t } = useI18n();

const rows = computed(() => [
  {
    key: "effects" as const,
    label: t("director.effects"),
    value: effects.value,
  },
  ...(props.score
    ? [
        {
          key: "music" as const,
          label: t("director.music"),
          value: music.value,
        },
      ]
    : []),
]);

function set(key: "effects" | "music", event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (key === "effects") effects.value = value;
  else music.value = value;
}
</script>

<style lang="scss" scoped>
.lv__mute {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 44px;
  padding: 0 6px;
  font-size: 0.92rem;
  color: var(--text);
  text-align: left;

  svg {
    width: 20px;
    height: 20px;
    color: var(--gold);
  }

  &:focus-visible {
    @include focus-ring;
    outline-offset: -2px;
  }
}

.lv__row {
  display: grid;
  grid-template-columns: 74px 1fr;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 6px;
  font-size: 0.88rem;
  color: var(--muted);
}

.lv__switch {
  min-height: 44px;
  font-size: 0.88rem;
  text-align: left;
  color: var(--faint);
  text-decoration: line-through;

  &[aria-pressed="true"] {
    color: var(--gold-2);
    text-decoration: none;
  }

  &:focus-visible {
    @include focus-ring;
    outline-offset: 0;
  }
}

.lv__credit {
  padding: 2px 6px 4px;
  font-size: 0.74rem;
  line-height: 1.4;
  color: var(--faint);

  a {
    text-decoration: underline;

    @media (pointer: coarse) {
      display: inline-block;
      min-width: 44px;
      padding-block: 15px;
    }
  }
}

.lv.is-dense {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  column-gap: 6px;

  .lv__mute {
    grid-row: span 2;
    justify-content: center;
    padding: 0;

    span {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .lv__row {
    grid-template-columns: 62px minmax(0, 1fr);
  }

  .lv__foot {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    justify-content: flex-end;
  }

  .lv__credit {
    flex: 1;
    min-width: 0;
    padding-block: 0;

    a {
      padding-block: 12px;
      margin-block: -12px;
    }
  }
}

input {
  width: 100%;
  height: 32px;
  margin: 0;
  background: none;
  appearance: none;
  cursor: pointer;

  @media (pointer: coarse) {
    height: 44px;
  }

  &::-webkit-slider-runnable-track {
    height: 5px;
    border-radius: 3px;
    background: linear-gradient(
      90deg,
      var(--gold) calc(var(--u) * 100%),
      rgb(236 230 214 / 0.18) 0
    );
  }

  &::-moz-range-track {
    height: 5px;
    border-radius: 3px;
    background: rgb(236 230 214 / 0.18);
  }

  &::-moz-range-progress {
    height: 5px;
    border-radius: 3px;
    background: var(--gold);
  }

  &::-webkit-slider-thumb {
    width: 16px;
    height: 16px;
    margin-top: -5.5px;
    border-radius: 50%;
    background: var(--gold-2);
    appearance: none;
  }

  &::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border: 0;
    border-radius: 50%;
    background: var(--gold-2);
  }

  &:focus-visible {
    @include focus-ring;
  }

  &:disabled {
    opacity: 0.4;
  }
}
</style>
