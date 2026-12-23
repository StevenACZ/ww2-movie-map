import type { SetPieceId } from "../catalog";
import type { CineDef } from "../cine/scene";

export const SCENES: Record<SetPieceId, () => Promise<{ default: CineDef }>> = {
  messines: () => import("../cine/messines"),
  dunkirk: () => import("../cine/dunkirk"),
  "pearl-harbor": () => import("../cine/pearl-harbor"),
  midway: () => import("../cine/midway"),
  "d-day": () => import("../cine/d-day"),
  hiroshima: () => import("../cine/hiroshima"),
  nagasaki: () => import("../cine/nagasaki"),
  stalingrad: () => import("../cine/stalingrad"),
  trinity: () => import("../cine/trinity"),
  "bombing-of-berlin": () => import("../cine/bombing-of-berlin"),
  "battle-of-britain": () => import("../cine/battle-of-britain"),
  remagen: () => import("../cine/remagen"),
  "battle-of-kursk": () => import("../cine/battle-of-kursk"),
  "iwo-jima": () => import("../cine/iwo-jima"),
  "fall-of-berlin": () => import("../cine/fall-of-berlin"),
};
