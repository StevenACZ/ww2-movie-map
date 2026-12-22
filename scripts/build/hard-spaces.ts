import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const COPY = [`${ROOT}data/`, `${ROOT}i18n/locales/`];
const HARD = "\u00a0";

export function hardSpaces(text: string): string {
  return text
    .replace(/EE\. UU\./g, `EE.${HARD}UU.`)
    .replace(/(?<![\w.,])\d{1,3}(?: \d{3})+(?!\d)/g, (number) =>
      number.replaceAll(" ", HARD)
    );
}

/** Keeps "EE. UU." and "338 226" on one line in every JSON text of the site. */
export function hardSpacesPlugin() {
  return {
    name: "hard-spaces",
    enforce: "pre" as const,
    load(id: string) {
      const [file = "", query] = id.split("?");
      if (!file.endsWith(".json") || query?.match(/^(raw|url)\b/)) return null;
      if (!COPY.some((folder) => file.startsWith(folder))) return null;
      return hardSpaces(readFileSync(file, "utf8"));
    },
  };
}
