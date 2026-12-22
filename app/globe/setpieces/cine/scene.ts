import type { Vector3 } from "three";
import type { SoundCue } from "../audio";
import type { Shot } from "./shots";
import type { CineStage } from "./stage";

export interface CineLabel {
  text: string | { en: string; es: string };
  flags?: string[];
  from: number;
  to: number;
  at(t: number, out: Vector3): void;
}

export interface CineDef {
  cues: SoundCue[];
  labels?: CineLabel[];
  heavy: number;
  shots?: readonly Shot[];
  floor?(x: number, z: number, t: number): number;
  build(stage: CineStage): Promise<(t: number) => void>;
}

export function fixed(x: number, y: number, z: number) {
  return (_t: number, out: Vector3) => {
    out.set(x, y, z);
  };
}
