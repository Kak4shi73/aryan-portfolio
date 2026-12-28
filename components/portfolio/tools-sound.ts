/**
 * The keyboard's voice, made with Web Audio: no samples, no library. Each
 * sound is a few milliseconds of noise shaped here into a buffer. Keys thock,
 * the knob ticks and, where the browser can, taps the hand. This file imports
 * nothing, so a test can render it offline and measure it.
 *
 * The voice of a damped board with thick caps: low in the middle, dense and
 * over at once. No resonant filter and no held tone anywhere, since anything
 * that rings sounds like a drum or a hollow box.
 */

export type Sound = "down" | "up" | "detent";
export type Shape = { pitch?: number; level?: number; variant?: number };

/**
 * One layer of a sound: noise held between two frequencies, or a single soft
 * thud (a sine so damped that it barely completes a cycle). Times in seconds;
 * `decay` is how long it takes to fall to about a third.
 */
type Layer = { peak: number; attack: number; decay: number; delay?: number } & (
  { band: [number, number] } | { thud: number }
);

const recipes: Record<Sound, { length: number; layers: Layer[] }> = {
  down: {
    length: 0.05,
    layers: [
      { band: [200, 600], peak: 0.82, attack: 0.0006, decay: 0.0052 },
      { thud: 290, peak: 0.85, attack: 0.0005, decay: 0.0043 },
      { thud: 470, peak: 0.42, attack: 0.0004, decay: 0.0031 },
      { band: [2000, 4600], peak: 0.46, attack: 0.0001, decay: 0.0009 },
    ],
  },
  up: {
    length: 0.032,
    layers: [
      // The cap coming home: rounder start, lighter and higher.
      { band: [480, 1400], peak: 1, attack: 0.0018, decay: 0.0032 },
      { thud: 520, peak: 0.34, attack: 0.001, decay: 0.0025 },
      { band: [2600, 5000], peak: 0.2, attack: 0.0004, decay: 0.0008 },
    ],
  },
  detent: {
    length: 0.022,
    layers: [
      // Small and crisp, high enough for a laptop's speakers.
      { band: [1900, 4800], peak: 1, attack: 0.0001, decay: 0.0011 },
      { thud: 1250, peak: 0.55, attack: 0.0002, decay: 0.0014 },
      { thud: 480, peak: 0.3, attack: 0.0004, decay: 0.0022 },
    ],
  },
};
/** The loudest sample of each at level 1. */
const loudness: Record<Sound, number> = { down: 0.66, up: 0.17, detent: 0.36 };
/** Takes of each sound, so that no two presses in a row are identical. */
const VARIANTS = 6;
/** The seed of a key's body. Every take shares it, so that each press has the
    same weight; only its clack and the pitch of its thuds differ. */
const BODY = 31;

/** A small fixed generator: the same takes on every visit and in every test. */
function random(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

/** A second order high or low pass with no resonant peak. */
function pass(
  data: Float32Array,
  kind: "high" | "low",
  frequency: number,
  rate: number,
) {
  const w = (2 * Math.PI * Math.min(frequency, rate * 0.45)) / rate;
  const alpha = Math.sin(w) / Math.SQRT2;
  const cos = Math.cos(w);
  const side = kind === "low" ? (1 - cos) / 2 : (1 + cos) / 2;
  const middle = kind === "low" ? 1 - cos : -(1 + cos);
  const a0 = 1 + alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y =
      (side * x + middle * x1 + side * x2 + 2 * cos * y1 - (1 - alpha) * y2) /
      a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

function scale(data: Float32Array, to: number) {
  let top = 0;
  for (const value of data) top = Math.max(top, Math.abs(value));
  if (top) for (let i = 0; i < data.length; i++) data[i] *= to / top;
}

/** Writes one take of a sound, peaking at 1. */
function shapeTake(sound: Sound, take: number, rate: number) {
  const { length, layers } = recipes[sound];
  const size = Math.ceil(length * rate);
  const mix = new Float32Array(size);
  layers.forEach((layer, n) => {
    const data = new Float32Array(size);
    const clack = n === layers.length - 1;
    const noise = random(
      (clack || sound !== "down" ? 1 + take * 31 : BODY) + n * 7 + sound.length,
    );
    const lead = layer.delay ?? 0;
    for (let i = 0; i < size; i++) {
      const t = i / rate - lead;
      if (t < 0) continue;
      const envelope =
        Math.min(1, t / layer.attack) * Math.exp(-t / layer.decay);
      data[i] =
        envelope *
        ("thud" in layer
          ? Math.sin(2 * Math.PI * layer.thud * (1 + (take - 2.5) * 0.016) * t)
          : noise());
    }
    if ("band" in layer) {
      pass(data, "high", layer.band[0], rate);
      pass(data, "low", layer.band[1], rate);
    }
    scale(data, layer.peak);
    for (let i = 0; i < size; i++) mix[i] += data[i];
  });
  // No boom under it.
  pass(mix, "high", sound === "down" ? 170 : 300, rate);
  // Down to silence before the end, so that nothing is cut off with a tick.
  const tail = Math.ceil(0.006 * rate);
  for (let i = 0; i < tail; i++) mix[size - 1 - i] *= i / tail;
  scale(mix, 1);
  return mix;
}

const takes = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
function buffer(ctx: BaseAudioContext, sound: Sound, take: number) {
  let made = takes.get(ctx);
  if (!made) takes.set(ctx, (made = new Map()));
  const id = sound + take;
  let found = made.get(id);
  if (!found) {
    const data = shapeTake(sound, take, ctx.sampleRate);
    found = ctx.createBuffer(1, data.length, ctx.sampleRate);
    found.getChannelData(0).set(data);
    made.set(id, found);
  }
  return found;
}

/** Draws one sound into any context, starting at `at`. */
export function strike(
  ctx: BaseAudioContext,
  out: AudioNode,
  sound: Sound,
  at: number,
  { pitch = 1, level = 1, variant = 0 }: Shape = {},
) {
  const source = ctx.createBufferSource();
  source.buffer = buffer(ctx, sound, variant % VARIANTS);
  source.playbackRate.value = pitch;
  const gain = ctx.createGain();
  gain.gain.value = loudness[sound] * level;
  source.connect(gain).connect(out);
  source.start(at);
}

/**
 * Where every sound goes. Untouched up to 0.6 of full scale, then bent so that
 * no pile-up of keys can reach it. It adds no delay, unlike a compressor.
 */
export function master(ctx: BaseAudioContext): AudioNode {
  const limit = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1;
    const a = Math.abs(x);
    curve[i] =
      Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  limit.curve = curve;
  limit.connect(ctx.destination);
  return limit;
}

/* The mute switch, remembered. Storage can be missing or refused. */
const KEY = "keys-muted";
let muted: boolean | undefined;
const listeners = new Set<() => void>();
export function isMuted() {
  if (muted === undefined) {
    try {
      muted = localStorage.getItem(KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}
export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem(KEY, value ? "1" : "0");
  } catch {}
  listeners.forEach((tell) => tell());
}
export function onMuted(tell: () => void) {
  listeners.add(tell);
  return () => void listeners.delete(tell);
}

/** Plays the sounds. Call it from input handlers only, never from a timer's own idea. */
export class Voice {
  private ctx?: AudioContext;
  private out?: AudioNode;
  private recent: number[] = [];
  private ticked = -Infinity;
  private take = 0;

  /** Makes or wakes the context, if the browser has seen a gesture. */
  wake() {
    if (isMuted() || typeof AudioContext === "undefined") return;
    const gesture = navigator.userActivation;
    if (!this.ctx) {
      if (gesture && !gesture.hasBeenActive) return;
      try {
        this.ctx = new AudioContext({ latencyHint: "interactive" });
      } catch {
        return;
      }
      this.out = master(this.ctx);
    }
    if (this.ctx.state !== "running") {
      // Anything scheduled now would pile up and burst out later.
      if (gesture && !gesture.isActive) return;
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** True if it was heard, or is about to be. */
  play(sound: Sound, { pitch = 1, level = 1 }: Shape = {}, delay = 0) {
    const ctx = this.wake();
    if (!ctx) return false;
    const now = ctx.currentTime;
    // Fast typing overlaps: each new sound gives way to those just before it.
    this.recent = this.recent.filter((time) => now - time < 0.05);
    const crowd = Math.sqrt(1 + 0.5 * this.recent.length);
    this.recent.push(now);
    // No two presses of a real key sound quite the same, and the same take
    // never comes twice running.
    const vary = (by: number) => 1 + (Math.random() - 0.5) * by;
    this.take =
      (this.take + 1 + Math.floor(Math.random() * (VARIANTS - 1))) % VARIANTS;
    strike(ctx, this.out!, sound, now + delay, {
      pitch: pitch * vary(0.05),
      level: (level * vary(0.12)) / crowd,
      variant: this.take,
    });
    return true;
  }

  /** One notch of the knob: higher turning on, lower turning back. */
  detent(by: number) {
    const now = performance.now();
    if (isMuted() || now - this.ticked < 32) return;
    this.ticked = now;
    this.play("detent", { pitch: by > 0 ? 1.12 : 0.88 });
    // iOS Safari has no vibrate; elsewhere it is refused before the first tap.
    if (navigator.userActivation?.hasBeenActive !== false)
      navigator.vibrate?.(6);
  }

  close() {
    void this.ctx?.close();
    this.ctx = undefined;
  }
}
