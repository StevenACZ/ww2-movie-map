import type { IndexPayload, MapPayload } from "~~/types/view";

/** Index for the map: reused from a visited page, or fetched after the first paint. */
export function useMapIndex() {
  const { locale } = useI18n();
  const { data: cached } = useNuxtData<IndexPayload>(`index-${locale.value}`);
  const index = shallowRef<MapPayload | null>(cached.value ?? null);
  const settled = ref(!!index.value);
  const code = locale.value;

  onMounted(async () => {
    if (index.value) return;
    try {
      index.value = await $fetch<MapPayload>(`/data/map/${code}.json`, {
        retry: 2,
      });
    } catch {
      index.value = null;
    }
    settled.value = true;
  });

  return { index, settled };
}
