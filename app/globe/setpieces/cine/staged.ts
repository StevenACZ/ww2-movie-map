import { Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "three";
import { ground, Kit, type Pose, type SceneDef } from "../kit";
import { lit, type Mood } from "./env";
import type { CineDef } from "./scene";

export interface StagedLook {
  mood: Mood;
  heavy: number;
  cover?: number;
  slab?: [number, number];
  exposure?: number;
  shadow?: number;
}

export function staged(def: SceneDef, look: StagedLook): CineDef {
  const pace = def.pace ?? 1;
  return {
    heavy: look.heavy,
    cues: def.cues.map(([at, kind, level, pan]) => {
      const loop = ["drone", "surf", "engine", "heavy-prop"].includes(kind);
      return loop
        ? { at: at / pace, kind, level: 1, length: level / pace, pan }
        : { at: at / pace, kind, level, pan };
    }),
    labels: def.labels?.map((label) => ({
      text: label.text,
      flags: label.flags,
      from: label.from / pace,
      to: label.to / pace,
      at: (_t, out) => {
        const [x, z] = Kit.locate(def.anchor, def.scale ?? 1, ...label.at);
        out.set(x, ground(x, z) + (label.lift ?? 0.4), z);
      },
    })),
    async build(stage) {
      const kit = new Kit(def.anchor, def.scale ?? 1, def.capacity);
      stage.scene.add(kit.root);
      stage.keep(kit);
      const update = def.build(kit);
      kit.root.traverse((object) => {
        const mesh = object as Mesh;
        if (mesh.material instanceof MeshLambertMaterial) {
          lit(stage.env, mesh.material);
          mesh.castShadow = mesh.receiveShadow = true;
        }
      });
      const pose: Pose = {
        position: new Vector3(),
        quaternion: new Quaternion(),
        target: new Vector3(),
      };
      stage.mood(look.mood, look.shadow ?? 20);
      stage.env.uCover.value = look.cover ?? 0.3;
      stage.env.uSlab.value.set(...(look.slab ?? [4, 6]));
      stage.exposure = look.exposure ?? 1.7;
      return (real) => {
        const t = real * pace;
        kit.begin(t);
        update(t);
        kit.end();
        kit.pose(def.camera, t, pose, def.near);
        const camera = stage.camera;
        camera.position.copy(pose.position);
        camera.quaternion.copy(pose.quaternion);
        camera.fov = camera.aspect < 0.8 ? 44 : 34;
        const reach = pose.position.distanceTo(pose.target);
        camera.near = Math.max(0.02, reach * 0.02);
        camera.far = 900;
        stage.shadow(pose.target.x, pose.target.z, look.shadow ?? reach * 0.7);
        stage.env.uTime.value = real;
        stage.flash = kit.flash;
      };
    },
  };
}
