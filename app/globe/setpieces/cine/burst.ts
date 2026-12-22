import type { CineStage } from "./stage";
import { ramp } from "./shots";

export interface BurstSpec {
  height: number;
  climb: number;
  tau: number;
  lean: [x: number, z: number];
  glow: number;
}

export function shockRadius(age: number) {
  return age <= 0 ? 0 : 0.34 * age + 0.42 * (1 - Math.exp(-age / 0.35));
}

export function shockTime(distance: number) {
  let t = Math.max(0, (distance - 0.42) / 0.34);
  for (let i = 0; i < 6; i++)
    t -= (shockRadius(t) - distance) / (0.34 + 1.2 * Math.exp(-t / 0.35));
  return Math.max(0, t);
}

export function applyBurst(
  stage: CineStage,
  spec: BurstSpec,
  age: number,
  base = 0
) {
  const env = stage.env;
  const volume = stage.volume;
  if (age <= 0) {
    env.uCap.value.set(0, -10, 0, 0.001);
    env.uStem.value.set(0.1, 0.1, 0, 0);
    env.uBurstLight.value.setRGB(0, 0, 0);
    env.uShock.value = 0;
    env.uHole.value = 0;
    volume.skirt.set(0, 0.1, 0, 0);
    volume.heat = 0;
    return;
  }
  const up = spec.climb * (1 - Math.exp(-age / spec.tau));
  const y = spec.height + up;
  const fireball = 0.24 * (1 - Math.exp(-age / 0.14));
  const spread = 0.24 + 0.26 * up ** 0.95;
  const R = fireball + (spread - 0.24) * ramp(0.3, 4, age);
  const drift = ramp(20, 240, age);
  env.uCap.value.set(spec.lean[0] * drift, y, spec.lean[1] * drift, R);
  env.uShock.value = shockRadius(age);
  env.uHole.value = ramp(1, 5, age) * (1 - 0.5 * ramp(60, 200, age));
  const thick = 0.1 + 0.055 * up + 0.05 * ramp(3, 12, age);
  env.uStem.value.set(
    thick,
    Math.max(thick, R * 0.42),
    Math.min(y, 0.02 + y * ramp(1.2, 7.5, age)),
    ramp(1, 3.2, age)
  );
  volume.tube.set(R * 0.6, R * 0.47);
  volume.ball = 1 - ramp(1.6, 7, age);
  volume.roll =
    -1.05 * (Math.log1p(age / 3) - Math.log1p(base / 3)) + (base ? 1.2 : 0);
  volume.rise = 0.85 * Math.log1p(age / 4) * (1 + up * 0.18);
  volume.heat =
    1.14 * Math.exp(-age / 3.1) + 0.34 * Math.exp(-age / 16) * ramp(1, 4, age);
  const reach = Math.min(
    shockRadius(age) * 0.94,
    1.5 + 0.0055 * age + 1.2 * ramp(4, 60, age)
  );
  volume.skirt.set(
    reach,
    0.13 + 0.14 * ramp(2, 12, age) + 0.55 * ramp(15, 160, age),
    12 *
      ramp(0.1, 0.9, age) *
      (1 - 0.35 * ramp(4, 12, age)) *
      (1 - 0.45 * ramp(60, 300, age)),
    ramp(3, 22, age)
  );
  const flash =
    spec.glow *
    ramp(0, 0.05, age) *
    (Math.exp(-age / 0.32) +
      0.16 * Math.exp(-age / 1.7) +
      0.012 * Math.exp(-age / 9));
  const cool = ramp(0.1, 3.5, age);
  const pale = ramp(3.5, 19, age);
  volume.capTint.setRGB(
    0.64 + 0.26 * pale,
    0.39 + 0.48 * pale,
    0.26 + 0.58 * pale
  );
  env.uBurstPos.value.set(0, age < 6 ? y : spec.height + up * 0.9, 0);
  env.uBurstLight.value.setRGB(
    flash,
    flash * (0.92 - 0.42 * cool),
    flash * (0.82 - 0.64 * cool)
  );
}
