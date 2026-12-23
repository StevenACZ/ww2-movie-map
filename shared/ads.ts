export type AdPlace = "film" | "event" | "era" | "place";

/**
 * Every AdSense setting lives here. Without `client` the site has no ads,
 * keeps its closed CSP, and never contacts Google.
 */
export const ADS: {
  /** Publisher id: "ca-pub-" and 16 digits. */
  client: string;
  /** Id of the display unit of each page type; an empty one shows no ad. */
  slots: Record<AdPlace, string>;
  /** Asks Google for test ads, which never pay or count. */
  test: boolean;
  /** Adds 'unsafe-eval' to the CSP. */
  unsafeEval: boolean;
} = {
  client: "ca-pub-7950695633803514",
  slots: {
    film: "9722779364",
    event: "7317117030",
    era: "9103832269",
    place: "7790750598",
  },
  test: false,
  unsafeEval: false,
};

/** Pages with less text of their own than this carry no ad. */
export const AD_MIN_WORDS = 120;

const CLIENT = /^ca-pub-\d{16}$/;
const SLOT = /^\d{6,12}$/;

export const ADS_ON =
  CLIENT.test(ADS.client) &&
  Object.values(ADS.slots).some((id) => SLOT.test(id));

export function adUnit(
  place: AdPlace,
  text: (string | undefined)[]
): string | undefined {
  if (!ADS_ON || !SLOT.test(ADS.slots[place])) return undefined;
  const words = text.join(" ").split(/\s+/).filter(Boolean).length;
  return words >= AD_MIN_WORDS ? ADS.slots[place] : undefined;
}

/** What is wrong with the ids, for the checks. */
export function adErrors(): string[] {
  const filled = Object.entries(ADS.slots).filter(([, id]) => id);
  return [
    ...(ADS.client && !CLIENT.test(ADS.client)
      ? [`client "${ADS.client}" is not ca-pub- and 16 digits`]
      : []),
    ...filled
      .filter(([, id]) => !SLOT.test(id))
      .map(([place, id]) => `slot ${place} "${id}" is not a unit id`),
    ...(filled.length && !ADS.client
      ? ["there are slots without a client"]
      : []),
    ...(ADS.client && !filled.length
      ? ["there is a client without slots"]
      : []),
  ];
}
