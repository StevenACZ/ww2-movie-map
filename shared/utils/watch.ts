import type { OfferType, WatchRegions } from "../../types/watch";

export const WATCH_COUNTRIES = [
  "PE",
  "MX",
  "ES",
  "AR",
  "CO",
  "CL",
  "US",
] as const;
export const OTHER_COUNTRY = "ZZ";
export const WATCH_RANK: OfferType[] = ["free", "ads", "sub", "rent", "buy"];

export function offeredIn(where: WatchRegions, region: string): boolean {
  return where === "*" || where.includes(region);
}

export function offerUrl(url: string, region: string): string {
  const code = region === OTHER_COUNTRY ? "US" : region;
  return url.replace("{cc}", code.toLowerCase()).replace("{CC}", code);
}
