/**
 * The guide's voice: one line at a time, played with Web Audio, on a word clock
 * that also runs with no sound at all. The clock is the wall's, not the
 * audio's, so a muted, blocked, missing or interrupted recording changes what
 * is heard and nothing else.
 */
import { lines, type LineId } from "../../content/guide.ts";

type Words = readonly (readonly [number, number])[];

/** How long a line waits for its recording before the captions go ahead. */
const PATIENCE = 1200;
/** Fades, in seconds: out when he is cut off, in when sound joins late. */
const FADE = 0.05;
/** Below the key sounds' peaks, so that a press is still heard under him. */
const VOLUME = 0.85;
/** Mouth levels per second of recording. */
const LEVELS = 100;
/** Decoded recordings kept in memory: a few, since each is about a megabyte. */
const KEPT = 6;

/** The last word that has begun, -1 before the first. */
export function wordAt(words: Words, t: number) {
  let at = words.length - 1;
  while (at >= 0 && words[at][0] > t) at--;
  return at;
}

/** How open the mouth is all through a recording, 0 to 1. */
export function mouthOf(samples: Float32Array, rate: number) {
  const step = rate / LEVELS;
  const size = Math.ceil(samples.length / step);
  const loud = new Float32Array(size);
  for (let f = 0; f < size; f++) {
    const end = Math.min(samples.length, Math.floor((f + 1) * step));
    let sum = 0;
    for (let i = Math.floor(f * step); i < end; i++) sum += samples[i] ** 2;
    loud[f] = Math.sqrt(sum / step);
  }
  const top = [...loud].sort((a, b) => a - b)[Math.floor(size * 0.95)] || 1;
  // Opens in about 30 ms and closes in about 70, so that it follows syllables
  // without shivering.
  let open = 0;
  return loud.map((value) => {
    const aim = Math.min(1, Math.max(0, value / top - 0.08) / 0.92) ** 0.8;
    open += (aim - open) * (aim > open ? 0.32 : 0.14);
    return open;
  });
}

/** The same with no recording to measure: a few syllables inside each word. */
export function mouthAt(words: Words, t: number) {
  const word = words[wordAt(words, t)];
  if (!word || t >= word[1]) return 0;
  const length = word[1] - word[0];
  const beats = Math.max(1, Math.round(length / 0.19));
  return 0.75 * Math.sin((Math.PI * beats * (t - word[0])) / length) ** 2;
}

/**
 * A context that has only just started does not yet know how late its sound
 * is heard, and the first line would run ahead of itself. A moment's wait
 * fixes that; once it is running this returns at once.
 */
async function settled(ctx: AudioContext) {
  const known = () =>
    ctx.currentTime > 0.3 ||
    (ctx.currentTime > 0 && (ctx.outputLatency ?? 1) > 0);
  for (let i = 0; i < 15 && !known(); i++)
    await new Promise((next) => setTimeout(next, 20));
}

type Sound = { buffer: AudioBuffer; mouth: Float32Array };
type Line = {
  id: LineId;
  words: Words;
  /** When it began, in performance.now() time. Undefined while it loads. */
  began?: number;
  sound?: Sound;
  source?: AudioBufferSourceNode;
  gain?: GainNode;
  timer?: ReturnType<typeof setTimeout>;
  finish: (how: "done" | "cut") => void;
};

export class Speaker {
  /** Told when a line begins, moves to its next word or ends, and on mute. */
  onChange: (() => void) | null = null;
  private quiet = false;
  private gone = false;
  private ctx?: AudioContext;
  private line?: Line;
  private files = new Map<LineId, Promise<ArrayBuffer>>();
  private sounds = new Map<LineId, Sound>();

  constructor() {
    // A phone call or a locked screen can stop the context. The next tap is
    // the first moment at which a browser lets it start again.
    addEventListener("pointerup", this.revive, true);
    addEventListener("keydown", this.revive, true);
  }

  get muted() {
    return this.quiet;
  }
  set muted(value: boolean) {
    if (value === this.quiet) return;
    this.quiet = value;
    const { line } = this;
    if (value && line) this.hush(line);
    else if (line) void this.join(line);
    this.onChange?.();
  }

  /** Fetches a line that is likely to come next. It makes no sound. */
  preload(id: LineId) {
    if (!this.quiet) this.file(id).catch(() => {});
  }

  /** Says a line and cuts the one before it. Call it from a click if it can
      be the first, since that is when browsers allow sound. */
  async say(id: LineId): Promise<"done" | "cut"> {
    this.stop();
    if (this.gone) return "cut";
    return new Promise((finish) => {
      const line: Line = { id, words: lines[id].words, finish };
      this.line = line;
      const begin = () => {
        if (this.line !== line || line.began !== undefined) return;
        clearTimeout(line.timer);
        line.began = performance.now();
        this.tick(line);
      };
      if (this.quiet) return begin();
      line.timer = setTimeout(begin, PATIENCE);
      void this.join(line).then(begin);
    });
  }

  stop() {
    const { line } = this;
    if (!line) return;
    this.line = undefined;
    clearTimeout(line.timer);
    this.hush(line);
    line.finish("cut");
    this.onChange?.();
  }

  /** The word being said, which stays lit until the next one. -1 if silent. */
  word() {
    const { line } = this;
    return line ? wordAt(line.words, this.time(line)) : -1;
  }

  level() {
    const { line } = this;
    if (!line) return 0;
    const t = this.time(line);
    if (t < 0) return 0;
    if (!line.sound) return mouthAt(line.words, t);
    const { mouth } = line.sound;
    const at = t * LEVELS;
    const from = mouth[Math.floor(at)] ?? 0;
    const to = mouth[Math.floor(at) + 1] ?? 0;
    return from + (to - from) * (at % 1);
  }

  destroy() {
    this.onChange = null;
    this.stop();
    this.gone = true;
    removeEventListener("pointerup", this.revive, true);
    removeEventListener("keydown", this.revive, true);
    const { ctx } = this;
    this.ctx = undefined;
    // After the fade, or it ends with a click.
    if (ctx) setTimeout(() => void ctx.close().catch(() => {}), 100);
  }

  private revive = () => {
    if (this.ctx && !this.quiet && this.ctx.state !== "running")
      void this.ctx.resume().catch(() => {});
  };

  /** Seconds into the line; negative until it begins. */
  private time(line: Line) {
    return line.began === undefined
      ? -1
      : (performance.now() - line.began) / 1000;
  }

  /** Wakes at each new word, and at the end. */
  private tick = (line: Line) => {
    if (this.line !== line) return;
    const t = this.time(line);
    const { words } = line;
    const end = line.sound?.buffer.duration ?? words[words.length - 1][1];
    if (t >= end) {
      this.line = undefined;
      line.finish("done");
    } else {
      const next = words[wordAt(words, t) + 1]?.[0] ?? end;
      line.timer = setTimeout(this.tick, (next - t) * 1000 + 1, line);
    }
    this.onChange?.();
  };

  /** Gives a line its sound, from wherever the line has got to. */
  private async join(line: Line) {
    const ctx = this.wake();
    if (!ctx) return;
    let sound: Sound;
    try {
      sound = await this.sound(ctx, line.id);
      if (ctx.state !== "running") await ctx.resume();
      await settled(ctx);
    } catch {
      return;
    }
    if (this.line !== line || this.quiet || line.source) return;
    if (ctx.state !== "running") return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = sound.buffer;
    source.connect(gain).connect(ctx.destination);
    const late = line.began !== undefined;
    if (!late) {
      clearTimeout(line.timer);
      // What is scheduled now is heard a little later, on some headphones a
      // lot later. Captions and mouth wait for it.
      line.began = performance.now() + (ctx.outputLatency || 0) * 1000;
    }
    const at = late ? this.time(line) + (ctx.outputLatency || 0) : 0;
    if (at >= sound.buffer.duration) return;
    gain.gain.value = late ? 0 : VOLUME;
    if (late) gain.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE);
    source.start(0, at);
    Object.assign(line, { sound, source, gain });
    if (!late) this.tick(line);
  }

  private hush(line: Line) {
    const { source, gain } = line;
    line.source = line.gain = undefined;
    if (!source || !gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + FADE);
    source.stop(now + FADE + 0.01);
  }

  /** Makes or wakes the context, once the visitor has touched the page. */
  private wake() {
    if (this.gone || this.quiet || typeof AudioContext === "undefined") return;
    if (!this.ctx) {
      if (navigator.userActivation?.hasBeenActive === false) return;
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      // An interrupted recording would carry on later, behind the captions.
      // It is dropped, and picked up again where the line has got to.
      this.ctx.onstatechange = () => {
        const { line, ctx } = this;
        if (!line || !ctx) return;
        if (ctx.state !== "running") this.hush(line);
        else if (line.began !== undefined) void this.join(line);
      };
    }
    this.revive();
    return this.ctx;
  }

  private file(id: LineId) {
    let file = this.files.get(id);
    if (!file) {
      file = fetch(lines[id].src).then((answer) => {
        if (!answer.ok) throw new Error(`${answer.status} for ${id}`);
        return answer.arrayBuffer();
      });
      this.files.set(id, file);
      // A failed fetch may work next time.
      file.catch(() => this.files.delete(id));
    }
    return file;
  }

  private async sound(ctx: AudioContext, id: LineId) {
    let sound = this.sounds.get(id);
    if (!sound) {
      // Decoding empties the buffer it is given, so it gets a copy.
      const bytes = (await this.file(id)).slice(0);
      const buffer = await ctx.decodeAudioData(bytes);
      const mouth = mouthOf(buffer.getChannelData(0), buffer.sampleRate);
      sound = { buffer, mouth };
    }
    this.sounds.delete(id);
    this.sounds.set(id, sound);
    if (this.sounds.size > KEPT)
      this.sounds.delete(this.sounds.keys().next().value!);
    return sound;
  }
}
