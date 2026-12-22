type Credited = { author: string; license: string };

export function usePhotoCredit(photo: () => Credited | null | undefined) {
  const { t } = useI18n();
  const author = computed(() => {
    const name = photo()?.author ?? "";
    return /^(anonymous )?unknown/i.test(name)
      ? t("timelinePage.unknownAuthor")
      : name;
  });
  const license = computed(() => {
    const name = photo()?.license ?? "";
    return /^(public domain|pd-us)$/i.test(name)
      ? t("timelinePage.publicDomain")
      : name;
  });
  return { author, license };
}
