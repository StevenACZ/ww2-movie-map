import type { WatchIndex } from "~~/types/view";

export interface PlatformMark {
  id: string;
  name: string;
  image?: string;
}

const STORE = "apple-tv";
const MARK_LIMIT = 3;

export function useWatchIndex() {
  const { region } = useRegion();
  const { data } = useFetch<WatchIndex>("/api/watch", {
    key: "watch-index",
    dedupe: "defer",
  });

  const platforms = computed(() => data.value?.platforms ?? []);

  function platformsOf(title: string): string[] {
    return platformsIn(data.value?.titles[title], region.value);
  }

  function marksOf(title: string): PlatformMark[] {
    const ids = platformsOf(title);
    const marks: PlatformMark[] = platforms.value
      .filter(({ id }) => ids.includes(id) && !["rent", "buy"].includes(id))
      .map(({ id, name, logo }) => ({ id, name, image: logo }));
    if (ids.includes("rent") || ids.includes("buy"))
      marks.push({ id: STORE, name: "Apple TV Store" });
    return marks.slice(0, MARK_LIMIT);
  }

  return { platforms, platformsOf, marksOf };
}
