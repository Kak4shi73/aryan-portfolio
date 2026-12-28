/**
 * The keyboard's moving parts: one spring per keycap, with its shadow, shading
 * and the light under it, the knob and the line the screen types. One frame
 * loop, running only while something is unsettled or the screen is showing a
 * scene. Nothing here goes through React.
 */

export type Source = "hover" | "focus" | "press" | "typed" | "chip";

/** How far each kind of hold pushes a cap, in percent of its height. */
export const depth: Record<Source, number> = {
  hover: 2.5,
  focus: 2.5,
  press: 24,
  typed: 24,
  chip: -5,
};
const light: Record<Source, number> = {
  hover: 0.55,
  focus: 0.7,
  press: 1,
  typed: 1,
  chip: 0.8,
};

/* Coming back up: a spring with a small overshoot. */
const STIFFNESS = 760;
const DAMPING = 30;
/* Going down under a finger: at the bottom in a few frames, no bounce. */
const PRESS_STIFFNESS = 10000;
const PRESS_DAMPING = 200;
const STEP = 1 / 240;
/* The knob is heavier in the hand: quick to leave a notch, settling once. */
const KNOB_STIFFNESS = 900;
const KNOB_DAMPING = 37;
/** However short the press, the cap is seen at the bottom for this long. It is
    counted from the frame that shows it there, so a stalled page cannot eat it. */
const DWELL = 100;

type Parts = {
  cap: HTMLElement;
  glow: HTMLElement;
  shade: HTMLElement;
  dim: HTMLElement;
};
type Key = Parts & {
  y: number;
  v: number;
  g: number;
  holds: Set<Source>;
  /** Presses already let go, waiting for the cap to have been seen down. */
  lifting: Set<Source>;
  /** When the cap was first seen at the bottom, or 0. */
  low: number;
};
type Later = { at: number; run: () => void };
type Line = {
  typed: HTMLElement;
  rest: HTMLElement;
  full: string;
  count: number;
};

export class Board {
  private keys: Key[];
  private queue: Later[] = [];
  private line: Line;
  private frame = 0;
  private last = 0;
  private knob = { at: 0, v: 0, aim: 0 };
  still = false;
  /** The screen's scene is stepped by this same loop. */
  screen: ((elapsed: number) => boolean) | null = null;

  constructor(
    parts: Parts[],
    typed: HTMLElement,
    rest: HTMLElement,
    private dial: HTMLElement,
  ) {
    this.keys = parts.map((part) => ({
      ...part,
      y: 0,
      v: 0,
      g: 0,
      holds: new Set(),
      lifting: new Set(),
      low: 0,
    }));
    const full = (typed.textContent ?? "") + (rest.textContent ?? "");
    this.line = { typed, rest, full, count: full.length };
  }

  hold(index: number, source: Source) {
    const key = this.keys[index];
    if (!key) return;
    key.holds.add(source);
    if (source === "press" || source === "typed") {
      // A fresh press: it has to be seen for itself.
      key.lifting.delete(source);
      key.low = 0;
      // With motion reduced a quick tap has no travel to watch: darken instead.
      if (this.still)
        key.dim.animate(
          [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }],
          { duration: 200 },
        );
    }
    this.wake();
  }

  release(index: number, source: Source) {
    const key = this.keys[index];
    if (!key?.holds.has(source)) return;
    const seen = key.low && performance.now() - key.low >= DWELL;
    if ((source === "press" || source === "typed") && !seen && !this.still)
      key.lifting.add(source);
    else key.holds.delete(source);
    this.wake();
  }

  releaseAll(source: Source) {
    this.keys.forEach((_, index) => this.release(index, source));
  }

  /** A full press and release by the board itself. */
  tap(index: number) {
    this.hold(index, "press");
    this.release(index, "press");
  }

  /** A knock from below: the cap dips and springs back, and its light flares. */
  knock(index: number, speed: number, glow: number, delay = 0) {
    if (this.still) return;
    this.later(delay, () => {
      const key = this.keys[index];
      key.v += speed;
      key.g = Math.max(key.g, glow);
    });
  }

  /** Springs the knob round to an angle, in degrees. */
  turn(angle: number) {
    this.knob.aim = angle;
    this.wake();
  }

  type(text: string, at: "once" | "typed") {
    const line = this.line;
    line.full = text;
    line.count = at === "once" || this.still ? text.length : 0;
    this.writeLine();
    this.wake();
  }

  /** Everything at rest at once, for when the board leaves the screen. */
  rest() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.queue = [];
    this.line.count = this.line.full.length;
    this.writeLine();
    for (const key of this.keys) {
      key.holds.delete("hover");
      key.holds.delete("press");
      key.holds.delete("typed");
      key.lifting.clear();
      key.low = 0;
      this.settle(key);
    }
    this.settleKnob();
  }

  resume() {
    this.wake();
  }

  private later(delay: number, run: () => void) {
    this.queue.push({ at: performance.now() + delay, run });
    this.wake();
  }

  private wake() {
    if (this.still) {
      for (const key of this.keys) this.settle(key);
      this.settleKnob();
      return;
    }
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private aim(key: Key) {
    let y = 0;
    let lift = 0;
    let glow = 0;
    for (const source of key.holds) {
      y = Math.max(y, depth[source]);
      lift = Math.min(lift, depth[source]);
      glow = Math.max(glow, light[source]);
    }
    return { y: y || lift, glow };
  }

  /* Layers for a key only while it is moving: the rest of the board is one
     picture, and is not painted again. */
  private moving(key: Key, on: boolean) {
    const button = key.cap.closest<HTMLElement>(".key");
    if (button && "moving" in button.dataset !== on)
      button.toggleAttribute("data-moving", on);
  }

  private settle(key: Key) {
    this.moving(key, false);
    const aim = this.aim(key);
    key.y = aim.y;
    key.v = 0;
    key.g = aim.glow;
    this.paint(key);
  }

  private settleKnob() {
    this.knob.at = this.knob.aim;
    this.knob.v = 0;
    this.paintKnob();
  }

  private paintKnob() {
    const { at } = this.knob;
    this.dial.style.rotate = at ? `${at.toFixed(2)}deg` : "";
  }

  private paint(key: Key) {
    const moving = !this.still && Math.abs(key.y) >= 0.02;
    key.cap.style.transform = !moving
      ? ""
      : `translate3d(0, ${key.y.toFixed(2)}%, 0)`;
    // How far down, from 0 at rest to 1 on the bottom.
    const down = Math.min(1, Math.max(0, key.y / depth.press));
    key.dim.style.opacity = down ? down.toFixed(3) : "";
    key.shade.style.transform =
      moving && down
        ? `scale(${(1 - 0.08 * down).toFixed(3)}, ${(1 - 0.64 * down).toFixed(3)})`
        : "";
    key.glow.style.opacity = key.g < 0.004 ? "" : key.g.toFixed(3);
  }

  private writeLine() {
    const { typed, rest, full, count } = this.line;
    const n = Math.floor(count);
    if (typed.textContent !== full.slice(0, n))
      typed.textContent = full.slice(0, n);
    if (rest.textContent !== full.slice(n)) rest.textContent = full.slice(n);
    typed.parentElement!.toggleAttribute("data-typing", n < full.length);
  }

  private tick = (now: number) => {
    const elapsed = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const due = this.queue.filter((item) => item.at <= now);
    if (due.length) {
      this.queue = this.queue.filter((item) => item.at > now);
      for (const item of due) item.run();
    }
    let busy = this.queue.length > 0;
    for (const key of this.keys) {
      if (key.lifting.size) {
        busy = true;
        if (key.low && now - key.low >= DWELL) {
          for (const source of key.lifting) key.holds.delete(source);
          key.lifting.clear();
        }
      }
      const aim = this.aim(key);
      if (
        key.y === aim.y &&
        key.v === 0 &&
        Math.abs(key.g - aim.glow) < 0.004
      ) {
        if (key.g !== aim.glow) {
          key.g = aim.glow;
          this.paint(key);
        }
        this.moving(key, false);
        continue;
      }
      const pressed = aim.y >= depth.press;
      const stiffness = pressed ? PRESS_STIFFNESS : STIFFNESS;
      const damping = pressed ? PRESS_DAMPING : DAMPING;
      this.moving(key, true);
      for (let t = 0; t < elapsed; t += STEP) {
        const h = Math.min(STEP, elapsed - t);
        key.v += (-stiffness * (key.y - aim.y) - damping * key.v) * h;
        key.y += key.v * h;
      }
      // Light comes on fast and dies slowly.
      const rate = aim.glow > key.g ? 28 : 5;
      key.g += (aim.glow - key.g) * (1 - Math.exp(-rate * elapsed));
      if (Math.abs(key.y - aim.y) < 0.03 && Math.abs(key.v) < 0.6) {
        key.y = aim.y;
        key.v = 0;
      }
      if (key.y < depth.press * 0.85) key.low = 0;
      // The clock, not the frame's own time: after a stall that is already old.
      else key.low ||= performance.now();
      this.paint(key);
      busy = true;
    }
    const knob = this.knob;
    if (knob.at !== knob.aim || knob.v !== 0) {
      for (let t = 0; t < elapsed; t += STEP) {
        const h = Math.min(STEP, elapsed - t);
        knob.v +=
          (-KNOB_STIFFNESS * (knob.at - knob.aim) - KNOB_DAMPING * knob.v) * h;
        knob.at += knob.v * h;
      }
      if (Math.abs(knob.at - knob.aim) < 0.05 && Math.abs(knob.v) < 2) {
        knob.at = knob.aim;
        knob.v = 0;
      }
      this.paintKnob();
      busy = true;
    }
    const line = this.line;
    if (line.count < line.full.length) {
      line.count = Math.min(line.full.length, line.count + elapsed * 85);
      this.writeLine();
      busy = true;
    }
    if (this.screen?.(elapsed)) busy = true;
    this.frame = busy ? requestAnimationFrame(this.tick) : 0;
  };
}
