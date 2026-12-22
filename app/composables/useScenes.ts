import stills from "~/assets/scenes.json";
import {
  SET_PIECES,
  type SetPieceId,
  type SetPieceMeta,
} from "~/globe/setpieces/catalog";

export interface SceneFrame {
  src: string;
  sm: string;
}

export interface Scene extends SetPieceMeta {
  title: string;
  place: string;
  teaser: string;
  /** Short name for lists. */
  name: string;
  /** One sentence on what the scene shows. */
  see: string;
  social?: string;
  frames: SceneFrame[];
  cover: number;
  /** False while the scene is being rebuilt: only its page is offered. */
  playable: boolean;
}

const STILLS: Record<
  string,
  { cover: number; social?: string; frames: SceneFrame[] }
> = stills;

export function byPlayable(list: Scene[]) {
  return [...list].sort((a, b) => Number(b.playable) - Number(a.playable));
}

export function useScenes() {
  const { t, te } = useI18n();

  const scenes = computed<Scene[]>(() =>
    SET_PIECES.map((piece) => {
      const still = STILLS[piece.id];
      return {
        ...piece,
        title: t(`setpieces.scenes.${piece.id}.title`),
        place: t(`setpieces.scenes.${piece.id}.place`),
        teaser: t(`setpieces.scenes.${piece.id}.teaser`),
        name: te(`scenes.names.${piece.id}`)
          ? t(`scenes.names.${piece.id}`)
          : t(`setpieces.scenes.${piece.id}.title`),
        see: te(`scenes.see.${piece.id}`) ? t(`scenes.see.${piece.id}`) : "",
        ...(still?.social ? { social: still.social } : {}),
        frames: still?.frames ?? [],
        cover: still?.cover ?? 0,
        playable: isPlayable(piece.id),
      };
    })
  );

  const playable = computed(() => scenes.value.filter((s) => s.playable));
  const playableFirst = computed(() => byPlayable(scenes.value));

  function sceneById(id: string | null | undefined) {
    return scenes.value.find((scene) => scene.id === id);
  }

  function sceneOfEvent(eventId: string) {
    return scenes.value.find((scene) => scene.event === eventId);
  }

  function scenesOfStops(
    stops: { coordinates: [number, number]; date: string }[]
  ) {
    return scenes.value.filter((scene) =>
      stops.some((stop) => isAtScene(scene, stop))
    );
  }

  function scenesNear(coordinates: [number, number]) {
    return scenes.value.filter((scene) => isNearScene(scene, coordinates));
  }

  function duration(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const rest = Math.round(seconds % 60);
    return `${minutes}:${String(rest).padStart(2, "0")}`;
  }

  return {
    scenes,
    playable,
    playableFirst,
    sceneById,
    sceneOfEvent,
    scenesOfStops,
    scenesNear,
    duration,
  };
}

export type { SetPieceId };
