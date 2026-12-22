import type { WorldData } from "~~/types/view";
import type { GlobeEngine, GlobeOptions } from "./engine";

export type GlobeStatus = "loading" | "ready" | "no-webgl" | "error";

const RETRY_MS = [700, 2000];

export async function retry<T>(task: () => Promise<T>): Promise<T> {
  for (const wait of RETRY_MS) {
    try {
      return await task();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return task();
}

export function webglAvailable(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export interface GlobeBoot extends Omit<
  GlobeOptions,
  "container" | "world" | "onStatus"
> {
  container: () => HTMLElement | null | undefined;
  onStatus: (status: GlobeStatus) => void;
}

export async function bootGlobe(
  options: GlobeBoot
): Promise<{ engine: GlobeEngine; world: WorldData } | null> {
  options.onStatus("loading");
  if (!webglAvailable()) {
    options.onStatus("no-webgl");
    return null;
  }
  try {
    const [{ GlobeEngine }, world] = await Promise.all([
      retry(() => import("./engine")),
      retry(() => $fetch<WorldData>("/data/world.json")),
    ]);
    const container = options.container();
    if (!container) return null;
    return {
      engine: new GlobeEngine({ ...options, container, world }),
      world,
    };
  } catch {
    options.onStatus("error");
    return null;
  }
}
