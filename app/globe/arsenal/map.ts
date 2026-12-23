import type { AirCraft, CraftId, SeaCraft } from "~~/shared/crafts";
import { airModel, buildAir, type AirModel } from "./map-air";
import { buildLand, isLand, type LandModel } from "./map-land";
import { buildSea, isSea } from "./map-sea";

export type MapModel = AirModel | SeaCraft | LandModel;

/** Closest model that exists, so two crafts can share one instanced mesh. */
export function modelOf(id: CraftId | MapModel): MapModel {
  return isSea(id) || isLand(id) ? id : airModel(id as AirCraft);
}

export function buildMapModel(id: MapModel) {
  if (isSea(id)) return buildSea(id);
  if (isLand(id)) return buildLand(id);
  return buildAir(id as AirModel);
}
