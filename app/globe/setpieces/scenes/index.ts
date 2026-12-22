import type { SetPieceId } from "../catalog";
import type { CineDef } from "../cine/scene";

export const SCENES: Record<SetPieceId, () => Promise<{ default: CineDef }>> = {
  messines: () => import("./messines"),
  dunkirk: () => import("./dunkirk"),
  "pearl-harbor": () => import("../cine/pearl-harbor"),
  midway: () => import("../cine/midway"),
  "d-day": () => import("../cine/d-day"),
  hiroshima: () => import("../cine/hiroshima"),
  nagasaki: () => import("../cine/nagasaki"),
};
