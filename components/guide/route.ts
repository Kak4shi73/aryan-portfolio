/**
 * How Neel gets from one place to another. Pure: numbers in, numbers out.
 * On the keyboard he stays on the caps: along his row, then across to the row
 * next to it where two caps meet, never over a hole and never off the board.
 */

import { DEEP } from "./body.ts";

/** The flat top of a keycap, in page pixels. */
export type Cap = {
  id: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Half the width of what is printed on it. */
  mark: number;
};
export type Board = {
  /** Back row first, each from left to right. */
  rows: Cap[][];
  /** One key, across. */
  unit: number;
  /** His height on the front row. */
  size: number;
};
export type Point = {
  x: number;
  y: number;
  /** How tall he is here. */
  size: number;
  /** The cap under him, or null on open ground. */
  cap: string | null;
  /** This stretch of the way steps from one level to another. */
  step?: boolean;
};
export type Walk = {
  points: Point[];
  /** Ground covered on reaching each point, in pixels across the page. */
  marks: number[];
  gait: "walk" | "run";
  seconds: number;
  /** Pixels a second when it begins and at its fastest. */
  entry: number;
  top: number;
  /** Seconds spent getting up to speed, and slowing down again. */
  gather: number;
  brake: number;
};
export type Stride = Point & {
  lift: number;
  speed: number;
  /** 0 towards the viewer, + to screen right. */
  heading: number;
  done: boolean;
};

/** Farther than this many keys, he breaks into a light jog. */
export const JOG = 6;
/**
 * Keys a second. A person's pace: his legs have to keep up without blurring, which
 * makes three steps a second at a walk and at a jog.
 */
export const WALKING = 2;
export const JOGGING = 3.4;
/** The back row is farther away. */
const FAR = 0.88;
/** Where on a cap he walks: near its front, below the mark. */
const LANE = 0.84;
/** Up to speed in one long step, and down again over the last two. */
const GATHER = 0.35;
const BRAKE = 0.55;
/** Stopping short, when he is called back the other way. */
const HALT = 0.32;

const clamp = (x: number, low: number, high: number) =>
  Math.max(low, Math.min(high, x));
const lane = (cap: Cap) => cap.top + (cap.bottom - cap.top) * LANE;

/** Sorts loose caps into rows. */
export function layOut(caps: Cap[], unit: number, size: number): Board {
  const rows: Cap[][] = [];
  for (const cap of [...caps].sort((a, b) => a.top - b.top)) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0].top - cap.top) < unit / 2) row.push(cap);
    else rows.push([cap]);
  }
  for (const row of rows) row.sort((a, b) => a.left - b.left);
  return { rows, unit, size };
}

export function rowOf(board: Board, id: string) {
  return board.rows.findIndex((row) => row.some((cap) => cap.id === id));
}
export function capOf(board: Board, id: string) {
  return board.rows.flat().find((cap) => cap.id === id);
}
export function nearest(board: Board, x: number, y: number) {
  const gap = (cap: Cap) =>
    Math.hypot(
      Math.max(cap.left - x, 0, x - cap.right),
      Math.max(cap.top - y, 0, y - cap.bottom),
    );
  return board.rows.flat().reduce((a, b) => (gap(b) < gap(a) ? b : a));
}

function on(board: Board, row: number, cap: Cap, x: number): Point {
  const y = lane(cap);
  const back = lane(board.rows[0][0]);
  const front = lane(board.rows.at(-1)![0]);
  const near = front > back ? (y - back) / (front - back) : 1;
  return { x, y, size: board.size * (FAR + (1 - FAR) * near), cap: cap.id };
}

/** Room for both boots between him and the edge of a cap. */
const margin = (board: Board, cap: Cap) =>
  Math.min(board.unit * 0.1, (cap.right - cap.left) / 3);

/** Where he stops on a cap: beside its mark, on the side he comes from. */
export function standOn(board: Board, id: string, fromX: number): Point {
  const row = rowOf(board, id);
  const cap = capOf(board, id)!;
  const middle = (cap.left + cap.right) / 2;
  const edge = margin(board, cap);
  const aside = cap.mark + board.size * 0.17;
  const side = fromX <= middle ? -1 : 1;
  const x = clamp(middle + side * aside, cap.left + edge, cap.right - edge);
  return on(board, row, cap, x);
}

/** The place nearest to x where a cap of one row meets a cap of the next. */
function crossing(board: Board, a: number, b: number, x: number) {
  let best = { from: board.rows[a][0], to: board.rows[b][0], x: NaN };
  let away = Infinity;
  for (const from of board.rows[a])
    for (const to of board.rows[b]) {
      const left = Math.max(
        from.left + margin(board, from),
        to.left + margin(board, to),
      );
      const right = Math.min(
        from.right - margin(board, from),
        to.right - margin(board, to),
      );
      if (left > right) continue;
      const at = clamp(x, left, right);
      if (Math.abs(at - x) < away) {
        away = Math.abs(at - x);
        best = { from, to, x: at };
      }
    }
  return best;
}

/** Every cap boundary on the way along a row, so each point knows its cap. */
function along(board: Board, row: number, from: number, to: number) {
  const caps = board.rows[row].filter(
    (cap) =>
      cap.right > Math.min(from, to) + 0.01 &&
      cap.left < Math.max(from, to) - 0.01,
  );
  if (to < from) caps.reverse();
  return caps.map((cap) => on(board, row, cap, clamp(to, cap.left, cap.right)));
}

/** On the ground, a way towards the viewer is longer than it is in the picture. */
const between = (p: Point, q: Point) =>
  Math.hypot(q.x - p.x, (q.y - p.y) / DEEP);

function measure(points: Point[]) {
  // Two points in one place would have no direction between them.
  const kept = points.filter(
    (p, i) =>
      !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.01,
  );
  const marks = [0];
  for (let i = 1; i < kept.length; i++)
    marks.push(marks[i - 1] + between(kept[i - 1], kept[i]));
  return { points: kept, marks };
}

/** Sets the pace. `entry` is the speed he already has in this direction. */
function finish(way: Point[], unit: number, entry: number): Walk {
  const { points, marks } = measure(way);
  const length = marks.at(-1)!;
  const gait = length / unit > JOG ? "run" : "walk";
  const walk = { points, marks, gait, entry } as const;
  let top = (gait === "run" ? JOGGING : WALKING) * unit;
  // He is there already.
  if (!length)
    return { ...walk, top, gather: 0, brake: 0, seconds: 0, entry: 0 };
  const ramps = ((entry + top) * GATHER + top * BRAKE) / 2;
  if (length >= ramps)
    return {
      ...walk,
      top,
      gather: GATHER,
      brake: BRAKE,
      seconds: GATHER + BRAKE + (length - ramps) / top,
    };
  // Too short to reach a full pace.
  top = (2 * length - entry * GATHER) / (GATHER + BRAKE);
  if (top > entry * 0.5)
    return {
      ...walk,
      top,
      gather: GATHER,
      brake: BRAKE,
      seconds: GATHER + BRAKE,
    };
  // Nearly there already: he only slows down.
  const brake = (2 * length) / entry;
  return { ...walk, top: entry, gather: 0, brake, seconds: brake };
}

/** The rest of a walk, cut short: he slows to a stop on the way he was going. */
export function halt(walk: Walk, seconds: number): Walk {
  const now = strideAt(walk, seconds);
  const { points, marks } = walk;
  const gone = covered(walk, seconds).gone;
  let end = Math.min(marks.at(-1)!, gone + (now.speed * HALT) / 2);
  let i = marks.findIndex((mark) => mark >= end);
  // Never between two levels: that step is finished first.
  if (points[i].step) end = marks[i];
  if (i < 1) i = 1;
  const p = points[i - 1],
    q = points[i];
  const share = (end - marks[i - 1]) / (marks[i] - marks[i - 1]);
  const mix = (from: number, to: number) => from + (to - from) * share;
  const last: Point = {
    x: mix(p.x, q.x),
    y: mix(p.y, q.y),
    size: mix(p.size, q.size),
    cap: share < 0.5 ? p.cap : q.cap,
    step: q.step,
  };
  const rest = points.filter((_, k) => marks[k] > gone && marks[k] < end);
  const cut = measure([{ ...now, step: false }, ...rest, last]);
  const length = cut.marks.at(-1)!;
  const brake = now.speed ? (2 * length) / now.speed : 0;
  const same = { ...cut, gait: walk.gait, entry: now.speed };
  // Hardly moving, with a step still to finish: he takes it properly.
  if (brake > 0.75)
    return {
      ...same,
      top: (2 * length - now.speed * 0.3) / 0.7,
      gather: 0.3,
      brake: 0.4,
      seconds: 0.7,
    };
  return {
    ...same,
    top: now.speed,
    gather: 0,
    brake,
    seconds: brake,
  };
}

/** Which way a walk sets off, in the terms of `Stride.heading`. */
export function bearing({ points: [p, q] }: Walk) {
  return q ? Math.atan2(q.x - p.x, q.y - p.y) : 0;
}

/** Across open ground. */
export function stroll(from: Point, to: Point, entry = 0): Walk {
  return finish([from, { ...to }], to.size * 0.735, entry);
}

/** To a cap, from another cap or from the ground beside the board. */
export function climb(board: Board, from: Point, to: Point, entry = 0): Walk {
  const goal = rowOf(board, to.cap!);
  const start = from.cap ? rowOf(board, from.cap) : -1;
  const points = [from];
  let x = from.x;
  if (start < 0) {
    // Up at the end of the row he is going to, on his side.
    const row = board.rows[goal];
    const left = x < (row[0].left + row.at(-1)!.right) / 2;
    const cap = left ? row[0] : row.at(-1)!;
    const edge = left ? cap.left : cap.right;
    const out = edge + (left ? -1 : 1) * board.unit * 0.55;
    const up = on(board, goal, cap, edge + (left ? 1 : -1) * board.unit * 0.12);
    // Already beside it: no walking back out to the foot of the step.
    if (left ? x < out : x > out) points.push({ ...up, x: out, cap: null });
    points.push({ ...up, step: true });
    x = up.x;
  } else {
    const here = board.rows[start].find((cap) => cap.id === from.cap)!;
    // Caught between two rows: onto the nearer cap first.
    const settled = on(board, start, here, clamp(x, here.left, here.right));
    // A stride across the seam between two keys can keep going on its lane.
    // Pulling it back onto the previous key reverses a click in mid-stride.
    if (Math.abs(from.y - settled.y) > board.unit * 0.04) {
      points.push(settled);
      x = settled.x;
    }
    const by = Math.sign(goal - start);
    for (let row = start; row !== goal; row += by) {
      const cross = crossing(board, row, row + by, to.x);
      points.push(...along(board, row, x, cross.x));
      points.push(on(board, row, cross.from, cross.x));
      points.push({ ...on(board, row + by, cross.to, cross.x), step: true });
      x = cross.x;
    }
  }
  points.push(...along(board, goal, x, to.x), to);
  return finish(points, board.unit, entry);
}

/** Off the keyboard: to the end of his row, then down to the ground. */
export function descend(board: Board, from: Point, to: Point, entry = 0): Walk {
  const row = rowOf(board, from.cap!);
  const caps = board.rows[row];
  const left = to.x < (caps[0].left + caps.at(-1)!.right) / 2;
  const cap = left ? caps[0] : caps.at(-1)!;
  const edge = left ? cap.left : cap.right;
  const last = on(board, row, cap, edge);
  const out = edge + (left ? -1 : 1) * board.unit * 0.55;
  return finish(
    [
      from,
      ...along(board, row, from.x, edge),
      last,
      { ...last, x: out, cap: null, step: true },
      to,
    ],
    board.unit,
    entry,
  );
}

/** How far along he is, and how fast. */
function covered(walk: Walk, seconds: number) {
  const { marks, entry, top, gather, brake } = walk;
  const t = Math.max(0, seconds);
  const left = walk.seconds - t;
  if (left < brake)
    return {
      gone: marks.at(-1)! - (top * left * left) / (2 * brake),
      speed: (top * left) / brake,
    };
  if (t < gather)
    return {
      gone: entry * t + ((top - entry) * t * t) / (2 * gather),
      speed: entry + ((top - entry) * t) / gather,
    };
  return {
    gone: ((entry + top) / 2) * gather + top * (t - gather),
    speed: top,
  };
}

/** Where he is after some seconds: away smoothly, and slowing at the end. */
export function strideAt(walk: Walk, seconds: number): Stride {
  const { points, marks } = walk;
  const last = points.at(-1)!;
  if (seconds >= walk.seconds || !marks.at(-1))
    return { ...last, lift: 0, speed: 0, heading: 0, done: true };
  const { gone, speed } = covered(walk, seconds);
  let i = 1;
  while (i < marks.length - 1 && marks[i] < gone) i++;
  const p = points[i - 1],
    q = points[i];
  const share = clamp((gone - marks[i - 1]) / (marks[i] - marks[i - 1]), 0, 1);
  const mix = (from: number, to: number) => from + (to - from) * share;
  const size = mix(p.size, q.size);
  return {
    x: mix(p.x, q.x),
    y: mix(p.y, q.y),
    size,
    // Over the lip between two levels, feet come up a little.
    lift: q.step ? size * 0.09 * 4 * share * (1 - share) : 0,
    cap: share < 0.5 ? p.cap : q.cap,
    step: q.step,
    speed,
    heading: Math.atan2(q.x - p.x, q.y - p.y),
    done: false,
  };
}
