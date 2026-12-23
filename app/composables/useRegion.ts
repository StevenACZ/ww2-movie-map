const STORAGE_KEY = "ww2_region";

const ZONES: Record<string, RegExp> = {
  PE: /^America\/Lima$/,
  MX: /^America\/(Mexico_City|Cancun|Merida|Monterrey|Matamoros|Chihuahua|Ciudad_Juarez|Ojinaga|Mazatlan|Bahia_Banderas|Hermosillo|Tijuana)$/,
  ES: /^(Europe\/Madrid|Africa\/Ceuta|Atlantic\/Canary)$/,
  AR: /^America\/(Argentina\/.+|Buenos_Aires)$/,
  CO: /^America\/Bogota$/,
  CL: /^(America\/(Santiago|Punta_Arenas|Coyhaique)|Pacific\/Easter)$/,
  US: /^(America\/(New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|(Indiana|Kentucky|North_Dakota)\/.+)|Pacific\/Honolulu)$/,
};

function savedRegion(): string | undefined {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && /^[A-Z]{2}$/.test(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

function detectRegion(): string | undefined {
  const saved = savedRegion();
  if (saved) return saved;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const known = Object.keys(ZONES).find((code) => ZONES[code]!.test(zone));
  if (known) return known;
  if (!zone || /^(UTC|GMT|Etc\/)/.test(zone)) return undefined;
  const codes: readonly string[] = WATCH_COUNTRIES;
  const spoken = navigator.languages
    .map((tag) => /-([A-Z]{2})$/.exec(tag)?.[1])
    .find((code) => code && !codes.includes(code));
  return spoken ?? OTHER_COUNTRY;
}

/** Country whose offers are shown: saved choice, then time zone, then the default of the language. */
export function useRegion() {
  const { locale, t } = useI18n();
  const region = useState<string>("watch-region", () =>
    locale.value === "es" ? "PE" : "US"
  );
  const settled = useState("watch-region-settled", () => false);

  onMounted(() => {
    if (settled.value) return;
    settled.value = true;
    region.value = detectRegion() ?? region.value;
  });

  function choose(code: string) {
    region.value = code;
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      return;
    }
  }

  function regionName(code: string): string {
    if (code === OTHER_COUNTRY) return t("watch.otherCountry");
    try {
      return (
        new Intl.DisplayNames([locale.value], { type: "region" }).of(code) ??
        code
      );
    } catch {
      return code;
    }
  }

  return { region, choose, regionName };
}
