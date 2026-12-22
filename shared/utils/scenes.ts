import { toMonths } from "./time";

interface SceneAnchor {
  date: string;
  at: [number, number];
}

/** Scenes still on the retired engine: they keep their page and cannot be played. */
export const PAUSED_SCENES: readonly string[] = ["messines", "dunkirk"];

const SCENE_RADIUS_KM = 130;
const SCENE_WINDOW_MONTHS = 2.5;

export function isPlayable(id: string): boolean {
  return !PAUSED_SCENES.includes(id);
}

export function kmBetween(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function isAtScene(
  scene: SceneAnchor,
  stop: { coordinates: [number, number]; date: string }
): boolean {
  return (
    Math.abs(toMonths(stop.date) - toMonths(scene.date)) <=
      SCENE_WINDOW_MONTHS &&
    kmBetween(scene.at, stop.coordinates) <= SCENE_RADIUS_KM
  );
}

export function isNearScene(
  scene: SceneAnchor,
  coordinates: [number, number],
  radius = 60
): boolean {
  return kmBetween(scene.at, coordinates) <= radius;
}
