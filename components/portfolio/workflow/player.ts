// Time, and everything that moves it: playing, the hold and rewind at the end,
// the follow behind a hand or a glide, and the maths of a drag. No DOM here.
import { BEATS, END, HOLD } from "./sequence";

/** Seconds. */
const REWIND = 1.4;
const IDLE = 2.5;
const STEP = 1 / 120;
/** How much film one bench width of dragging is worth. */
export const BENCH_SPAN = 14;

export type Player = {
  t: number;
  vel: number;
  /** Degrees the page leans into the way it is being moved. */
  tilt: number;
  /** Where the follow is heading, from a hand, a stop, a key or a fling. */
  goal: number | null;
  held: boolean;
  paused: boolean;
  /** Seconds into the rewind, or null when not rewinding. */
  rewind: number | null;
  /** Seconds waited at the end. */
  hold: number;
  /** Seconds left before playing again after a drag. */
  idle: number;
};

export const player = (): Player => ({
  t: 0,
  vel: 0,
  tilt: 0,
  goal: null,
  held: false,
  paused: false,
  rewind: null,
  hold: 0,
  idle: 0,
});

export const clamp = (value: number, low = 0, high = END) =>
  Math.max(low, Math.min(high, value));

// A beat's name arrives a quarter second early, but never before the finished
// picture of the one before it, which is where a paused stop comes to rest.
const starts = BEATS.map(({ at }, index) =>
  index ? Math.max(at - 0.25, BEATS[index - 1].still + 0.01) : 0,
);
export function beatAt(t: number) {
  let beat = 0;
  starts.forEach((start, index) => {
    if (t >= start) beat = index;
  });
  return beat;
}

/** Head for a moment of the film, from wherever it is. */
export function seekTo(p: Player, goal: number) {
  p.goal = clamp(goal);
  p.rewind = null;
  p.hold = 0;
  p.idle = 0;
}

/** A stop: its beginning to play on from, or its finished picture if paused. */
export function toBeat(p: Player, index: number) {
  const beat = BEATS[clamp(index, 0, BEATS.length - 1)];
  seekTo(p, p.paused ? beat.still : beat.at);
}

/** A finger or a button is down: a rewind under way is called off. */
export function touch(p: Player) {
  if (p.rewind === null) return;
  p.rewind = null;
  p.hold = 0;
}

export function grab(p: Player) {
  touch(p);
  p.held = true;
  p.goal = p.t;
  p.hold = 0;
}

/** Let go, carrying on a little at `velocity` (pixels per millisecond). */
export function release(
  p: Player,
  velocity: number,
  width: number,
  span: number,
) {
  p.held = false;
  p.idle = IDLE;
  if (p.goal !== null)
    p.goal = clamp(p.goal + ((velocity * 1000) / width) * span * 0.22);
}

export function pause(p: Player, paused: boolean) {
  p.paused = paused;
  p.idle = 0;
  if (!paused) return;
  p.goal = null;
  p.vel = 0;
  p.tilt = 0;
}

/** Back to the first moment, for the next visit. */
export function rest(p: Player) {
  Object.assign(p, player(), { paused: p.paused });
}

// Critically damped, semi-implicit, in steps no longer than 1/120s so that one
// slow frame cannot throw it past the goal.
function follow(p: Player, goal: number, k: number, dt: number) {
  const steps = Math.ceil(dt / STEP);
  const h = dt / steps;
  const c = 2 * Math.sqrt(k);
  for (let step = 0; step < steps; step++) {
    p.vel += (k * (goal - p.t) - c * p.vel) * h;
    p.t += p.vel * h;
    if (p.t < 0 || p.t > END) {
      p.t = clamp(p.t);
      p.vel = 0;
    }
  }
}

// GSAP's power3.inOut.
const ease = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (2 - 2 * x) ** 4 / 2);

/** One frame. `auto` says the film may play by itself: in view and not paused. */
export function advance(p: Player, dt: number, auto: boolean) {
  if (!p.held && p.idle > 0) p.idle -= dt;
  if (p.goal !== null) {
    follow(p, p.goal, p.held ? 340 : 70, dt);
    if (!p.held && Math.abs(p.goal - p.t) < 0.01 && Math.abs(p.vel) < 0.05) {
      p.t = p.goal;
      p.goal = null;
      p.vel = 0;
    }
  } else if (auto && !p.held && p.idle <= 0) {
    if (p.rewind !== null) {
      p.rewind += dt;
      const x = Math.min(1, p.rewind / REWIND);
      p.t = END * (1 - ease(x));
      if (x === 1) p.rewind = null;
    } else if (p.t < END) p.t = clamp(p.t + dt);
    else if ((p.hold += dt) >= HOLD) {
      p.hold = 0;
      p.rewind = 0;
    }
  }
  const lean = p.goal === null ? 0 : clamp(p.vel * 1.5, -9, 9);
  p.tilt += (lean - p.tilt) * Math.min(1, dt * 12);
  if (!lean && Math.abs(p.tilt) < 0.02) p.tilt = 0;
}

/** Whether frames are still needed once it is not playing by itself. */
export const moving = (p: Player) => p.held || p.goal !== null || p.tilt !== 0;
