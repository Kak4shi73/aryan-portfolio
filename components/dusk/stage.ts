// Shared by the shaders, the cat and scripts/dusk.py, which paints the still layers.
// Screen: one unit is the height of the picture; x starts in the middle, y at the bottom.
// World: the eye is at (0, EYE, 0) looking along +z, and the boardwalk is the plane y = 0.
export const HORIZON = 0.44;
export const FOCAL = 2.243;
export const EYE = 0.58;
/** Where straight ahead of the eye lands on the screen. */
export const CAT_X = -0.17;
/** The far edge of the boardwalk. */
export const DOCK_FAR = 4.75;
/** Where the sunlight comes from: ahead of the eye and to the right. */
export const SUN = [0.55, 0.26, 0.793] as const;

export type V3 = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const add = (a: V3, b: V3): V3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
export const sub = (a: V3, b: V3): V3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const lerp = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** The screen point of a place in the world. */
export const onScreen = (p: V3) => ({
  x: CAT_X + (FOCAL * p[0]) / p[2],
  y: HORIZON + (FOCAL * (p[1] - EYE)) / p[2],
});
/** The place at depth z that the screen point (x, y) shows. */
export const inWorld = (x: number, y: number, z: number): V3 => [
  ((x - CAT_X) * z) / FOCAL,
  EYE + ((y - HORIZON) * z) / FOCAL,
  z,
];
