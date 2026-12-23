export interface Score {
  file: string;
  gain: number;
  at: number;
  level: readonly (readonly [t: number, gain: number])[];
  title: string;
  isrc: string;
}

export const SCORES: Partial<Record<string, Score>> = {
  messines: {
    file: "mu-messines",
    title: "Dark Times",
    isrc: "USUAN1100747",
    gain: 0.07,
    at: 12.3,
    level: [
      [12.3, 0],
      [13.8, 1],
      [17.8, 1],
      [18.9, 0],
    ],
  },
  dunkirk: {
    file: "mu-dunkirk",
    title: "At Launch",
    isrc: "USUAN1100539",
    gain: 0.168,
    at: 9.75,
    level: [
      [9.75, 0],
      [10.5, 1.3],
      [19.4, 1.3],
      [20.2, 0.8],
      [25.9, 0.8],
      [26.5, 0.5],
      [29.5, 0.5],
      [33.2, 0],
    ],
  },
  "battle-of-britain": {
    file: "mu-britain",
    title: "At Launch",
    isrc: "USUAN1100539",
    gain: 0.2,
    at: 6.1,
    level: [
      [6.1, 0],
      [7, 1.1],
      [12, 1.1],
      [13.4, 1.7],
      [22.4, 1.7],
      [24.7, 0],
    ],
  },
  hiroshima: {
    file: "mu-hiroshima",
    title: "Heartbreaking",
    isrc: "USUAN1100208",
    gain: 0.09,
    at: 2,
    level: [
      [2, 0],
      [2.5, 1],
      [9, 1],
      [10.5, 1.26],
      [14.7, 1.26],
      [15, 1],
      [16.5, 1],
      [16.8, 1.26],
      [17.5, 1.26],
      [21.5, 0],
    ],
  },
  nagasaki: {
    file: "mu-nagasaki",
    title: "Dark Times",
    isrc: "USUAN1100747",
    gain: 0.094,
    at: 10,
    level: [
      [10, 0],
      [11.5, 0.8],
      [15, 0.8],
      [16.5, 1],
      [21, 1],
      [24, 0],
    ],
  },
  "pearl-harbor": {
    file: "mu-pearl-harbor",
    title: "Crypto",
    isrc: "USUAN1600013",
    gain: 0.237,
    at: 1.5,
    level: [
      [1.5, 0],
      [2, 0.84],
      [8, 0.84],
      [9.5, 1],
      [13.6, 1],
      [14.4, 0.56],
      [17.6, 0.56],
      [18.4, 1],
      [20, 1],
      [22, 0],
    ],
  },
  midway: {
    file: "mu-midway",
    title: "Industrial Cinematic",
    isrc: "USUAN1600047",
    gain: 0.234,
    at: 14.7,
    level: [
      [14.7, 0],
      [15.3, 0.8],
      [18, 0.8],
      [19.2, 1],
      [23.8, 1],
      [25.3, 0],
    ],
  },
  "d-day": {
    file: "mu-d-day",
    title: "At Launch",
    isrc: "USUAN1100539",
    gain: 0.158,
    at: 9.8,
    level: [
      [9.8, 0],
      [10.6, 1.15],
      [13.7, 1.15],
      [14.4, 0.63],
      [19, 0.63],
      [19.8, 1],
      [21, 1],
      [23.5, 0],
    ],
  },
  stalingrad: {
    file: "mu-stalingrad",
    title: "Dark Times",
    isrc: "USUAN1100747",
    gain: 0.133,
    at: 50.5,
    level: [
      [50.5, 0],
      [51.6, 1],
      [55.4, 1],
      [56.4, 1.15],
      [61.4, 1.15],
      [64, 0],
    ],
  },
  "bombing-of-berlin": {
    file: "mu-berlin",
    title: "Heartbreaking",
    isrc: "USUAN1100208",
    gain: 0.09,
    at: 55.35,
    level: [
      [55.35, 1],
      [61.8, 1],
      [63.7, 0],
    ],
  },
  trinity: {
    file: "mu-trinity",
    title: "Crypto",
    isrc: "USUAN1600013",
    gain: 0.188,
    at: 9.4,
    level: [
      [9.4, 0],
      [10, 1],
      [15, 1],
      [15.6, 1.2],
      [19, 1.2],
      [20.5, 1],
      [24, 0],
    ],
  },
  remagen: {
    file: "mu-remagen",
    title: "Industrial Cinematic",
    isrc: "USUAN1600047",
    gain: 0.23,
    at: 4.2,
    level: [
      [4.2, 0],
      [5, 1.2],
      [7.2, 1.2],
      [7.8, 1.8],
      [9.8, 1.8],
      [10.4, 1.4],
      [12.6, 1.2],
      [14, 1],
      [15, 0.7],
      [16.5, 0.6],
      [16.75, 0],
      [22.6, 0],
      [23.4, 0.5],
      [23.85, 1.1],
      [32.6, 1.1],
      [34.7, 0],
    ],
  },
  "battle-of-kursk": {
    file: "mu-kursk",
    title: "At Launch",
    isrc: "USUAN1100539",
    gain: 0.2,
    at: 9.8,
    level: [
      [9.8, 0],
      [10.7, 1.5],
      [14.6, 1.5],
      [15.4, 1.1],
      [19.6, 1.1],
      [20.2, 1.6],
      [22.8, 1.4],
      [24.6, 0],
    ],
  },
  "iwo-jima": {
    file: "mu-iwo",
    title: "Lost Time",
    isrc: "USUAN1500032",
    gain: 0.17,
    at: 45.6,
    level: [
      [45.6, 0],
      [47, 0.8],
      [49.6, 0.8],
      [50.8, 1],
      [55, 1],
      [58.8, 1.25],
      [61.4, 1],
      [63, 0],
    ],
  },
  "fall-of-berlin": {
    file: "mu-fall-of-berlin",
    title: "Sad Trio",
    isrc: "USUAN1100089",
    gain: 0.09,
    at: 50.3,
    level: [
      [50.3, 0],
      [50.6, 1],
      [70.5, 1],
      [72.6, 0],
    ],
  },
};

export const MUSIC_REST = 0.6;

export function loudness(volume: number) {
  return (volume / MUSIC_REST) ** 2;
}

export function trackUrl(score: Score) {
  return `https://incompetech.com/music/royalty-free/index.html?isrc=${score.isrc}`;
}

const DRIFT = 0.18;

export function envelope(score: Score, t: number) {
  const keys = score.level;
  const first = keys[0]!;
  const last = keys.at(-1)!;
  if (t <= first[0]) return first[1] * score.gain;
  if (t >= last[0]) return last[1] * score.gain;
  let i = 0;
  while (keys[i + 1]![0] <= t) i++;
  const [from, a] = keys[i]!;
  const [to, b] = keys[i + 1]!;
  return (a + ((b - a) * (t - from)) / (to - from)) * score.gain;
}

export class SetPieceMusic {
  private readonly el: HTMLAudioElement;
  private readonly gain: GainNode;
  private playing = false;
  private speed = 1;

  constructor(
    private readonly ac: AudioContext,
    private readonly score: Score,
    private volume: number
  ) {
    const el = new Audio(`/audio/${score.file}.mp3`);
    el.preload = "auto";
    el.preservesPitch = true;
    this.el = el;
    this.gain = ac.createGain();
    this.gain.gain.value = 0;
    ac.createMediaElementSource(el).connect(this.gain).connect(ac.destination);
  }

  private place(t: number) {
    return t - this.score.at;
  }

  setVolume(volume: number) {
    this.volume = volume;
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.el.playbackRate = speed;
  }

  frame(t: number) {
    const target = envelope(this.score, t) * loudness(this.volume);
    this.gain.gain.setTargetAtTime(target, this.ac.currentTime, 0.06);
    if (!this.playing) return;
    const at = this.place(t);
    const { el } = this;
    const audible =
      this.volume > 0 && at >= 0 && !(el.duration > 0 && at >= el.duration);
    if (!audible) {
      if (!el.paused) el.pause();
      return;
    }
    if (Math.abs(el.currentTime - at) > DRIFT * Math.max(1, this.speed))
      el.currentTime = at;
    if (el.paused && this.ac.state === "running")
      void el.play().catch(() => {});
  }

  play(t: number) {
    this.playing = true;
    const at = this.place(t);
    if (at >= 0) {
      if (Math.abs(this.el.currentTime - at) > DRIFT) this.dip();
      this.el.currentTime = at;
    }
    this.frame(t);
  }

  private dip() {
    const now = this.ac.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(0, now);
  }

  pause() {
    this.playing = false;
    this.el.pause();
  }

  release(seconds: number) {
    const now = this.ac.currentTime;
    this.playing = false;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(0, now, seconds / 4);
  }

  dispose() {
    this.playing = false;
    this.el.pause();
    this.el.removeAttribute("src");
    this.el.load();
    this.gain.disconnect();
  }
}
