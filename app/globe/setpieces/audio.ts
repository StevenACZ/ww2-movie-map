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
  | "skid"
  | "siren"
  | "boots"
  | "gulls"
  | "rocket"
  | "oar"
  | "collapse"
  | "cannon"
  | "steps"
  | "troop"
  | "sled"
  | "tracks"
  | "walk"
  | "truck"
  | "hoist"
  | "tin-rain"
  | "rain"
  | "thunder"
  | "crack"
  | "alarm"
  | "toads"
  | "reel"
  | "desert"
  | "gust"
  | "crawl"
  | "visit"
  | "roll"
  | "echo"
  | "lancaster"
  | "raid-siren"
  | "hose"
  | "cart"
  | "town"
  | "chalk"
  | "flak-a"
  | "flak-b"
  | "flak-c"
  | "masonry"
  | "grit"
  | "latch"
  | "dig"
  | "sacks"
  | "nightbird"
  | "signal"
  | "mine"
  | "clods"
  | "gun"
  | "gun-b"
  | "gun-c"
  | "gun-d"
  | "gun-e"
  | "peal"
  | "whistle"
  | "charge"
  | "barrage"
  | "pond"
  | "grass"
  | "merlin"
  | "merlin-start"
  | "merlin-low"
  | "merlin-near"
  | "merlin-high"
  | "merlin-idle"
  | "dogfight"
  | "brownings"
  | "brownings-b"
  | "brownings-c"
  | "brownings-d"
  | "mg-nose"
  | "merlin-dive"
  | "merlin-wide"
  | "spitfire"
  | "daimler"
  | "hand-bell"
  | "plotting"
  | "turf"
  | "rend"
  | "canopy"
  | "rooks"
  | "halyard"
  | "dash"
  | "lone"
  | "key"
  | "tunnel"
  | "fuse"
  | "heave"
  | "pings"
  | "wires"
  | "wreck"
  | "river"
  | "snap"
  | "plops"
  | "surge"
  | "nades"
  | "bursts"
  | "column"
  | "larks"
  | "wheat"
  | "diesel"
  | "t34"
  | "t34-pass"
  | "armor"
  | "carpet"
  | "sturm"
  | "ditch"
  | "zvon"
  | "rocket-b"
  | "plate"
  | "cookoff"
  | "t34-duel"
  | "salvo-a"
  | "salvo-b"
  | "salvo-c"
  | "corsair-a"
  | "corsair-b"
  | "corsair-c"
  | "wing-guns-a"
  | "wing-guns-b"
  | "amtrac"
  | "grind"
  | "ash-walk"
  | "ash-run"
  | "lava-cave"
  | "cave-gun"
  | "shell-case"
  | "ash-burst-a"
  | "ash-burst-b"
  | "ash-burst-c"
  | "ash-burst-d"
  | "far-burst-a"
  | "far-burst-b"
  | "far-burst-c"
  | "pencil"
  | "tunnel-steps"
  | "overhead-a"
  | "overhead-b"
  | "ship-horns"
  | "beach-cheer"
  | "summit-flag"
  | "speed-graphic"
  | "b29-landing"
  | "island-today"
  | "blackbird"
  | "soup"
  | "banner"
  | "scuff"
  | "coal"
  | "park"
  | "treads"
  | "rattle-a"
  | "rattle-b"
  | "rattle-c"
  | "rattle-d"
  | "rattle-e"
  | "rattle-f"
  | "rattle-g"
  | "rattle-h"
  | "nade-a"
  | "nade-b"
  | "nade-c"
  | "tread-under";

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
  siren: { file: "sp-siren", gain: 0.6 },
  boots: { file: "sp-boots", gain: 0.6 },
  gulls: { file: "sp-gulls", gain: 0.45 },
  rocket: { file: "sp-rocket", gain: 0.75, loop: [0.2, 5.4] },
  oar: { file: "sp-oar", gain: 0.6, loop: [0.2, 6.5] },
  collapse: { file: "sp-collapse", gain: 0.95 },
  cannon: { file: "sp-cannon", gain: 0.8, vary: 0.05 },
  steps: { file: "sp-steps", gain: 0.6, loop: [0.2, 20] },
  troop: { file: "sp-troop", gain: 0.5, loop: [0.2, 10.2] },
  sled: { file: "sp-sled", gain: 0.5 },
  tracks: { file: "sp-tank", gain: 0.85, loop: [0.1, 8.1] },
  walk: { file: "sp-walk", gain: 0.5, loop: [0.2, 10.2] },
  truck: { file: "sp-truck", gain: 0.6, loop: [0.2, 6.2] },
  hoist: { file: "sp-hoist", gain: 0.5, loop: [0.2, 6.2] },
  "tin-rain": { file: "sp-tin-rain", gain: 0.6, loop: [0.2, 6.2] },
  rain: { file: "sp-rain", gain: 0.55, loop: [0.2, 6.2] },
  thunder: { file: "sp-thunder", gain: 0.85 },
  crack: { file: "sp-crack", gain: 0.6 },
  alarm: { file: "sp-alarm", gain: 0.3 },
  toads: { file: "sp-toads", gain: 0.6, loop: [0.2, 9.2] },
  reel: { file: "sp-reel", gain: 0.5, loop: [0.2, 4.1] },
  desert: { file: "sp-desert", gain: 0.6, loop: [0.2, 14.2] },
  gust: { file: "sp-gust", gain: 0.8 },
  crawl: { file: "sp-crawl", gain: 0.7 },
  visit: { file: "sp-visit", gain: 0.6 },
  roll: { file: "sp-roll", gain: 0.6 },
  echo: { file: "sp-echo", gain: 0.8 },
  lancaster: { file: "sp-lancaster", gain: 0.85 },
  "raid-siren": { file: "sp-raid-siren", gain: 0.5 },
  hose: { file: "sp-hose", gain: 0.4, loop: [0.2, 14.2] },
  cart: { file: "sp-cart", gain: 0.5, loop: [0.2, 8.2] },
  town: { file: "sp-town", gain: 0.5, loop: [0.2, 14.2] },
  chalk: { file: "sp-chalk", gain: 0.6 },
  "flak-a": { file: "sp-flak-a", gain: 0.9 },
  "flak-b": { file: "sp-flak-b", gain: 0.9 },
  "flak-c": { file: "sp-flak-c", gain: 0.9 },
  masonry: { file: "sp-masonry", gain: 0.95 },
  grit: { file: "sp-grit", gain: 0.5 },
  latch: { file: "sp-latch", gain: 0.6 },
  dig: { file: "sp-dig", gain: 0.6 },
  sacks: { file: "sp-sacks", gain: 0.7 },
  nightbird: { file: "sp-nightbird", gain: 0.5 },
  signal: { file: "sp-signal", gain: 0.6 },
  mine: { file: "sp-mine", gain: 1 },
  clods: { file: "sp-clods", gain: 0.7 },
  gun: { file: "sp-gun", gain: 0.9 },
  "gun-b": { file: "sp-gun-b", gain: 0.9 },
  "gun-c": { file: "sp-gun-c", gain: 0.9 },
  "gun-d": { file: "sp-gun-d", gain: 0.9 },
  "gun-e": { file: "sp-gun-e", gain: 0.9 },
  peal: { file: "sp-peal", gain: 0.9 },
  whistle: { file: "sp-whistle", gain: 0.5 },
  charge: { file: "sp-charge", gain: 0.6 },
  barrage: { file: "sp-barrage", gain: 0.8 },
  pond: { file: "sp-pond", gain: 0.5, loop: [0.2, 9.6] },
  grass: { file: "sp-grass", gain: 0.6 },
  merlin: { file: "sp-merlin", gain: 0.62, loop: [0.2, 14.2] },
  "merlin-start": { file: "sp-merlin-start", gain: 0.7 },
  "merlin-low": { file: "sp-merlin-low", gain: 0.85 },
  "merlin-near": { file: "sp-merlin-near", gain: 0.9 },
  "merlin-high": { file: "sp-merlin-high", gain: 0.9 },
  "merlin-idle": { file: "sp-merlin-idle", gain: 0.6 },
  dogfight: { file: "sp-dogfight", gain: 0.6 },
  brownings: { file: "sp-brownings", gain: 0.8 },
  "brownings-b": { file: "sp-brownings-b", gain: 0.8 },
  "brownings-c": { file: "sp-brownings-c", gain: 0.85 },
  "brownings-d": { file: "sp-brownings-d", gain: 0.85 },
  "mg-nose": { file: "sp-mg-nose", gain: 0.85 },
  "merlin-dive": { file: "sp-merlin-dive", gain: 0.9 },
  "merlin-wide": { file: "sp-merlin-wide", gain: 0.9 },
  spitfire: { file: "sp-spitfire", gain: 0.62, loop: [0.2, 12.2] },
  daimler: { file: "sp-daimler", gain: 0.62, loop: [0.2, 12.2] },
  "hand-bell": { file: "sp-hand-bell", gain: 0.4 },
  plotting: { file: "sp-plotting", gain: 0.8 },
  turf: { file: "sp-turf", gain: 0.5 },
  rend: { file: "sp-rend", gain: 0.95 },
  canopy: { file: "sp-canopy", gain: 0.85 },
  rooks: { file: "sp-rooks", gain: 0.35 },
  halyard: { file: "sp-halyard", gain: 0.4 },
  dash: { file: "sp-dash", gain: 0.7 },
  lone: { file: "sp-lone", gain: 0.6 },
  key: { file: "sp-key", gain: 0.7 },
  tunnel: { file: "sp-tunnel", gain: 0.5 },
  fuse: { file: "sp-fuse", gain: 0.55 },
  heave: { file: "sp-heave", gain: 0.7 },
  pings: { file: "sp-pings", gain: 0.55 },
  wires: { file: "sp-wires", gain: 0.8 },
  wreck: { file: "sp-wreck", gain: 0.95 },
  river: { file: "sp-river", gain: 0.55 },
  snap: { file: "sp-snap", gain: 1 },
  plops: { file: "sp-plops", gain: 0.7 },
  surge: { file: "sp-surge", gain: 0.9 },
  nades: { file: "sp-nades", gain: 0.9 },
  bursts: { file: "sp-bursts", gain: 0.8 },
  column: { file: "sp-column", gain: 0.8 },
  larks: { file: "sp-larks", gain: 0.5, loop: [0.2, 14.2] },
  wheat: { file: "sp-wheat", gain: 0.5, loop: [0.2, 14.2] },
  diesel: { file: "sp-diesel", gain: 0.6, loop: [0.2, 9.2] },
  t34: { file: "sp-t34", gain: 0.75, loop: [0.2, 10.2] },
  "t34-pass": { file: "sp-t34-pass", gain: 0.85 },
  armor: { file: "sp-armor", gain: 0.95 },
  carpet: { file: "sp-carpet", gain: 0.9 },
  sturm: { file: "sp-sturm", gain: 0.9 },
  ditch: { file: "sp-ditch", gain: 0.95 },
  zvon: { file: "sp-zvon", gain: 0.6 },
  "rocket-b": { file: "sp-rocket-b", gain: 0.72, loop: [0.2, 5.4] },
  plate: { file: "sp-plate", gain: 0.9 },
  cookoff: { file: "sp-cookoff", gain: 1 },
  "t34-duel": { file: "sp-t34-duel", gain: 0.75, loop: [0.2, 10.2] },
  "salvo-a": { file: "sp-salvo-a", gain: 0.95 },
  "salvo-b": { file: "sp-salvo-b", gain: 0.95 },
  "salvo-c": { file: "sp-salvo-c", gain: 0.95 },
  "corsair-a": { file: "sp-corsair-a", gain: 0.9 },
  "corsair-b": { file: "sp-corsair-b", gain: 0.9 },
  "corsair-c": { file: "sp-corsair-c", gain: 0.9 },
  "wing-guns-a": { file: "sp-wing-guns-a", gain: 0.8 },
  "wing-guns-b": { file: "sp-wing-guns-b", gain: 0.8 },
  amtrac: { file: "sp-amtrac", gain: 0.6, loop: [0.2, 8.4] },
  grind: { file: "sp-grind", gain: 0.8 },
  "ash-walk": { file: "sp-ash-walk", gain: 0.8 },
  "ash-run": { file: "sp-ash-run", gain: 0.8 },
  "lava-cave": { file: "sp-lava-cave", gain: 0.6, loop: [0.2, 9.4] },
  "cave-gun": { file: "sp-cave-gun", gain: 1 },
  "shell-case": { file: "sp-shell-case", gain: 0.6 },
  "ash-burst-a": { file: "sp-ash-burst-a", gain: 0.95 },
  "ash-burst-b": { file: "sp-ash-burst-b", gain: 0.95 },
  "ash-burst-c": { file: "sp-ash-burst-c", gain: 0.95 },
  "ash-burst-d": { file: "sp-ash-burst-d", gain: 0.95 },
  "far-burst-a": { file: "sp-far-burst-a", gain: 0.8 },
  "far-burst-b": { file: "sp-far-burst-b", gain: 0.8 },
  "far-burst-c": { file: "sp-far-burst-c", gain: 0.8 },
  pencil: { file: "sp-pencil", gain: 0.6 },
  "tunnel-steps": { file: "sp-tunnel-steps", gain: 0.6 },
  "overhead-a": { file: "sp-overhead-a", gain: 0.8 },
  "overhead-b": { file: "sp-overhead-b", gain: 0.8 },
  "ship-horns": { file: "sp-ship-horns", gain: 0.7 },
  "beach-cheer": { file: "sp-beach-cheer", gain: 0.6 },
  "summit-flag": { file: "sp-summit-flag", gain: 0.6, loop: [0.2, 8.4] },
  "speed-graphic": { file: "sp-speed-graphic", gain: 0.8 },
  "b29-landing": { file: "sp-b29-landing", gain: 0.9 },
  "island-today": { file: "sp-island-today", gain: 0.7 },
  blackbird: { file: "sp-blackbird", gain: 0.65 },
  soup: { file: "sp-soup", gain: 0.8 },
  banner: { file: "sp-banner", gain: 0.7 },
  scuff: { file: "sp-scuff", gain: 0.7, loop: [0.2, 10.2] },
  coal: { file: "sp-coal", gain: 0.6 },
  park: { file: "sp-park", gain: 0.6 },
  treads: { file: "sp-treads", gain: 0.9 },
  "rattle-a": { file: "sp-rattle-a", gain: 0.8 },
  "rattle-b": { file: "sp-rattle-b", gain: 0.8 },
  "rattle-c": { file: "sp-rattle-c", gain: 0.8 },
  "rattle-d": { file: "sp-rattle-d", gain: 0.8 },
  "rattle-e": { file: "sp-rattle-e", gain: 0.8 },
  "rattle-f": { file: "sp-rattle-f", gain: 0.8 },
  "rattle-g": { file: "sp-rattle-g", gain: 0.8 },
  "rattle-h": { file: "sp-rattle-h", gain: 0.8 },
  "nade-a": { file: "sp-nade-a", gain: 0.9 },
  "nade-b": { file: "sp-nade-b", gain: 0.9 },
  "nade-c": { file: "sp-nade-c", gain: 0.9 },
  "tread-under": { file: "sp-tread-under", gain: 0.9 },
};

const LOUD = 0.82;
const TAKE_IN = 0.025;
const TAKE_OUT = 0.012;

type Pending = SoundCue & { since: number };

function scatter(at: number) {
  const s = Math.sin(at * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export class SetPieceAudio {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private master: GainNode | null = null;
  private take: GainNode | null = null;
  private paused = false;
  private speed = 1;
  private volume = 1;
  private pending: Pending[] = [];
  private readonly sources = new Map<AudioBufferSourceNode, AudioNode[]>();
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

  get context() {
    return this.ctx;
  }

  get locked() {
    return !this.paused && this.ctx?.state === "suspended";
  }

  setSpeed(speed: number) {
    this.speed = speed;
  }

  setVolume(volume: number) {
    this.volume = volume;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(LOUD * volume, this.ctx.currentTime, 0.03);
  }

  sync(cues: readonly SoundCue[], t: number) {
    this.cut();
    for (const cue of cues) if (cue.at <= t) this.play(cue, t - cue.at);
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
    this.pending.push({
      ...cue,
      since: this.ctx.currentTime - late / this.speed,
    });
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
      (voice.loop ? 1 : this.speed) *
      (voice.vary && !voice.loop
        ? 1 - voice.vary + scatter(cue.at) * voice.vary * 2
        : 1);
    const whole = buffer.duration / rate;
    const length =
      cue.length === undefined ? undefined : cue.length / this.speed;
    const duration = voice.loop
      ? (length ?? 8 / this.speed)
      : Math.min(whole, length ?? whole);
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
    tail.connect(this.output());
    this.sources.set(source, nodes);
    source.onended = () => {
      this.sources.delete(source);
      for (const node of nodes) node.disconnect();
    };
    const peak = Math.max(0.0002, voice.gain * cue.level);
    if (voice.loop) {
      const [from, to] = voice.loop;
      const rise =
        elapsed > 0.3
          ? Math.min(0.12, remaining / 2)
          : Math.min((cue.fade?.[0] ?? 1.4) / this.speed, remaining / 2);
      const fall = Math.min((cue.fade?.[1] ?? 1.4) / this.speed, remaining / 2);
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

  private output() {
    const ac = this.ctx!;
    if (this.take) return this.take;
    const take = ac.createGain();
    const from = ac.currentTime + 0.02;
    take.gain.setValueAtTime(0, from);
    take.gain.linearRampToValueAtTime(1, from + TAKE_IN);
    take.connect(this.bus!);
    this.take = take;
    return take;
  }

  cut() {
    const { ctx, take } = this;
    if (!ctx || !take || !this.sources.size || ctx.state !== "running") {
      this.stop();
      return;
    }
    this.pending = [];
    this.restore();
    const now = ctx.currentTime;
    take.gain.cancelScheduledValues(now);
    take.gain.setValueAtTime(take.gain.value, now);
    take.gain.linearRampToValueAtTime(0, now + TAKE_OUT);
    let left = this.sources.size;
    for (const [source, nodes] of this.sources) {
      source.onended = () => {
        for (const node of nodes) node.disconnect();
        if (--left === 0) take.disconnect();
      };
      source.stop(now + TAKE_OUT + 0.01);
    }
    this.sources.clear();
    this.take = null;
  }

  private restore() {
    if (!this.master) return;
    this.master.gain.cancelScheduledValues(0);
    this.master.gain.value = LOUD * this.volume;
  }

  stop() {
    this.pending = [];
    this.restore();
    for (const [source, nodes] of this.sources) {
      source.onended = null;
      source.stop();
      for (const node of nodes) node.disconnect();
    }
    this.sources.clear();
    this.take?.disconnect();
    this.take = null;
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
