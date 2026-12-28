// The year as a mountain range. Everything here is worked out from the days
// themselves, in whole art pixels, so that the server and the browser draw
// exactly the same picture.
import type { Day } from "../../lib/calendar";

export type Week = { first: number; last: number; sum: number };

/** Share of the full height. A square root, so that a week of fifty still shows
    beside a week of four thousand. The same scale draws weeks and days. */
export const share = (value: number, of: number) =>
  Math.round(Math.sqrt(value / of) * 1e4) / 1e4;

/** Seven-day blocks counted back from the latest day, so that the newest peak is
    never a half-finished calendar week. Only the oldest block can be short. */
export function survey(days: Day[]) {
  const pad = (7 - (days.length % 7)) % 7;
  const weeks: Week[] = [];
  let total = 0;
  let best = 0;
  days.forEach(({ count }, i) => {
    const w = Math.floor((i + pad) / 7);
    weeks[w] ??= { first: i, last: i, sum: 0 };
    weeks[w].last = i;
    weeks[w].sum += count;
    total += count;
    if (count >= days[best].count) best = i;
  });
  let summit = 0;
  weeks.forEach((w, i) => {
    if (w.sum >= weeks[summit].sum) summit = i;
  });
  const top = Math.max(1, weeks[summit].sum);
  // Snow starts at a round number about half way up, or lower.
  let snow = 10;
  while (snow * 10 <= top / 2) snow *= 10;
  return {
    pad,
    slots: weeks.length * 7,
    weeks,
    total,
    best,
    busiest: Math.max(1, days[best].count),
    summit,
    top,
    snow,
    heights: weeks.map((w) => share(w.sum, top)),
  };
}

/** Height at a point counted in weeks, on the straight line from tip to tip. */
export function ridge(heights: number[], at: number) {
  const x = Math.max(0, Math.min(heights.length - 1, at));
  const i = Math.floor(x);
  const next = heights[Math.min(heights.length - 1, i + 1)];
  return heights[i] + (next - heights[i]) * (x - i);
}

/** Art pixels: columns a week, rows of height, columns beyond the first and
    last week, and how far a mountain's foot spreads for its height. */
export type Size = {
  name: "wide" | "narrow";
  cols: number;
  rows: number;
  left: number;
  right: number;
  spread: number;
};
export const sizes: Size[] = [
  { name: "wide", cols: 7, rows: 125, left: 8, right: 26, spread: 0.4 },
  { name: "narrow", cols: 3, rows: 80, left: 4, right: 12, spread: 0.36 },
];
export const span = (size: Size, weeks: number) =>
  size.left + weeks * size.cols + size.right;

// Rough edges repeat these, so that they wander instead of flickering.
const crag = [0, 0, 1, 1, 0, 0, -1, 0, 1, 2, 1, 0, -1, -1];
const tongue = [0, 0, 1, 3, 5, 3, 1, 0, 0, 2, 4, 2, 0];
const wrap = (list: number[], i: number) =>
  list[((i % list.length) + list.length) % list.length];

/** One week's mountain, its tip exactly at its value: a path for each colour.
    Colours: 0-5 are lit and shaded rock from far to near, 6 and 7 lit and
    shaded snow, then the outlines of near rock, far rock and snow. Every
    mountain is outlined, so that one in front of another is never lost in it.
    y is 0 at the shore. */
export function peak(
  week: number,
  height: number,
  snow: number | null,
  size: Size,
  weeks: number,
) {
  const paths = Array.from({ length: 11 }, () => "");
  if (!height) return paths;
  const { rows, cols } = size;
  const h = Math.max(2, Math.round(height * rows));
  const centre = size.left + week * cols + Math.floor(cols / 2);
  const reach = Math.max(Math.round(cols * 1.5), Math.round(h * size.spread));
  const left = Math.round(reach * (0.86 + ((week * 7) % 4) * 0.09));
  const right = Math.round(reach * (0.86 + ((week * 5) % 4) * 0.09));
  // Snow marks the weeks above the line, and always at least a cap of it.
  const line = snow === null ? Infinity : Math.min(h - 3, snow * rows);
  // Taller mountains stand further off, paler in the air.
  const tier = snow !== null ? 0 : h >= rows * 0.11 ? 1 : 2;
  type Run = { x: number; wide: number };
  let open = new Map<string, Run>();
  const close = (key: string, run: Run) => {
    const [c, from, to] = key.split(" ").map(Number);
    paths[c] += `M${run.x} ${-to}h${run.wide}.04v${to - from}h-${run.wide}.04z`;
  };
  const width = span(size, weeks);
  /** Height of the column this far from the tip. */
  const rise = (dx: number) => {
    if (dx < -left || dx > right) return 0;
    const d = Math.abs(dx);
    const flank = 1 - d / ((dx < 0 ? left : right) + 1);
    // Big mountains hollow toward their tips; low hills stay rounded.
    let top = h * Math.pow(flank, h > 30 ? 1.35 : 1.05);
    if (d > 1)
      top += wrap(crag, d + week * 5 + (dx < 0 ? 0 : 6)) * (h > 40 ? 1.6 : 0.6);
    return Math.max(1, Math.min(d ? h - 1 : h, Math.round(top)));
  };
  for (let dx = -left; dx <= right; dx++) {
    const x = centre + dx;
    if (x < 0 || x >= width) continue;
    const top = rise(dx);
    // Whatever stands above the next column out is on the edge.
    const outer = Math.min(top - 1, rise(dx < 0 ? dx - 1 : dx + 1));
    const colour = (alt: number) => {
      // The divide between the faces runs down from the tip on a slant.
      const lit =
        dx <= Math.floor((h - 1 - alt) * 0.14) + wrap(crag, (alt >> 1) + week);
      const snowy = alt >= line - wrap(tongue, x + week * 3);
      if (alt >= outer && h > 6) return snowy ? 10 : tier ? 8 : 9;
      if (snowy) return lit ? 6 : 7;
      if (alt < 2 + (wrap(crag, x * 3) > 0 ? 2 : 0) && h > 8) return 5;
      return tier * 2 + (lit ? 0 : 1);
    };
    const next = new Map<string, Run>();
    for (let from = 0; from < top;) {
      const c = colour(from);
      let to = from + 1;
      while (to < top && colour(to) === c) to++;
      // Columns that carry the same stroke become one wider rectangle.
      const key = `${c} ${from} ${to}`;
      const run = open.get(key);
      next.set(key, run ? { x: run.x, wide: run.wide + 1 } : { x, wide: 1 });
      open.delete(key);
      from = to;
    }
    open.forEach((run, key) => close(key, run));
    open = next;
  }
  open.forEach((run, key) => close(key, run));
  return paths;
}

// The cat at rest, sitting and looking ahead, a character to an art pixel.
const sitting = [
  "........k...k..",
  ".......kwk.kwk.",
  ".......kpwkwpk.",
  ".......kwwwwwk.",
  ".......kwkwkwk.",
  ".......kwwpwwk.",
  "...oookooooook.",
  "..oookkoooook..",
  "....kwwwwwwwk..",
  "...kwwwwwwwwk..",
  ".k.kwwwwwwkwk..",
  "kwkkwwwwwwkwk..",
  "kwkkwwwwwwkwk..",
  "kwwkwwwwwkwwk..",
  ".kkkkkkkkkkkk..",
];
export const sit = {
  width: sitting[0].length,
  height: sitting.length,
  paths: (
    [
      ["k", "#101b2d"],
      ["w", "#ffffff"],
      ["o", "#fa502a"],
      ["p", "#ffc1b3"],
    ] as const
  ).map(([letter, fill]) => ({
    fill,
    d: sitting
      .flatMap((row, y) =>
        [...row].flatMap((c, x) =>
          c === letter ? [`M${x} ${y}h1v1h-1z`] : [],
        ),
      )
      .join(""),
  })),
};
