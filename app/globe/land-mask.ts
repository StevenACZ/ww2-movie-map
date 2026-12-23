import type { Vector3 } from "three";
import type { LonLat } from "./geo";

const PER_DEGREE = 8;
const W = 360 * PER_DEGREE;
const H = 180 * PER_DEGREE;
const STRIP = 240;

/** Where there is land, an eighth of a degree per cell, painted from the map. */
export class LandMask {
  private bits: Uint8Array | null = null;

  get ready(): boolean {
    return this.bits !== null;
  }

  /** Paints one strip per call, so no frame waits for the whole planet. */
  *paint(shapes: readonly { bbox: number[]; rings: LonLat[][] }[]) {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = STRIP;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (!c) return;
    const bits = new Uint8Array((W * H) / 8);
    for (let top = 0; top < H; top += STRIP) {
      c.clearRect(0, 0, W, STRIP);
      const north = 90 - top / PER_DEGREE;
      const south = north - STRIP / PER_DEGREE;
      for (const { bbox, rings } of shapes) {
        if (bbox[1]! > north || bbox[3]! < south) continue;
        for (const turn of [0, 360, -360]) {
          if (bbox[2]! + turn < -180 || bbox[0]! + turn > 180) continue;
          c.beginPath();
          for (const ring of rings)
            ring.forEach(([lon, lat], i) => {
              const x = (lon + turn + 180) * PER_DEGREE;
              const y = (north - lat) * PER_DEGREE;
              if (i) c.lineTo(x, y);
              else c.moveTo(x, y);
            });
          c.fill("evenodd");
        }
      }
      const pixels = c.getImageData(0, 0, W, STRIP).data;
      for (let i = 0; i < W * STRIP; i++)
        if (pixels[i * 4 + 3]! > 110) {
          const cell = top * W + i;
          bits[cell >> 3]! |= 1 << (cell & 7);
        }
      yield;
    }
    this.bits = bits;
  }

  at(v: Vector3): boolean {
    if (!this.bits) return false;
    let lon = Math.atan2(v.z, -v.x) / Math.PI;
    lon = lon < 0 ? lon + 2 : lon;
    const x = Math.min(W - 1, Math.floor((lon / 2) * W));
    const lat = Math.acos(Math.max(-1, Math.min(1, v.y))) / Math.PI;
    const cell = Math.min(H - 1, Math.floor(lat * H)) * W + x;
    return (this.bits[cell >> 3]! & (1 << (cell & 7))) !== 0;
  }
}
