import type { WatchIndex } from "~~/types/view";

export interface PlatformMark {
  id: string;
  name: string;
  image?: string;
}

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
    return platforms.value
      .filter(({ id }) => ids.includes(id))
      .slice(0, MARK_LIMIT)
      .map(({ id, name, logo }) => ({ id, name, image: logo }));
  }

  return { platforms, platformsOf, marksOf };
}
