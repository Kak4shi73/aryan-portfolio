/** The outline of his cloud, drawn round whatever words it holds. */

/** Puffs are never the same size twice running, as if drawn by hand. */
const puffs = [1.1, 0.78, 1.32, 0.92, 1.18, 0.7, 1.4, 0.86];

/** A closed line of puffs round a box, as a path. */
export function outline(width: number, height: number) {
  const r = Math.min(height / 2, 34);
  const round = (Math.PI / 2) * r;
  const wide = width - 2 * r,
    tall = height - 2 * r;
  const whole = 2 * (wide + tall) + 4 * round;
  /** The point some way round a rounded box, clockwise from its top left. */
  function at(gone: number): [number, number] {
    const sides: [number, (t: number) => [number, number]][] = [
      [wide, (t) => [r + t, 0]],
      [round, (t) => bend(width - r, r, t / r - Math.PI / 2)],
      [tall, (t) => [width, r + t]],
      [round, (t) => bend(width - r, height - r, t / r)],
      [wide, (t) => [width - r - t, height]],
      [round, (t) => bend(r, height - r, t / r + Math.PI / 2)],
      [tall, (t) => [0, height - r - t]],
      [round, (t) => bend(r, r, t / r + Math.PI)],
    ];
    for (const [length, place] of sides) {
      if (gone <= length) return place(gone);
      gone -= length;
    }
    return [r, 0];
  }
  function bend(x: number, y: number, angle: number): [number, number] {
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  }
  const count = Math.max(8, Math.round(whole / 42));
  const sizes = Array.from({ length: count }, (_, i) => puffs[i % 8]);
  const unit = whole / sizes.reduce((a, b) => a + b);
  let gone = 0;
  let from = at(0);
  let path = `M${from.map((n) => n.toFixed(1)).join(" ")}`;
  for (const size of sizes) {
    gone += size * unit;
    const to = at(Math.min(gone, whole - 0.001));
    const chord = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const bow = (chord * 0.58).toFixed(1);
    path += `A${bow} ${bow} 0 0 1 ${to.map((n) => n.toFixed(1)).join(" ")}`;
    from = to;
  }
  return path + "Z";
}
