import { toMonths } from "~~/shared/utils/time";

export type SetPieceId =
  | "messines"
  | "dunkirk"
  | "pearl-harbor"
  | "midway"
  | "d-day"
  | "hiroshima"
  | "nagasaki"
  | "stalingrad"
  | "trinity"
  | "bombing-of-berlin"
  | "battle-of-britain"
  | "remagen"
  | "battle-of-kursk"
  | "iwo-jima"
  | "fall-of-berlin";

export interface SetPieceMeta {
  id: SetPieceId;
  date: string;
  at: [number, number];
  clock: string;
  era: "ww1" | "ww2";
  event?: string;
  duration: number;
  beats: number[];
  stills: number[];
  vignette: string;
}

export const SET_PIECES: SetPieceMeta[] = [
  {
    id: "messines",
    event: "battle-of-messines",
    date: "1917-06-07",
    at: [2.8617, 50.7758],
    clock: "03:10",
    era: "ww1",
    duration: 68,
    beats: [0, 6.5, 12, 19, 21.5, 29, 34.5, 42, 48.5, 54.5],
    stills: [3, 9.5, 16.4, 20.2, 25.6, 31.2, 39.35, 44.8, 49.4, 63],
    vignette:
      '<path d="M4 44h56" stroke-width="2"/><path d="M4 44c8-4 14-6 22-6s16 3 34 6" fill="currentColor" fill-opacity=".18"/><path d="M14 40c-2-8 2-14 6-16-1 4 2 6 4 4 0-5 3-9 7-10-2 5 1 8 3 7 1-4 4-6 7-6-3 4-1 8 1 9 2-3 5-3 7-2-4 3-4 10-6 14" fill="currentColor" fill-opacity=".35"/><path d="M8 40c1-3 3-4 5-4M50 40c1-3 3-4 5-4" />',
  },
  {
    id: "dunkirk",
    event: "dunkirk-evacuation",
    date: "1940-05-26",
    at: [2.3764, 51.0378],
    clock: "",
    era: "ww2",
    duration: 74,
    beats: [0, 10, 20, 33, 44, 56, 65],
    stills: [1.8, 12.5, 22.5, 41, 49.1, 58.2, 71],
    vignette:
      '<path d="M4 46c6 2 10 2 16 0s10-2 16 0 10 2 16 0 6-2 8-1" /><path d="M14 40h14l-3 4H17z" fill="currentColor" fill-opacity=".35"/><path d="M36 38h16l-3 5H39z" fill="currentColor" fill-opacity=".35"/><path d="M21 40v-8l5 6M44 38v-7" /><path d="M50 10c-4 2-5 6-3 10s0 8-4 10M56 8c-3 3-3 7-1 10" stroke-width="2.4" opacity=".7"/>',
  },
  {
    id: "battle-of-britain",
    event: "battle-of-britain",
    date: "1940-09-15",
    at: [0.0325, 51.3308],
    clock: "11:05",
    era: "ww2",
    duration: 67,
    beats: [0, 6, 12, 18, 23, 26, 33, 39.5, 45.5, 51, 58, 62.2],
    stills: [4.5, 8.6, 16, 22.7, 25.2, 30.4, 37.4, 44, 48, 56.4, 59.6, 65],
    vignette:
      '<path d="M4 46h56" /><path d="M4 46v-9l9-2 5 3 8-1 6 4 9 1 5 4z" fill="currentColor" fill-opacity=".18"/><g transform="rotate(-28 36 23)"><path d="M36 6c1.6 0 2.2 3 2.2 7l-.8 19h-2.8l-.8-19c0-4 .6-7 2.2-7z" fill="currentColor" fill-opacity=".35"/><path d="M34 15c-9 0-17 1.8-17 4s8 4 17 4.6M38 15c9 0 17 1.8 17 4s-8 4-17 4.6" fill="currentColor" fill-opacity=".35"/><path d="M35 29c-4 0-6 1-6 2s3 1.5 6 1.5M37 29c4 0 6 1 6 2s-3 1.5-6 1.5" /></g><path d="M7 26c5-9 13-9 13-3s-9 5-7-2S22 9 27 6" stroke-opacity=".45"/>',
  },
  {
    id: "pearl-harbor",
    event: "attack-on-pearl-harbor",
    date: "1941-12-07",
    at: [-157.9536, 21.3619],
    clock: "07:55",
    era: "ww2",
    duration: 62,
    beats: [0, 8, 14, 28, 41, 51],
    stills: [2.8, 10, 17.5, 33.6, 45, 57],
    vignette:
      '<path d="M6 44h52" /><path d="M10 44l3-5h34l4 5" fill="currentColor" fill-opacity=".3"/><path d="M22 39v-6h6v6M31 39v-9h4v9" /><path d="M42 14l10-3-4 4M20 18l12-2-4 4" /><path d="M36 38c2-8 8-12 12-22" stroke-width="2.4" opacity=".6"/>',
  },
  {
    id: "midway",
    event: "battle-of-midway",
    date: "1942-06-04",
    at: [-177.35, 28.2075],
    clock: "10:25",
    era: "ww2",
    duration: 64,
    beats: [0, 7, 14.5, 25.8, 41, 52],
    stills: [4.5, 13.9, 17, 33, 49, 53],
    vignette:
      '<path d="M6 46h52" /><path d="M8 46l4-4h40l4 4" fill="currentColor" fill-opacity=".3"/><path d="M40 42v-5h4v5" /><path d="M24 8l2 10M20 12l12-2M28 22l2 10" /><path d="M22 40c0-6 4-8 4-14" stroke-width="2.4" opacity=".6"/>',
  },
  {
    id: "stalingrad",
    event: "battle-of-stalingrad",
    date: "1942-11-19",
    at: [44.5147, 48.7086],
    clock: "07:20",
    era: "ww2",
    duration: 75,
    beats: [0, 6.5, 13, 19.5, 31, 37.5, 43, 49.5, 56, 64],
    stills: [4.1, 9.2, 18.4, 27.6, 36.6, 41.6, 47, 53, 61, 69],
    vignette:
      '<path d="M4 46h56" /><path d="M6 46V22l5 3v-5l6 2v8l5-4v20" fill="currentColor" fill-opacity=".3"/><path d="M10 30h3v5h-3zM16 34h3v5h-3z" /><path d="M30 46c5-7 21-8 28 0" /><path d="M42 41l1-13c-2-1-3-3-3-5l-2-13 4 12h5l7-2-6 5 3 16z" fill="currentColor" fill-opacity=".35"/><circle cx="44.5" cy="19.5" r="2" />',
  },
  {
    id: "battle-of-kursk",
    event: "battle-of-kursk",
    date: "1943-07-12",
    at: [36.7364, 51.0364],
    clock: "",
    era: "ww2",
    duration: 71.5,
    beats: [0, 10, 14.8, 20.2, 24.8, 29.8, 35.2, 40.4, 46.6, 53.2, 57.6, 63],
    stills: [7, 13.5, 17.3, 23.5, 26, 33.5, 37.1, 45, 52.6, 56.2, 60.6, 67.5],
    vignette:
      '<path d="M2 50h60" /><path d="M9 38l5-6h27l11 5-3 5H12z" fill="currentColor" fill-opacity=".35"/><path d="M20 32l4-8h11l5 8z" fill="currentColor" fill-opacity=".35"/><path d="M38 28h22" stroke-width="2"/><path d="M12 42h37c3 0 4 2 3 4s-3 4-5 4H15c-3 0-5-2-5-4s0-4 2-4z" /><circle cx="17" cy="46" r="2.6"/><circle cx="24.5" cy="46" r="2.6"/><circle cx="32" cy="46" r="2.6"/><circle cx="39.5" cy="46" r="2.6"/><circle cx="46" cy="45.4" r="2.2"/><path d="M4 22c3-4 8-3 10-6s6-4 9-2" opacity=".6"/>',
  },
  {
    id: "bombing-of-berlin",
    event: "bombing-of-berlin",
    date: "1943-11-22",
    at: [13.335, 52.505],
    clock: "20:00",
    era: "ww2",
    duration: 72,
    beats: [0, 6, 12, 18, 23.5, 31, 36, 41.5, 49, 55, 62],
    stills: [5.2, 10, 16.8, 19, 27.5, 33.2, 39.8, 43.5, 50.4, 60.6, 66],
    vignette:
      '<path d="M4 46h56" /><path d="M20 46V25l3-6 2 3 3-7 3 5 2-2 3 7v21z" fill="currentColor" fill-opacity=".35"/><path d="M26 46v-5c0-3 4-3 4 0v5M26 28h1.5v6H26zM29 28h1.5v6H29z" /><path d="M43 46V15l3-2 3 2v31" fill="currentColor" fill-opacity=".18"/><path d="M43 22h6M43 29h6M43 36h6M46 13v33" /><path d="M12 46L5 8M14 46l4-38M55 46l4-38" stroke-opacity=".45"/>',
  },
  {
    id: "d-day",
    event: "d-day",
    date: "1944-06-06",
    at: [-0.8686, 49.3689],
    clock: "00:16",
    era: "ww2",
    duration: 74,
    beats: [0, 9.5, 19.5, 25.5, 31.5, 36.5, 50, 57, 64],
    stills: [2.5, 17.5, 23, 28.95, 34.5, 42.2, 55.5, 62, 71],
    vignette:
      '<path d="M4 34c10 3 22 3 30 0s18-3 26 0" /><path d="M4 46h56" /><path d="M10 44l2-4h10v4zM28 44l2-4h10v4zM46 44l2-4h10v4z" fill="currentColor" fill-opacity=".35"/><circle cx="18" cy="12" r="4" /><path d="M14 12l4 8 4-8M44 8l3 6 3-6" />',
  },
  {
    id: "iwo-jima",
    event: "battle-of-iwo-jima",
    date: "1945-02-19",
    at: [141.2889, 24.7503],
    clock: "09:00",
    era: "ww2",
    duration: 75,
    beats: [0, 6, 11.5, 16, 27.2, 32.8, 38.8, 44.8, 50, 55.5, 62.7, 67.7],
    stills: [3, 9, 13.25, 26.5, 29.4, 36.5, 43.2, 47.4, 52, 58.9, 67.3, 70],
    vignette:
      '<path d="M4 50c6-2 8-3 12-6 8-6 12-9 20-9s12 3 18 9c2 3 4 4 6 6z" fill="currentColor" fill-opacity=".3"/><path d="M27 37L40 12" stroke-width="2"/><path d="M39 13c5-3 8 2 14-1l-4 9c-5 2-8-2-13 1z" fill="currentColor" fill-opacity=".35"/><path d="M29 35c-3-1-5 1-5 4M31 31c-4-1-7 1-7 4M35 37c-1-3-3-4-5-3" /><path d="M2 56c5-3 9 3 15 0s9 3 15 0 9 3 15 0 9 3 15 0" />',
  },
  {
    id: "remagen",
    event: "battle-of-remagen",
    date: "1945-03-07",
    at: [7.2442, 50.5793],
    clock: "16:00",
    era: "ww2",
    duration: 62,
    beats: [0, 4, 7.4, 12.6, 16.5, 23.8, 34.6, 37.8, 42.8, 47.2, 58],
    stills: [2.5, 5.2, 7.95, 14.4, 18.1, 26, 35.6, 39.3, 45.2, 51.9, 60],
    vignette:
      '<path d="M2 40h60M14 40C22 18 42 18 50 40M14 40c8-14 28-14 36 0M20 40v-9M26 40V26M32 40V24M38 40V26M44 40v-9" /><path d="M4 40V24h6v16zM54 40V24h6v16z" fill="currentColor" fill-opacity=".35"/><path d="M12 40h5v8h-5zM47 40h5v8h-5z" fill="currentColor" fill-opacity=".3"/><path d="M2 50c5-3 9 3 15 0s9 3 15 0 9 3 15 0 9 3 15 0" />',
  },
  {
    id: "fall-of-berlin",
    event: "battle-of-berlin",
    date: "1945-04-30",
    at: [13.3761, 52.5186],
    clock: "",
    era: "ww2",
    duration: 73,
    beats: [0, 6, 11.5, 17.5, 22, 27, 34, 38.5, 44.5, 50, 55.5, 60.5, 64.5],
    stills: [
      3, 9.4, 12.6, 20.9, 25.4, 31.5, 36, 43.5, 46.5, 52, 57.4, 63.6, 71.5,
    ],
    vignette:
      '<path d="M3 46h58" /><path d="M6 46V28h9v5h34v-5h9v18z" fill="currentColor" fill-opacity=".3"/><path d="M22 33l10-6 10 6M25 46V35M30 46V35M34 46V35M39 46V35" /><path d="M23 26c0-14 18-14 18 0M28 26c0-7 1-10 4-11 3 1 4 4 4 11M32 15v-4" />',
  },
  {
    id: "trinity",
    event: "trinity-test",
    date: "1945-07-16",
    at: [-106.4753, 33.6772],
    clock: "05:29",
    era: "ww2",
    duration: 76,
    beats: [0, 5, 10, 19, 26.5, 37, 49.5, 58.6, 63.6, 69],
    stills: [2, 8, 13.05, 21, 28.6, 42, 56.6, 62, 64.6, 73],
    vignette:
      '<path d="M4 48h56" /><path d="M12 48l5-30h6l5 30M14 38h12M15.5 29h9M14 38l11-9M26 38l-10.5-9" /><path d="M15 18h10v-6H15z" fill="currentColor" fill-opacity=".35"/><path d="M36 48a11 11 0 0 1 22 0z" fill="currentColor" fill-opacity=".35"/><path d="M47 31v-7M37 35l-4-5M57 35l4-5" />',
  },
  {
    id: "hiroshima",
    event: "atomic-bombing-of-hiroshima",
    date: "1945-08-06",
    at: [132.4536, 34.3956],
    clock: "08:15",
    era: "ww2",
    duration: 74,
    beats: [0, 8.8, 17.4, 25, 38, 51.5, 61.5],
    stills: [6.8, 15, 19, 29.6, 43.5, 59, 68],
    vignette:
      '<path d="M4 48h56" /><path d="M28 48c1-8 1-16 0-22h8c-1 6-1 14 0 22z" fill="currentColor" fill-opacity=".3"/><path d="M16 22c-6 0-8-8-2-10 1-6 9-8 13-4 3-4 11-3 12 2 6-1 10 6 5 10 3 4-2 8-7 6-4 3-15 3-21-4z" fill="currentColor" fill-opacity=".35"/><path d="M18 40c5-2 23-2 28 0" />',
  },
  {
    id: "nagasaki",
    event: "atomic-bombing-of-nagasaki",
    date: "1945-08-09",
    at: [129.8636, 32.7736],
    clock: "11:02",
    era: "ww2",
    duration: 76,
    beats: [0, 8.8, 17.6, 26, 39.2, 52.5, 64],
    stills: [7.6, 15.5, 19.4, 31, 44, 57, 70],
    vignette:
      '<path d="M4 48l10-10 8 6 10-4 10 4 8-6 10 10" /><path d="M29 44c1-8 1-14 0-20h6c-1 6-1 12 0 20z" fill="currentColor" fill-opacity=".3"/><path d="M18 22c-5-1-6-7-1-9 2-5 9-6 12-2 4-3 10-1 10 3 5 0 7 6 3 8 1 4-4 6-8 4-4 2-12 2-16-4z" fill="currentColor" fill-opacity=".35"/>',
  },
];

export function beatAt(meta: SetPieceMeta, t: number): number {
  let index = 0;
  for (let i = 0; i < meta.beats.length; i++)
    if (t >= meta.beats[i]!) index = i;
  return index;
}

export const SET_PIECE_BY_EVENT = new Map(
  SET_PIECES.flatMap((piece) =>
    piece.event ? [[piece.event, piece.id] as const] : []
  )
);

export function featuredPiece(time: number): SetPieceMeta | null {
  let best: SetPieceMeta | null = null;
  let gap = Infinity;
  for (const piece of SET_PIECES) {
    const diff = time - toMonths(piece.date);
    if (diff < -1 || diff > 3) continue;
    if (Math.abs(diff) < gap) {
      gap = Math.abs(diff);
      best = piece;
    }
  }
  return best;
}
