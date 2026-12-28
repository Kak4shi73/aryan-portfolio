// The butterfly, in screen units. It visits, plays just above the boards, stays one
// beat ahead of the paws, touches the lake and leaves.
import { CAT_X, clamp, mix, random, smooth } from "./stage.ts";

export type Point = { x: number; y: number };
const POND = 0.336;

export function newChase(seed = 3) {
  return {
    rand: random(seed),
    state: "away" as "away" | "here" | "flee",
    start: 0,
    next: 3.2,
    visits: 0,
    source: { x: 0.9, y: 1.2 },
    from: { x: 0.9, y: 1.2 },
    spot: { x: 0.3, y: 0.53 },
    side: 1,
    splash: false,
    fly: { x: 0, y: 0, opacity: 0, bank: 0, beat: 1 },
  };
}
export type Chase = ReturnType<typeof newChase>;

/** The part of the picture's width the cat can get to. */
const reach = (aspect: number) => ({
  min: -aspect / 2 + 0.2,
  max: aspect / 2 - 0.2,
});

/** A visitor's tap: it appears there, or comes over if it is already about. */
export function launch(chase: Chase, time: number, at: Point) {
  const spot = { x: at.x, y: clamp(at.y, 0.42, 0.62) };
  if (chase.state === "here") {
    chase.from = { x: chase.fly.x, y: chase.fly.y };
  } else {
    chase.from = { ...at };
    chase.visits++;
  }
  chase.state = "here";
  chase.start = time;
  chase.spot = spot;
  chase.splash = false;
}

/** The paws have nearly got it. */
export function startle(chase: Chase, time: number, catAt: number) {
  if (chase.state !== "here") return;
  chase.state = "flee";
  chase.start = time;
  chase.from = { x: chase.fly.x, y: chase.fly.y };
  chase.side = chase.fly.x >= catAt ? 1 : -1;
}

/** Moves it on, and returns where it touched the water, the one time it does. */
export function chaseFrame(
  chase: Chase,
  time: number,
  aspect: number,
): Point | undefined {
  const { fly, rand } = chase;
  const { min, max } = reach(aspect);
  if (chase.state === "away") {
    fly.opacity = 0;
    if (time < chase.next) return;
    // Out of the dot of the signature the first time, from a side after that.
    const from =
      chase.visits === 0
        ? chase.source
        : {
            x: (rand() < 0.5 ? -1 : 1) * aspect * 0.46,
            y: mix(0.6, 0.8, rand()),
          };
    launch(chase, time, from);
    chase.spot = {
      x: clamp(CAT_X + mix(-0.75, 0.85, rand()), min, max),
      y: mix(0.49, 0.57, rand()),
    };
  }
  const age = time - chase.start;
  if (chase.state === "here") {
    const arrive = smooth(0, 1.9, age);
    const swing = arrive * (1 - arrive) * 4;
    // A slow wander with a quick flutter on top.
    const x =
      chase.spot.x + 0.09 * Math.sin(age * 1.25) + 0.035 * Math.sin(age * 3.7);
    const y =
      chase.spot.y + 0.03 * Math.sin(age * 2.1) + 0.014 * Math.sin(age * 6.3);
    fly.x = mix(chase.from.x, x, arrive) + 0.09 * swing * Math.sin(age * 5);
    fly.y = mix(chase.from.y, y, arrive) + 0.07 * swing * Math.cos(age * 4);
    fly.opacity = smooth(0, 0.3, age);
    if (age > 11) startle(chase, time, fly.x - 0.01);
  } else {
    const side = chase.side,
      pond = clamp(chase.from.x + side * 0.4, min, max);
    if (age < 1.5) {
      const d = age / 1.5;
      fly.x = mix(chase.from.x, pond, 1 - (1 - d) ** 2);
      fly.y = mix(chase.from.y, POND, d * d) + 0.24 * Math.sin(d * Math.PI);
    } else {
      const climb = smooth(1.5, 4.2, age);
      fly.x = pond + side * (0.11 * Math.sin(5 * climb) + climb * 0.1);
      fly.y = mix(POND, 0.95, climb) + 0.044 * Math.sin(climb * Math.PI * 4);
    }
    fly.opacity = 1 - smooth(3.3, 4.2, age);
    if (age > 4.2) {
      chase.state = "away";
      chase.next = time + mix(7, 12, rand());
    }
    if (age >= 1.5 && !chase.splash) {
      chase.splash = true;
      fly.x = clamp(fly.x, -aspect / 2 + 0.056, aspect / 2 - 0.056);
      return { x: pond, y: POND };
    }
  }
  fly.x = clamp(fly.x, -aspect / 2 + 0.056, aspect / 2 - 0.056);
  fly.bank = 0.38 * Math.sin(age * 5.4);
  fly.beat = 0.2 + 0.8 * Math.abs(Math.cos(age * 19));
}
