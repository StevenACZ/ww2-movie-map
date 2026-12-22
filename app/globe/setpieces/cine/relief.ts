import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MirroredRepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";

const SEA = 0.9;
const RADIUS_KM = 6371;

export interface Relief {
  size: number;
  span: number;
  meters: Float32Array;
  height(x: number, z: number): number;
}

function mirror(v: number) {
  const m = ((v % 2) + 2) % 2;
  return m > 1 ? 2 - m : m;
}

export async function loadRelief(
  url: string,
  top: number,
  span = 52
): Promise<Relief> {
  const blob = await (await fetch(url)).blob();
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const size = bitmap.width;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = context.getImageData(0, 0, size, size).data;
  const meters = new Float32Array(size * size);
  for (let i = 0; i < meters.length; i++)
    meters[i] = top * (pixels[i * 4]! / 255) ** 2;
  const height = (x: number, z: number) => {
    const u = mirror(x / span + 0.5) * (size - 1);
    const v = mirror(z / span + 0.5) * (size - 1);
    const i = Math.min(size - 2, Math.floor(u));
    const j = Math.min(size - 2, Math.floor(v));
    const fx = u - i;
    const fy = v - j;
    const k = j * size + i;
    const a = meters[k]! * (1 - fx) + meters[k + 1]! * fx;
    const b = meters[k + size]! * (1 - fx) + meters[k + size + 1]! * fx;
    return Math.max(0, a * (1 - fy) + b * fy - 1.6) / 1000;
  };
  return { size, span, meters, height };
}

export function reliefTexture(relief: Relief): DataTexture {
  const { size, meters, span } = relief;
  const data = new Uint8Array(size * size * 4);
  const cell = (span * 1000) / size;
  const at = (i: number, j: number) =>
    meters[
      Math.max(0, Math.min(size - 1, j)) * size +
        Math.max(0, Math.min(size - 1, i))
    ]!;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      let sea = 0;
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) sea += at(i + a, j + b) < SEA ? 1 : 0;
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * cell);
      const dz = (at(i, j + 1) - at(i, j - 1)) / (2 * cell);
      let around = 0;
      for (const r of [3, 7])
        around += at(i + r, j) + at(i - r, j) + at(i, j + r) + at(i, j - r);
      const hollow = (at(i, j) - around / 8) / 130;
      data[k] = (sea / 9) * 255;
      data[k + 1] = Math.max(0, Math.min(255, 128 + hollow * 127));
      data[k + 2] = Math.max(0, Math.min(255, 128 - dx * 127));
      data[k + 3] = Math.max(0, Math.min(255, 128 - dz * 127));
    }
  const texture = new DataTexture(
    data,
    size,
    size,
    RGBAFormat,
    UnsignedByteType
  );
  texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function reliefMesh(
  relief: Relief,
  cells = 320,
  reach = 90,
  flat?: (x: number, z: number, h: number) => number
): BufferGeometry {
  const n = cells + 1;
  const axis = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = (i / cells) * 2 - 1;
    axis[i] = reach * (0.075 * u + 0.225 * u ** 3 + 0.7 * u ** 7);
  }
  const position = new Float32Array(n * n * 3);
  const normal = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      const x = axis[i]!;
      const z = axis[j]!;
      let h = relief.height(x, z);
      if (flat) h = flat(x, z, h);
      position[k] = x;
      position[k + 1] = h - (x * x + z * z) / (2 * RADIUS_KM);
      position[k + 2] = z;
      normal[k + 1] = 1;
    }
  const index = new Uint32Array(cells * cells * 6);
  let o = 0;
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const a = j * n + i;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o);
      o += 6;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("normal", new BufferAttribute(normal, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
}

export function maskTexture(data: Uint8Array, size: number): DataTexture {
  const texture = new DataTexture(
    data,
    size,
    size,
    RGBAFormat,
    UnsignedByteType
  );
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
