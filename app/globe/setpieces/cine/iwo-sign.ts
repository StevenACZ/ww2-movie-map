import {
  CanvasTexture,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import { lit } from "./env";
import type { CineStage } from "./stage";

export function photoSign(stage: CineStage, faces: HTMLCanvasElement[]) {
  return faces.map((canvas) => {
    const map = stage.keep(new CanvasTexture(canvas));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new Mesh(
      new PlaneGeometry(1.9, 1.04),
      lit(stage.env, new MeshLambertMaterial({ map }), { key: "iwo-words" })
    );
    mesh.scale.setScalar(0.001);
    mesh.receiveShadow = true;
    return mesh;
  });
}
