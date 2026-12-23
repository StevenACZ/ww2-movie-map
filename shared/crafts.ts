/** Values of `craft`, `escort`, and `foe` in data/operations, by the unit they fit. */
export const AIR_CRAFTS = [
  "be2",
  "nieuport11",
  "spad13",
  "sopwithCamel",
  "handleyPage",
  "taube",
  "eindecker",
  "albatrosD3",
  "fokkerDr1",
  "fokkerD7",
  "gothaG4",
  "zeppelin",
  "cr32",
  "sm81",
  "sm79",
  "mc202",
  "ju52",
  "bf109",
  "bf110",
  "fw190",
  "me262",
  "he111",
  "ju87",
  "ju88",
  "fw200",
  "hurricane",
  "spitfireMk1",
  "spitfireMk9",
  "swordfish",
  "wellington",
  "lancaster",
  "sunderland",
  "catalina",
  "p40",
  "p38",
  "p47",
  "p51d",
  "b17",
  "b24",
  "b25",
  "b29",
  "c47",
  "wildcat",
  "hellcat",
  "corsair",
  "dauntless",
  "avenger",
  "zero",
  "ki43",
  "ki21",
  "val",
  "kate",
  "betty",
  "i16",
  "yak9",
  "la5",
  "il2",
  "pe2",
] as const;

export const SHIP_CRAFTS = [
  "merchant",
  "tanker",
  "liner",
  "maru",
  "landing",
  "corvette",
  "destroyerWw1",
  "destroyer",
  "destroyerIjn",
  "cruiser",
  "dreadnought",
  "battleship",
  "bismarck",
  "yamato",
] as const;

export const CARRIER_CRAFTS = ["carrierUs", "carrierUk", "carrierIjn"] as const;

export const SUBMARINE_CRAFTS = [
  "uboatWw1",
  "uboatVii",
  "gato",
  "iboat",
  "sClass",
] as const;

export const CRAFT_IDS = [
  ...AIR_CRAFTS,
  ...SHIP_CRAFTS,
  ...CARRIER_CRAFTS,
  ...SUBMARINE_CRAFTS,
] as const;

export type AirCraft = (typeof AIR_CRAFTS)[number];
export type SeaCraft =
  | (typeof SHIP_CRAFTS)[number]
  | (typeof CARRIER_CRAFTS)[number]
  | (typeof SUBMARINE_CRAFTS)[number];
export type CraftId = AirCraft | SeaCraft;
