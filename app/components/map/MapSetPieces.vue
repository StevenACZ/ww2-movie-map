<template>
  <div class="sp" :class="{ 'is-playing': !!active }">
    <Director
      v-if="active && meta && player"
      :key="`${active}-${run}`"
      :meta="meta"
      :player="player"
      :bus="bus"
      :marks="marks"
      :beat="beat"
      :playing="playing"
      :still="still"
      :free="free"
      :over="over"
      :ready="ready"
    />
  </div>
</template>

<script setup lang="ts">
import { watch as watchSound } from "vue";
import type { GlobeContext } from "~/globe/engine";
import { SET_PIECES, type SetPieceId } from "~/globe/setpieces/catalog";
import type { Mark } from "~/globe/setpieces/director/marks";
import type { DirectorBus } from "~/globe/setpieces/director/state";
import type {
  PlayerHooks,
  SetPiecePlayer,
  StartOptions,
} from "~/globe/setpieces/player";
import { toMonths } from "~~/shared/utils/time";

const loadDirector = () => import("~/globe/setpieces/director/Director.vue");
const loadPlayer = () => import("~/globe/setpieces/player");
const Director = defineAsyncComponent(loadDirector);

const props = defineProps<{
  context: () => GlobeContext | null;
}>();
const emit = defineEmits<{
  time: [value: number];
  start: [id: SetPieceId];
  closing: [];
  end: [];
}>();

const sound = useSound();

const active = ref<SetPieceId | null>(null);
const run = ref(0);
const playing = ref(false);
const still = ref(false);
const free = ref(false);
const over = ref(false);
const ready = ref(false);
const beat = ref(0);
const marks = shallowRef<readonly Mark[]>([]);
const player = shallowRef<SetPiecePlayer | null>(null);
const bus: DirectorBus = { frame: null, tap: null };
let wanted: { id: SetPieceId; options: StartOptions } | null = null;
let loading = false;
let opener: Element | null = null;

watchSound(sound.enabled, (enabled) => player.value?.setSound(enabled));

const meta = computed(
  () => SET_PIECES.find((piece) => piece.id === active.value) ?? null
);

const hooks: PlayerHooks = {
  frame: (time, duration) => bus.frame?.(time, duration),
  tap: (touch) => bus.tap?.(touch),
  beat: (index) => (beat.value = index),
  state: (value) => (playing.value = value),
  camera: (value) => (free.value = value),
  finished: (value) => (over.value = value),
  marks: (value) => (marks.value = value),
  ready: () => (ready.value = true),
  closing: () => emit("closing"),
  end() {
    active.value = null;
    playing.value = false;
    emit("end");
    void nextTick(() => giveBack());
  },
};

function giveBack(tries = 24) {
  const now = document.activeElement;
  if (active.value || !(opener instanceof HTMLElement) || !opener.isConnected)
    return;
  if (now && now !== document.body && now !== opener) return;
  opener.focus({ preventScroll: true });
  if (document.activeElement !== opener && tries > 0)
    setTimeout(() => giveBack(tries - 1), 50);
}

async function watch(id: SetPieceId, options: StartOptions = {}) {
  const context = props.context();
  if (!context || !isPlayable(id)) return;
  if (!active.value) opener = document.activeElement;
  wanted = { id, options };
  if (loading) return;
  loading = true;
  try {
    const [{ SetPiecePlayer }] = await Promise.all([
      loadPlayer(),
      loadDirector(),
    ]);
    if (wanted) player.value ??= new SetPiecePlayer(context, hooks);
  } catch (error) {
    console.error(error);
    wanted = null;
    emit("end");
  } finally {
    loading = false;
  }
  const next = wanted;
  wanted = null;
  const piece = SET_PIECES.find((entry) => entry.id === next?.id);
  if (!next || !piece || !player.value) return;
  still.value = context.reducedMotion;
  beat.value = 0;
  free.value = false;
  over.value = false;
  ready.value = false;
  marks.value = piece.beats.map((at, index) => ({
    at,
    beat: index,
    opens: true,
  }));
  run.value++;
  active.value = piece.id;
  emit("time", toMonths(piece.date));
  emit("start", piece.id);
  player.value.start(piece.id, sound.enabled.value, next.options);
}

function close() {
  wanted = null;
  player.value?.close();
}

defineExpose({ watch, close });

/** The first touch brings the player, so a scene opens without that wait. */
function prepare() {
  setTimeout(() => {
    void Promise.all([loadPlayer(), loadDirector()]).catch(() => {});
  }, 1500);
}

onMounted(() =>
  window.addEventListener("pointerdown", prepare, { once: true, passive: true })
);

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", prepare);
  wanted = null;
  player.value?.dispose();
  player.value = null;
});
</script>

<style lang="scss" scoped>
.sp {
  position: absolute;
  inset: 0;
  z-index: 32;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
}
</style>
