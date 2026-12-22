import { beatAt, type SetPieceMeta } from "../catalog";
import type { CineDef } from "../cine/scene";
import { SHOT_NAMES } from "./names";

export interface Mark {
  at: number;
  beat: number;
  opens: boolean;
  name?: { en: string; es: string };
}

const NEAR = 0.6;

export function marksOf(def: CineDef | null, meta: SetPieceMeta): Mark[] {
  const marks: Mark[] = meta.beats.map((at, beat) => ({
    at,
    beat,
    opens: true,
  }));
  const shots = def?.shots ?? [];
  const names = SHOT_NAMES[meta.id];
  const known = names?.length === shots.length ? names : undefined;
  shots.forEach((shot, index) => {
    const own = known?.[index];
    const name = shot.name ?? (own && { en: own[0], es: own[1] });
    const twin = marks.find((mark) => Math.abs(mark.at - shot.at) < NEAR);
    if (twin) {
      twin.at = Math.max(twin.at, shot.at);
      twin.name ??= name;
    } else
      marks.push({
        at: shot.at,
        beat: beatAt(meta, shot.at),
        opens: false,
        name,
      });
  });
  return marks.sort((a, b) => a.at - b.at);
}

export function markAt(marks: readonly Mark[], t: number) {
  let index = 0;
  for (let i = 1; i < marks.length; i++) if (marks[i]!.at <= t) index = i;
  return index;
}
