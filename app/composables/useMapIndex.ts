import type { IndexPayload } from "~~/types/view";

/** Full index for the map: reused from a visited page, or fetched after the first paint. */
export function useMapIndex() {
  const { locale } = useI18n();
  const { data: cached } = useNuxtData<IndexPayload>(`index-${locale.value}`);
  const index = shallowRef<IndexPayload | null>(cached.value ?? null);
  const settled = ref(!!index.value);
  const code = locale.value;

  onMounted(async () => {
    if (index.value) return;
    try {
      index.value = await $fetch<IndexPayload>(`/data/index/${code}.json`, {
        retry: 2,
      });
    } catch {
      index.value = null;
    }
    settled.value = true;
  });

  return { index, settled };
}
