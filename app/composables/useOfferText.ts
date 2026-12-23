import type { WatchChoice } from "~/utils/watch";

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function useOfferText() {
  const { t, locale } = useI18n();

  function platformName({ id, name }: { id: string; name: string }): string {
    return ["free", "rent", "buy"].includes(id) ? t(`watch.${id}`) : name;
  }

  function platformPhrase(platform: { id: string; name: string }): string {
    return ["free", "rent", "buy"].includes(platform.id)
      ? t(`watch.phrase.${platform.id}`)
      : t("watch.phrase.on", { name: platform.name });
  }

  function language(code: string): string {
    try {
      return (
        new Intl.DisplayNames([locale.value], { type: "language" }).of(code) ??
        code
      );
    } catch {
      return code;
    }
  }

  function languages(option: { audio?: string; subs?: string[] }): string {
    const audio = option.audio
      ? t("watch.audio", { language: language(option.audio) })
      : "";
    const subs = option.subs?.length
      ? t("watch.subs", {
          languages: option.subs.map(language).join(", "),
        })
      : "";
    return [audio, subs].filter(Boolean).join(", ");
  }

  function spoken({ versions }: WatchChoice): string {
    const { audio, subs } = versions[0]!;
    if (!audio || audio === locale.value) return "";
    if (subs?.includes(locale.value))
      return languages({ subs: [locale.value] });
    const text = languages({ audio });
    return locale.value === "es" ? lowerFirst(text) : text;
  }

  function offerText(choice: WatchChoice): { main: string; sub: string } {
    const { type, name, price } = choice;
    if (type === "sub") return { main: name, sub: t("watch.sub") };
    if (type === "free" || type === "ads")
      return {
        main: t(`watch.${type}`),
        sub: [t("watch.on", { name }), spoken(choice)]
          .filter(Boolean)
          .join(", "),
      };
    return {
      main: price ?? t(`watch.${type}`),
      sub: t(`watch.${type}On`, { name }),
    };
  }

  return { offerText, languages, platformName, platformPhrase };
}
