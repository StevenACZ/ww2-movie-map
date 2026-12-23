import type { Fx, Window } from "./fx";
import { noise } from "./shots";

const SMOKE = 0;
const SPRAY = 1;
const GLOW = 2;
const SPECK = 3;

type Spot = readonly [x: number, y: number, z: number];

const dice = (at: number, x: number) => {
  let n = at * 7.31 + x * 911;
  return () => noise((n += 1.37));
};

export function chunks(
  fx: Fx,
  at: number,
  [x, y, z]: Spot,
  s: number,
  count: number,
  window: Window,
  { speed = 0.011, hot = 0.3, away = 0 } = {}
) {
  const roll = dice(at, x + z);
  for (let i = 0; i < count; i++) {
    const a = roll() * Math.PI * 2;
    const v = speed * (0.35 + 0.65 * roll()) * Math.sqrt(s);
    fx.add({
      kind: SPECK,
      birth: at,
      life: 1.6 + 1.6 * roll(),
      x: x + (roll() - 0.5) * 0.002 * s,
      y: y + 0.0008 * s,
      z: z + (roll() - 0.5) * 0.002 * s,
      vx: Math.cos(a) * v * 0.6,
      vz: Math.sin(a) * v * 0.6 + away * v,
      vy: v * (0.7 + 0.7 * roll()),
      drag: 0.3,
      fall: 1,
      drift: 0,
      size: (0.00005 + 0.00016 * roll() ** 2) * Math.sqrt(s),
      grow: 0,
      heat: roll() < hot ? 0.8 : 0,
      cool: 1,
      from: window[0],
      to: window[1],
    });
  }
}

export function blast(
  fx: Fx,
  at: number,
  [x, y, z]: Spot,
  s: number,
  window: Window,
  { tone = 0.1, smoke = 1, glare = 1, fire = 1 } = {}
) {
  const [from, to] = window;
  const roll = dice(at, x + z);
  const wide = (range: number) => (roll() - 0.5) * 2 * range;
  fx.add({
    kind: GLOW,
    birth: at,
    life: 0.26 * Math.sqrt(s),
    x,
    y: y + 0.004 * s,
    z,
    size: 0.05 * s * glare,
    grow: 0.02 * s * glare,
    heat: 1,
    cool: 0.5,
    from,
    to,
  });
  for (let i = 0; i < Math.round(12 + 5 * Math.min(4, s)); i++) {
    const a = roll() * Math.PI * 2;
    const e = roll() ** 0.7;
    const v = (0.01 + 0.024 * roll()) * Math.sqrt(s) * 1.5;
    fx.add({
      kind: SMOKE,
      birth: at + roll() * 0.08,
      life: (1.2 + 1.4 * roll()) * Math.sqrt(s),
      x: x + wide(0.003 * s),
      y: y + 0.003 * s,
      z: z + wide(0.003 * s),
      vx: Math.cos(a) * v * (1.1 - e * 0.6),
      vz: Math.sin(a) * v * (1.1 - e * 0.6),
      vy: v * (0.35 + 1.15 * e),
      drag: 2.6,
      rise: 0.004 * s,
      size: 0.0045 * s,
      grow: 0.01 * s * (0.7 + 0.6 * roll()),
      heat: fire,
      cool: 0.4 * Math.sqrt(s) * (0.6 + 0.8 * roll()),
      tone,
      alpha: 0.95,
      from,
      to,
    });
  }
  for (let i = 0; i < 7 * smoke; i++)
    fx.add({
      kind: SMOKE,
      birth: at + 0.25 + roll() * 0.8,
      life: (4 + 4 * roll()) * Math.sqrt(s),
      x: x + wide(0.006 * s),
      y: y + (0.006 + 0.014 * roll()) * s,
      z: z + wide(0.006 * s),
      vy: 0.01 * Math.sqrt(s),
      drag: 0.7,
      rise: 0.004 * s,
      size: 0.008 * s,
      grow: 0.02 * s,
      tone: tone + 0.05,
      alpha: 0.65,
      from,
      to,
    });
  chunks(fx, at, [x, y, z], s, 14, window, { away: -0.4 });
}

export function geyser(
  fx: Fx,
  at: number,
  [x, y, z]: Spot,
  s: number,
  window: Window,
  tone = 0.5
) {
  const [from, to] = window;
  const roll = dice(at, x + z);
  for (let i = 0; i < 40; i++) {
    const core = i < 28;
    const a = roll() * Math.PI * 2;
    const up =
      (core ? 0.006 + 0.0115 * roll() : 0.004 + 0.004 * roll()) * Math.sqrt(s);
    const out = (core ? 0.0012 : 0.0036) * Math.sqrt(s) * roll();
    fx.add({
      kind: SPRAY,
      birth: at + 0.1 * roll(),
      life: (1.72 * up) / 0.00981 + 0.2,
      x: x + (roll() - 0.5) * 0.0022 * s,
      y,
      z: z + (roll() - 0.5) * 0.0022 * s,
      vx: Math.cos(a) * out,
      vz: Math.sin(a) * out,
      vy: up,
      drag: 0.1,
      fall: 1,
      drift: 0.3,
      size: 0.0013 * s,
      grow: (core ? 0.0024 : 0.003) * s * (0.7 + 0.6 * roll()),
      tone: tone * (0.8 + 0.4 * roll()),
      alpha: 0.85,
      from,
      to,
    });
  }
  for (let i = 0; i < 5; i++)
    fx.add({
      kind: SPRAY,
      birth: at + 1.1 + 0.6 * roll(),
      life: 1.6 + roll(),
      x: x + (roll() - 0.5) * 0.006 * s,
      y: y + 0.0014 * s,
      z: z + (roll() - 0.5) * 0.005 * s,
      drag: 0.9,
      size: 0.003 * s,
      grow: 0.004 * s,
      tone,
      alpha: 0.2,
      from,
      to,
    });
}

export function shellburst(
  fx: Fx,
  at: number,
  [x, y, z]: Spot,
  s: number,
  window: Window,
  { snow = 1, soil = 0.13, linger = 1 } = {}
) {
  const [from, to] = window;
  const roll = dice(at, x + z);
  fx.add({
    kind: GLOW,
    birth: at,
    life: 0.13,
    x,
    y: y + 0.0012 * s,
    z,
    size: 0.011 * s,
    grow: 0.004 * s,
    heat: 1,
    cool: 0.25,
    from,
    to,
  });
  for (let i = 0; i < 26; i++) {
    const a = roll() * Math.PI * 2;
    const v = (0.0035 + 0.0165 * roll() ** 1.4) * Math.sqrt(s);
    const lean = 0.14 + 0.3 * roll() ** 2;
    fx.add({
      kind: SMOKE,
      birth: at + 0.05 * roll(),
      life: 0.5 + (v / 0.02) * 1.3 + 0.3 * roll(),
      x: x + (roll() - 0.5) * 0.0018 * s,
      y,
      z: z + (roll() - 0.5) * 0.0018 * s,
      vx: Math.cos(a) * v * lean,
      vz: Math.sin(a) * v * lean,
      vy: v,
      drag: 0.7,
      fall: 0.75,
      drift: 0.7,
      size: 0.0008 * s,
      grow: 0.0029 * s * (0.6 + 0.7 * roll()),
      heat: i < 7 ? 1 : 0,
      cool: 0.09,
      tone: soil * (0.7 + 0.7 * roll()),
      alpha: 0.95,
      from,
      to,
    });
  }
  for (let i = 0; i < 12 * snow; i++) {
    const a = roll() * Math.PI * 2;
    const v = (0.004 + 0.008 * roll()) * Math.sqrt(s);
    fx.add({
      kind: SPRAY,
      birth: at + 0.04 * roll(),
      life: 1.1 + 0.9 * roll(),
      x,
      y,
      z,
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: 0.005 + 0.007 * roll(),
      drag: 1.4,
      fall: 0.6,
      drift: 0.8,
      size: 0.0008 * s,
      grow: 0.0034 * s,
      tone: 0.8,
      alpha: 0.75,
      from,
      to,
    });
  }
  for (let i = 0; i < 5 * linger; i++)
    fx.add({
      kind: SMOKE,
      birth: at + 0.5 + 0.7 * roll(),
      life: 2.6 + 1.6 * roll(),
      x: x + (roll() - 0.5) * 0.004 * s,
      y: y + (0.002 + 0.006 * roll()) * s,
      z: z + (roll() - 0.5) * 0.004 * s,
      vy: 0.0016,
      drag: 0.8,
      drift: 1.2,
      size: 0.0024 * s,
      grow: 0.005 * s,
      tone: soil + 0.24,
      alpha: 0.26,
      from,
      to,
    });
  chunks(fx, at, [x, y, z], s, 14, window, { hot: 0, speed: 0.014 });
}

export function dustwave(
  fx: Fx,
  at: number,
  [x, y, z]: Spot,
  [wide, deep]: readonly [number, number],
  window: Window,
  { count = 54, tone = 0.42, speed = 0.011, tall = 0.006 } = {}
) {
  const [from, to] = window;
  const roll = dice(at, x + z);
  for (let i = 0; i < count; i++) {
    const a = roll() * Math.PI;
    const v = speed * (0.6 + 0.8 * roll());
    fx.add({
      kind: SMOKE,
      birth: at + 0.2 * roll(),
      life: 2.8 + 2.6 * roll(),
      x: x + (roll() - 0.5) * wide,
      y: y + 0.0006,
      z: z + (roll() - 0.5) * deep,
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v * 0.7,
      vy: tall * (0.5 + 0.9 * roll()),
      drag: 2,
      rise: 0.0007,
      size: 0.0014,
      grow: 0.0058,
      tone,
      alpha: 0.8,
      from,
      to,
    });
  }
}
