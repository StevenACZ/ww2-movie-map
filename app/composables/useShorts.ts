import file from "~~/data/shorts.json";
import type { Locale } from "~~/types/data";
import type { Short } from "~~/types/scenes";

interface ShortSource extends Omit<Short, "title" | "hook"> {
  title: Record<Locale, string>;
  hook: Record<Locale, string>;
}

const SHORTS = file as ShortSource[];

export function useShorts() {
  const { locale } = useI18n();

  const shorts = computed<Short[]>(() =>
    SHORTS.map((short) => ({
      ...short,
      title: short.title[locale.value as Locale],
      hook: short.hook[locale.value as Locale],
    }))
  );

  function shortsAbout(topics: (string | undefined)[], limit = 4) {
    return shorts.value
      .map((short) => ({
        short,
        hits: topics.filter((topic) => topic && short.topics.includes(topic))
          .length,
      }))
      .filter(({ hits }) => hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, limit)
      .map(({ short }) => short);
  }

  return { shorts, shortsAbout };
}

export function shortUrl(youtubeId: string) {
  return `https://www.youtube.com/shorts/${youtubeId}`;
}
