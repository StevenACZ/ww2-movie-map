import { loadSample } from "~/composables/useSound";

export type SoundName =
  | "boom"
  | "far"
  | "rumble"
  | "drone"
  | "surf"
  | "engine"
  | "flyby"
  | "gunfire"
  | "heavy-prop"
  | "blast"
  | "blast-tail"
  | "wind"
  | "cicadas"
  | "fire"
  | "sea"
  | "hull"
  | "fall"
  | "splash"
  | "toll"
  | "bonsho"
  | "radial-pass"
  | "depth"
  | "swell"
  | "shore"
  | "tank"
  | "ramp"
  | "sand"
  | "skid";

export interface SoundCue {
  at: number;
  kind: SoundName;
  level: number;
  length?: number;
  pan?: number;
  distance?: number;
  fade?: readonly [rise: number, fall: number];
  offset?: number;
  rate?: number;
}

interface Voice {
  file: string;
  gain: number;
  loop?: readonly [number, number];
  vary?: number;
  floor?: number;
}

const VOICES: Record<SoundName, Voice> = {
  boom: { file: "sp-boom", gain: 0.9, vary: 0.08 },
  far: { file: "sp-far", gain: 0.65, vary: 0.08 },
  rumble: { file: "sp-rumble", gain: 1, vary: 0.08 },
  drone: { file: "sp-drone", gain: 0.35, loop: [0.2, 8.2] },
  surf: { file: "sp-surf-1940", gain: 0.32, loop: [0.2, 14.2] },
  engine: { file: "sp-launch-1940", gain: 0.24, loop: [0.2, 14.2] },
  flyby: { file: "sp-merlin-1940", gain: 0.7 },
  gunfire: { file: "sp-gunfire", gain: 0.8, vary: 0.05 },
  "heavy-prop": { file: "sp-heavy-prop", gain: 0.32, loop: [0.2, 14.2] },
  blast: { file: "sp-blast", gain: 1 },
  "blast-tail": { file: "sp-blast-tail", gain: 0.6 },
  wind: { file: "sp-wind", gain: 0.46, loop: [0.2, 14.2], floor: 210 },
  cicadas: { file: "sp-cicadas", gain: 0.34, loop: [0.2, 14.2] },
  fire: { file: "sp-fire", gain: 0.5, loop: [0.2, 14.2] },
  sea: { file: "sp-sea", gain: 0.5, loop: [0.2, 14.2] },
  hull: { file: "sp-hull", gain: 0.7, vary: 0.06 },
  fall: { file: "sp-fall", gain: 0.7, vary: 0.06 },
  splash: { file: "sp-splash", gain: 0.9 },
  toll: { file: "sp-toll", gain: 0.5 },
  bonsho: { file: "sp-bonsho", gain: 0.5 },
  "radial-pass": { file: "sp-radial-pass", gain: 0.7 },
  depth: { file: "sp-depth", gain: 0.9, vary: 0.06 },
  swell: { file: "sp-swell", gain: 0.5, loop: [0.2, 14.2] },
  shore: { file: "sp-shore", gain: 0.5, loop: [0.2, 14.2] },
  tank: { file: "sp-tank", gain: 0.85 },
  ramp: { file: "sp-ramp", gain: 0.85 },
  sand: { file: "sp-sand", gain: 0.85, vary: 0.05 },
  skid: { file: "sp-skid", gain: 0.85 },
};

const LOUD = 0.82;

type Pending = SoundCue & { since: number };

export class SetPieceAudio {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private master: GainNode | null = null;
  private paused = false;
  private pending: Pending[] = [];
  private readonly sources = new Set<AudioBufferSourceNode>();
  private readonly samples = new Map<SoundName, AudioBuffer>();

  constructor(enabled: boolean) {
    if (!enabled || typeof window === "undefined") return;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    const ac = new Ctor();
    const bus = ac.createGain();
    bus.gain.value = 0.85;
    const body = ac.createBiquadFilter();
    body.type = "lowshelf";
    body.frequency.value = 95;
    body.gain.value = 4;
    const glue = ac.createDynamicsCompressor();
    glue.threshold.value = -18;
    glue.knee.value = 14;
    glue.ratio.value = 3;
    glue.attack.value = 0.008;
    glue.release.value = 0.35;
    const ceiling = ac.createDynamicsCompressor();
    ceiling.threshold.value = -4;
    ceiling.knee.value = 0;
    ceiling.ratio.value = 20;
    ceiling.attack.value = 0.001;
    ceiling.release.value = 0.12;
    const out = ac.createGain();
    out.gain.value = LOUD;
    bus
      .connect(body)
      .connect(glue)
      .connect(ceiling)
      .connect(out)
      .connect(ac.destination);
    this.ctx = ac;
    this.bus = bus;
    this.master = out;
    if (ac.state === "suspended") void ac.resume();
  }

  load(cues: readonly SoundCue[]) {
    const ac = this.ctx;
    if (!ac) return;
    for (const kind of new Set(cues.map((cue) => cue.kind)))
      void loadSample(ac, VOICES[kind].file).then((buffer) => {
        if (!buffer || this.ctx !== ac) return;
        this.samples.set(kind, buffer);
        this.flush();
      });
  }

  play(cue: SoundCue, late = 0) {
    if (!this.ctx || cue.level <= 0) return;
    this.pending.push({ ...cue, since: this.ctx.currentTime - late });
    this.flush();
  }

  private flush() {
    if (this.paused || !this.ctx) return;
    const ready = this.pending.filter((cue) => this.samples.has(cue.kind));
    this.pending = this.pending.filter((cue) => !this.samples.has(cue.kind));
    for (const cue of ready) this.start(cue);
  }

  private start(cue: Pending) {
    const ac = this.ctx;
    const buffer = this.samples.get(cue.kind);
    if (!ac || !this.bus || !buffer) return;
    const voice = VOICES[cue.kind];
    const elapsed = Math.max(0, ac.currentTime - cue.since);
    const rate =
      (cue.rate ?? 1) *
      (voice.vary && !voice.loop
        ? 1 - voice.vary + Math.random() * voice.vary * 2
        : 1);
    const whole = buffer.duration / rate;
    const duration = voice.loop
      ? (cue.length ?? 8)
      : Math.min(whole, cue.length ?? whole);
    const remaining = duration - elapsed;
    if (remaining <= 0.05) return;
    const at = Math.max(ac.currentTime, cue.since) + 0.02;
    const source = ac.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = ac.createGain();
    const nodes: AudioNode[] = [source, gain];
    let tail: AudioNode = source;
    if (voice.floor) {
      const thin = ac.createBiquadFilter();
      thin.type = "highpass";
      thin.frequency.value = voice.floor;
      tail.connect(thin);
      tail = thin;
      nodes.push(thin);
    }
    if (cue.distance) {
      const air = ac.createBiquadFilter();
      air.type = "lowpass";
      air.Q.value = 0.4;
      air.frequency.value = Math.max(
        190,
        15000 * Math.exp(-cue.distance / 1.15)
      );
      tail.connect(air);
      tail = air;
      nodes.push(air);
    }
    tail.connect(gain);
    tail = gain;
    if (cue.pan !== undefined) {
      const panner = ac.createStereoPanner();
      const pan = Math.max(-1, Math.min(1, cue.pan));
      panner.pan.setValueAtTime(pan, at);
      if (cue.kind === "flyby")
        panner.pan.linearRampToValueAtTime(-pan, at + remaining);
      gain.connect(panner);
      tail = panner;
      nodes.push(panner);
    }
    tail.connect(this.bus);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      for (const node of nodes) node.disconnect();
    };
    const peak = Math.max(0.0002, voice.gain * cue.level);
    if (voice.loop) {
      const [from, to] = voice.loop;
      const rise = Math.min(cue.fade?.[0] ?? 1.4, remaining / 2);
      const fall = Math.min(cue.fade?.[1] ?? 1.4, remaining / 2);
      const span = to - from;
      source.loop = true;
      source.loopStart = from;
      source.loopEnd = to;
      gain.gain.setValueAtTime(peak * 0.03, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + rise);
      gain.gain.setValueAtTime(peak, at + remaining - fall);
      gain.gain.exponentialRampToValueAtTime(peak * 0.01, at + remaining);
      source.start(at, from + ((elapsed * rate + (cue.offset ?? 0)) % span));
      source.stop(at + remaining);
    } else {
      gain.gain.setValueAtTime(peak, at);
      source.start(at, elapsed * rate);
      if (duration < whole) {
        const fall = Math.min(cue.fade?.[1] ?? 0.15, remaining / 2);
        gain.gain.setValueAtTime(peak, at + remaining - fall);
        gain.gain.linearRampToValueAtTime(0, at + remaining);
        source.stop(at + remaining);
      }
    }
  }

  pause() {
    this.paused = true;
    if (this.ctx) void this.ctx.suspend();
  }

  resume() {
    this.paused = false;
    if (this.ctx) void this.ctx.resume();
    this.flush();
  }

  release(seconds: number) {
    this.pending = [];
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const gain = this.master.gain;
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + seconds);
  }

  stop() {
    this.pending = [];
    if (this.ctx && this.master) {
      this.master.gain.cancelScheduledValues(0);
      this.master.gain.value = LOUD;
    }
    for (const source of this.sources) source.stop();
    this.sources.clear();
  }

  dispose() {
    this.stop();
    void this.ctx?.close();
    this.ctx = null;
    this.bus = null;
    this.master = null;
    this.samples.clear();
  }
}

export function sustained(cue: SoundCue) {
  return !!VOICES[cue.kind].loop;
}
