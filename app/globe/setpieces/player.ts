import { Matrix4, Vector3 } from "three";
import type { GlobeContext } from "../engine";
import { easeInOut, slerp, toVec3 } from "../geo";
import { SetPieceAudio, sustained } from "./audio";
import {
  beatAt,
  SET_PIECES,
  type SetPieceId,
  type SetPieceMeta,
} from "./catalog";
import type { CineDef } from "./cine/scene";
import { CineStage, QUALITY } from "./cine/stage";
import { SCENES } from "./scenes";

export interface PlayerHooks {
  frame(t: number, duration: number): void;
  beat(index: number): void;
  state(playing: boolean): void;
  end(): void;
}

type Phase = "intro" | "run" | "outro";

const WORLD_UP = new Vector3(0, 1, 0);
const ORIGIN = new Vector3();
const LOW = 1.085;
const HIGH = 1.42;
const VEIL_IN = 0.95;
const VEIL_OUT = 1.1;

function smooth(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

let settled = -1;

export class SetPiecePlayer {
  private meta: SetPieceMeta | null = null;
  private def: CineDef | null = null;
  private stage: CineStage | null = null;
  private update: ((t: number) => void) | null = null;
  private audio: SetPieceAudio | null = null;
  private removeTicker: (() => void) | null = null;
  private labelsEl: HTMLDivElement | null = null;
  private labelEls: HTMLDivElement[] = [];
  private phase: Phase = "run";
  private phaseU = 0;
  private phaseLength = 1;
  private arc = 0;
  private veil = 0;
  private t = 0;
  private playing = false;
  private dirty = true;
  private ready = false;
  private warm: number[] = [];
  private token = 0;
  private beat = -1;
  private step = 0;
  private cue = 0;
  private near = 0.01;
  private readonly still: boolean;
  private readonly probe = new Vector3();
  private readonly from = new Vector3();
  private readonly low = new Vector3();
  private readonly high = new Vector3();
  private readonly dirA = new Vector3();
  private readonly dirB = new Vector3();
  private readonly look = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly pixel = new Uint8Array(4);

  constructor(
    private readonly ctx: GlobeContext,
    private readonly hooks: PlayerHooks
  ) {
    this.still = ctx.reducedMotion;
  }

  start(id: SetPieceId, sound: boolean) {
    if (this.meta) this.finish(false);
    const meta = SET_PIECES.find((entry) => entry.id === id);
    if (!meta) return;
    this.meta = meta;
    const camera = this.ctx.camera;
    this.near = camera.near;
    this.ctx.cinematic(true);
    this.from.copy(camera.position);
    toVec3(meta.at[0], meta.at[1], LOW, this.low);
    toVec3(meta.at[0], meta.at[1], HIGH, this.high);
    this.audio = this.still ? null : new SetPieceAudio(sound);
    this.step = 0;
    this.beat = -1;
    this.cue = 0;
    this.veil = 0;
    this.ready = false;
    this.dirty = true;
    this.t = this.still ? meta.stills[0]! : 0;
    this.phase = "intro";
    this.phaseU = 0;
    const angle = this.dirA
      .copy(this.from)
      .normalize()
      .angleTo(this.dirB.copy(this.low).normalize());
    this.phaseLength = this.still ? 0.01 : 1.7 + angle * 0.9;
    this.arc = Math.min(0.9, angle * 0.5);
    this.playing = !this.still;
    this.removeTicker = this.ctx.addTicker(this.tick);
    this.hooks.state(this.playing);
    void this.open(id, ++this.token);
  }

  private async open(id: SetPieceId, token: number) {
    let stage: CineStage | null = null;
    try {
      const def = (await SCENES[id]()).default;
      if (token !== this.token) return;
      this.audio?.load(def.cues);
      stage = new CineStage(
        this.ctx.renderer,
        this.ctx.container,
        this.ctx.mobile
      );
      if (settled >= 0) stage.level = settled;
      const update = await def.build(stage);
      if (token === this.token) await stage.compile();
      if (token !== this.token) {
        stage.dispose();
        return;
      }
      this.def = def;
      this.stage = stage;
      this.update = update;
      this.warm = this.still
        ? [this.t]
        : [...this.meta!.stills, def.heavy, def.heavy + 0.02, 0];
      this.labels();
      this.ctx.present({ opaque: this.opaque, draw: this.draw });
    } catch (error) {
      stage?.dispose();
      if (token !== this.token) return;
      console.error(error);
      this.finish(true);
    }
  }

  private opaque = () => this.veil >= 1;

  private draw = () => {
    if (this.veil > 0) this.stage?.draw(smooth(0, 1, this.veil));
  };

  private preheat() {
    const stage = this.stage!;
    const t = this.warm.shift()!;
    const { renderer } = this.ctx;
    const gl = renderer.getContext();
    const measured = this.warm.length === 1 && !this.still && settled < 0;
    this.update!(t);
    if (measured)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
    const from = performance.now();
    stage.draw(0);
    if (measured) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
      const cost = performance.now() - from;
      const drop = cost > 46 ? 3 : cost > 26 ? 2 : cost > 15 ? 1 : 0;
      stage.level = Math.min(QUALITY.length - 1, stage.level + drop);
      settled = stage.level;
    }
    if (!this.warm.length) this.ready = true;
  }

  toggle() {
    if (!this.meta) return;
    if (this.still) {
      this.next();
      return;
    }
    if (this.phase === "outro") return;
    this.playing = !this.playing;
    if (this.playing) this.audio?.resume();
    else this.audio?.pause();
    this.dirty = true;
    this.hooks.state(this.playing);
  }

  next() {
    if (!this.meta || !this.still) return;
    if (this.step >= this.meta.beats.length - 1) {
      this.close();
      return;
    }
    this.step++;
    this.t = this.meta.stills[this.step]!;
    this.dirty = true;
  }

  previous() {
    if (!this.meta || !this.still || this.step === 0) return;
    this.step--;
    this.t = this.meta.stills[this.step]!;
    this.dirty = true;
  }

  setSound(enabled: boolean) {
    if (!this.meta || this.still) return;
    this.audio?.dispose();
    this.audio = null;
    if (!enabled || this.phase === "outro") return;
    this.audio = new SetPieceAudio(true);
    if (!this.playing) this.audio.pause();
    const cues = this.def?.cues;
    if (!cues) return;
    this.audio.load(cues);
    for (const cue of cues)
      if (sustained(cue) && cue.at <= this.t && cue.at + cue.length! > this.t)
        this.audio.play(cue, this.t - cue.at);
  }

  replay() {
    if (!this.meta) return;
    this.step = 0;
    this.t = this.still ? this.meta.stills[0]! : 0;
    this.cue = 0;
    this.dirty = true;
    if (this.phase === "outro") this.phase = "run";
    if (!this.still) {
      this.playing = true;
      this.audio?.stop();
      this.audio?.resume();
      this.hooks.state(true);
    }
  }

  close() {
    if (!this.meta) return;
    if (this.still || this.veil <= 0) {
      this.finish(true);
      return;
    }
    if (this.phase !== "outro") this.beginOutro();
  }

  dispose() {
    this.finish(false);
  }

  private beginOutro() {
    this.phase = "outro";
    this.phaseU = 0;
    this.phaseLength = 1.7;
    this.arc = 0;
    this.audio?.release(1.5);
  }

  private labels() {
    const list = this.def?.labels;
    if (!list?.length) return;
    const es = document.documentElement.lang.startsWith("es");
    const layer = document.createElement("div");
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText =
      "position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden";
    for (const label of list) {
      const el = document.createElement("div");
      el.style.cssText =
        "position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;opacity:0;will-change:transform,opacity";
      const name = document.createElement("div");
      name.style.cssText =
        "display:flex;align-items:center;gap:7px;color:#f4efe2;font:600 14px/1.2 var(--font-body, system-ui, sans-serif);text-shadow:0 1px 3px rgb(0 0 0 / 0.85),0 0 14px rgb(0 0 0 / 0.6);white-space:nowrap";
      for (const flag of label.flags ?? []) {
        const img = document.createElement("img");
        img.src = `/flags/${flag}.webp`;
        img.alt = "";
        img.style.cssText =
          "height:12px;width:auto;border-radius:2px;box-shadow:0 0 0 1px rgb(0 0 0 / 0.45)";
        name.append(img);
      }
      name.append(
        typeof label.text === "string"
          ? label.text
          : es
            ? label.text.es
            : label.text.en
      );
      const stem = document.createElement("div");
      stem.style.cssText =
        "width:1px;height:26px;margin-top:4px;background:linear-gradient(rgb(244 239 226 / 0.9),rgb(244 239 226 / 0.1))";
      el.append(name, stem);
      layer.append(el);
      this.labelEls.push(el);
    }
    this.ctx.container.append(layer);
    this.labelsEl = layer;
  }

  private applyLabels() {
    const list = this.def?.labels;
    const stage = this.stage;
    if (!list || !stage || !this.labelEls.length) return;
    const width = this.ctx.container.clientWidth;
    const height = this.ctx.container.clientHeight;
    const shown = this.phase === "outro" ? 0 : this.veil;
    for (let i = 0; i < list.length; i++) {
      const label = list[i]!;
      const el = this.labelEls[i]!;
      const fade = this.still
        ? this.t >= label.from && this.t <= label.to
          ? 1
          : 0
        : shown *
          smooth(label.from, label.from + 0.5, this.t) *
          (1 - smooth(label.to - 0.4, label.to, this.t));
      let visible = fade > 0.01;
      const p = this.probe;
      if (visible) {
        label.at(this.t, p);
        p.project(stage.camera);
        visible = p.z < 1 && Math.abs(p.x) < 0.98 && Math.abs(p.y) < 0.98;
      }
      el.style.opacity = visible ? fade.toFixed(3) : "0";
      if (!visible) continue;
      const half = el.offsetWidth / 2 + 6;
      const x = Math.max(half, Math.min(width - half, ((p.x + 1) / 2) * width));
      const y = ((1 - p.y) / 2) * height;
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  private tick = (_now: number, dt: number): boolean => {
    const meta = this.meta;
    if (!meta) return false;
    if (this.stage && this.warm.length) {
      this.preheat();
      this.dirty = true;
    }
    const live = this.playing || this.still;
    if (this.phase === "intro") {
      this.phaseU = Math.min(1, this.phaseU + dt / this.phaseLength);
      if (this.ready && this.phaseU > 0.6 && live) {
        this.veil = this.still ? 1 : Math.min(1, this.veil + dt / VEIL_IN);
        if (this.veil >= 1) this.phase = "run";
      }
    } else if (this.phase === "outro") {
      this.phaseU = Math.min(1, this.phaseU + dt / this.phaseLength);
      this.veil = Math.max(0, this.veil - dt / VEIL_OUT);
    }
    if (this.playing && this.veil > 0 && this.phase !== "outro") {
      this.t = Math.min(meta.duration, this.t + dt);
      this.dirty = true;
      const cues = this.def!.cues;
      while (this.cue < cues.length && cues[this.cue]!.at <= this.t) {
        const cue = cues[this.cue++]!;
        this.audio?.play(cue);
      }
      if (this.phase === "run" && this.stage!.frameTime(dt * 1000))
        settled = this.stage!.level;
      if (this.t >= meta.duration) this.beginOutro();
    }
    const changed = this.phase !== "run" || this.dirty;
    if (changed && this.veil > 0) this.update!(this.t);
    this.dirty = false;
    this.place();
    this.applyLabels();
    const beat = this.still ? this.step : beatAt(meta, this.t);
    if (beat !== this.beat) {
      this.beat = beat;
      this.hooks.beat(beat);
    }
    this.hooks.frame(this.t, meta.duration);
    if (this.phase === "outro" && this.phaseU >= 1) {
      this.finish(true);
      return true;
    }
    return changed;
  };

  private place() {
    if (this.still || this.phase === "run") return;
    const camera = this.ctx.camera;
    const intro = this.phase === "intro";
    const e = easeInOut(this.phaseU);
    const from = intro ? this.from : this.low;
    const to = intro ? this.low : this.high;
    this.dirA.copy(from).normalize();
    this.dirB.copy(to).normalize();
    slerp(this.dirA, this.dirB, e, camera.position);
    camera.position
      .normalize()
      .multiplyScalar(
        from.length() +
          (to.length() - from.length()) * e +
          Math.sin(Math.PI * e) * this.arc
      );
    this.matrix.lookAt(camera.position, this.look.copy(ORIGIN), WORLD_UP);
    camera.quaternion.setFromRotationMatrix(this.matrix);
  }

  private finish(notify: boolean) {
    const active = !!this.meta;
    this.token++;
    this.removeTicker?.();
    this.removeTicker = null;
    this.audio?.dispose();
    this.audio = null;
    this.labelsEl?.remove();
    this.labelsEl = null;
    this.labelEls = [];
    this.warm = [];
    if (this.stage) this.ctx.present(null);
    this.stage?.dispose();
    this.stage = null;
    this.update = null;
    this.def = null;
    this.meta = null;
    this.ready = false;
    if (!active) return;
    const camera = this.ctx.camera;
    camera.position.copy(this.high);
    camera.lookAt(0, 0, 0);
    camera.near = this.near;
    camera.updateProjectionMatrix();
    this.ctx.cinematic(false);
    if (notify) this.hooks.end();
  }
}
