const SEARCH_PATHS: Record<string, string[]> = {
  buscar: "AR BO CL CO CR DO EC ES GT HN MX NI PA PE PY SV UY VE".split(" "),
  busca: ["BR", "PT"],
  cerca: ["IT"],
  recherche: ["BE", "FR"],
  search: "AU CA DK IE IN NL NO NZ PL SE US ZA".split(" "),
  Suche: ["AT", "CH", "DE"],
};

/** JustWatch names its search page in the language of each country and answers 404 to any other. */
export function justWatchSearch(region: string, title: string): string {
  const path = Object.keys(SEARCH_PATHS).find((key) =>
    SEARCH_PATHS[key]!.includes(region)
  );
  const page =
    region === "GB"
      ? "uk/search"
      : path
        ? `${region.toLowerCase()}/${path}`
        : "us/search";
  return `https://www.justwatch.com/${page}?q=${encodeURIComponent(title)}`;
}
