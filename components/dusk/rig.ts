// The cat as packed by scripts/pack-cat.py: a skinned mesh, 44 bones and their
// clips. Reading it, mixing poses and turning them into bone matrices. No drawing.
import type { V3 } from "./stage.ts";

export type Quat = [number, number, number, number];
export type ClipName =
  | "walk"
  | "run"
  | "idle"
  | "sit"
  | "crouch"
  | "stretch"
  | "play"
  | "sleep"
  | "pounce";
export type Clip = {
  fps: number;
  count: number;
  loop: boolean;
  /** Seconds once through. */
  duration: number;
  /** For walking and running: how fast the planted paws move, model units a second. */
  speed: number;
  q: Int16Array;
  hips: Float32Array;
};
type Kinds = {
  uint8: Uint8Array;
  int8: Int8Array;
  uint16: Uint16Array;
  int16: Int16Array;
  float32: Float32Array;
};
type Header = {
  vertices: number;
  lo: V3;
  hi: V3;
  names: string[];
  parent: number[];
  order: number[];
  bind: V3[];
  eyes: V3[];
  face: V3;
  nose: V3;
  clips: Record<
    ClipName,
    { fps: number; count: number; loop: boolean; speed?: number }
  >;
  arrays: Record<string, [number, keyof Kinds, number]>;
};

export const BONES = 44;

/** Reads the unzipped file. The arrays are views into it, not copies. */
export function parseCat(bytes: Uint8Array) {
  const buffer = bytes.slice().buffer;
  const size = new DataView(buffer).getUint32(0, true);
  const head: Header = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, size)),
  );
  const kinds = {
    uint8: Uint8Array,
    int8: Int8Array,
    uint16: Uint16Array,
    int16: Int16Array,
    float32: Float32Array,
  };
  function array<K extends keyof Kinds>(name: string) {
    const [offset, kind, length] = head.arrays[name];
    return new kinds[kind](buffer, 4 + size + offset, length) as Kinds[K];
  }
  const clips = {} as Record<ClipName, Clip>;
  for (const [name, info] of Object.entries(head.clips)) {
    clips[name as ClipName] = {
      ...info,
      speed: info.speed ?? 0,
      duration: (info.loop ? info.count : info.count - 1) / info.fps,
      q: array<"int16">("q:" + name),
      hips: array<"float32">("h:" + name),
    };
  }
  const joint = (name: string) => head.names.indexOf(name);
  return {
    ...head,
    clips,
    joint,
    hips: joint("hips"),
    head: joint("head"),
    position: array<"uint16">("position"),
    normal: array<"int8">("normal"),
    uv: array<"uint16">("uv"),
    joints: array<"uint8">("joints"),
    weights: array<"uint8">("weights"),
    /** Per vertex: what it is made of, and how much sky it sees. */
    extra: array<"uint8">("extra"),
    index: array<"uint16">("index"),
  };
}
export type Cat = ReturnType<typeof parseCat>;

export async function fetchCat(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(url + " " + response.status);
  let bytes = new Uint8Array(await response.arrayBuffer());
  // Some servers undo the zip on the way; the magic number tells.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b)
    bytes = new Uint8Array(
      await new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer(),
    );
  return parseCat(bytes);
}

/** Local rotation of every bone, then where the hips are. */
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(BONES * 4 + 3);

/** The clip at this time, written into out. */
export function sample(clip: Clip, time: number, out: Pose) {
  const { count, fps, loop, q, hips } = clip;
  let at = time * fps;
  at = loop
    ? ((at % count) + count) % count
    : Math.min(count - 1, Math.max(0, at));
  const a = Math.floor(at),
    b = loop ? (a + 1) % count : Math.min(count - 1, a + 1),
    f = at - a;
  for (let j = 0; j < BONES; j++) {
    const i = (a * BONES + j) * 4,
      k = (b * BONES + j) * 4,
      sign =
        q[i] * q[k] +
          q[i + 1] * q[k + 1] +
          q[i + 2] * q[k + 2] +
          q[i + 3] * q[k + 3] <
        0
          ? -1
          : 1;
    for (let c = 0; c < 4; c++)
      out[j * 4 + c] = (q[i + c] * (1 - f) + q[k + c] * sign * f) / 32767;
  }
  for (let c = 0; c < 3; c++)
    out[BONES * 4 + c] = hips[a * 3 + c] * (1 - f) + hips[b * 3 + c] * f;
  return out;
}

/** Moves pose a part of the way to pose b. */
export function blend(a: Pose, b: Pose, w: number) {
  for (let j = 0; j < BONES * 4; j += 4) {
    const sign =
      a[j] * b[j] +
        a[j + 1] * b[j + 1] +
        a[j + 2] * b[j + 2] +
        a[j + 3] * b[j + 3] <
      0
        ? -1
        : 1;
    let length = 0;
    for (let c = 0; c < 4; c++) {
      a[j + c] += (b[j + c] * sign - a[j + c]) * w;
      length += a[j + c] ** 2;
    }
    length = Math.sqrt(length) || 1;
    for (let c = 0; c < 4; c++) a[j + c] /= length;
  }
  for (let c = BONES * 4; c < BONES * 4 + 3; c++) a[c] += (b[c] - a[c]) * w;
  return a;
}

export const times = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export function turned(q: Quat, v: V3): V3 {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]),
    ty = 2 * (q[2] * v[0] - q[0] * v[2]),
    tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [
    v[0] + q[3] * tx + q[1] * tz - q[2] * ty,
    v[1] + q[3] * ty + q[2] * tx - q[0] * tz,
    v[2] + q[3] * tz + q[0] * ty - q[1] * tx,
  ];
}
export function newSkeleton() {
  return {
    /** World rotation and position of each bone, in model space. */
    turn: new Float32Array(BONES * 4),
    at: new Float32Array(BONES * 3),
    /** Three rows of a 3 by 4 matrix per bone, as the shader takes them. */
    matrix: new Float32Array(BONES * 12),
  };
}
export type Skeleton = ReturnType<typeof newSkeleton>;

/**
 * Runs down the bones. `extra` adds a turn in model space to some of them, which
 * their children then follow: the head and tail are steered this way.
 */
export function solve(
  cat: Cat,
  pose: Pose,
  out: Skeleton,
  extra?: Map<number, Quat>,
) {
  const { turn, at, matrix } = out;
  for (const j of cat.order) {
    const p = cat.parent[j];
    let q: Quat = [
      pose[j * 4],
      pose[j * 4 + 1],
      pose[j * 4 + 2],
      pose[j * 4 + 3],
    ];
    const bind = cat.bind[j];
    let x = bind[0],
      y = bind[1],
      z = bind[2];
    if (j === cat.hips) {
      x = pose[BONES * 4];
      y = pose[BONES * 4 + 1];
      z = pose[BONES * 4 + 2];
    } else if (p >= 0) {
      x -= cat.bind[p][0];
      y -= cat.bind[p][1];
      z -= cat.bind[p][2];
    }
    if (p >= 0) {
      const up: Quat = [
        turn[p * 4],
        turn[p * 4 + 1],
        turn[p * 4 + 2],
        turn[p * 4 + 3],
      ];
      q = times(up, q);
      const step = turned(up, [x, y, z]);
      x = step[0] + at[p * 3];
      y = step[1] + at[p * 3 + 1];
      z = step[2] + at[p * 3 + 2];
    }
    const more = extra?.get(j);
    if (more) q = times(more, q);
    const l = Math.hypot(...q) || 1;
    const a = q[0] / l,
      b = q[1] / l,
      c = q[2] / l,
      d = q[3] / l;
    turn.set([a, b, c, d], j * 4);
    at.set([x, y, z], j * 3);
    const m00 = 1 - 2 * (b * b + c * c),
      m01 = 2 * (a * b - c * d),
      m02 = 2 * (a * c + b * d),
      m10 = 2 * (a * b + c * d),
      m11 = 1 - 2 * (a * a + c * c),
      m12 = 2 * (b * c - a * d),
      m20 = 2 * (a * c - b * d),
      m21 = 2 * (b * c + a * d),
      m22 = 1 - 2 * (a * a + b * b);
    matrix.set(
      [
        m00,
        m01,
        m02,
        x - m00 * bind[0] - m01 * bind[1] - m02 * bind[2],
        m10,
        m11,
        m12,
        y - m10 * bind[0] - m11 * bind[1] - m12 * bind[2],
        m20,
        m21,
        m22,
        z - m20 * bind[0] - m21 * bind[1] - m22 * bind[2],
      ],
      j * 12,
    );
  }
  return out;
}

export const restPoint = (cat: Cat, i: number): V3 =>
  [0, 1, 2].map(
    (c) =>
      cat.lo[c] + (cat.position[i * 3 + c] / 65535) * (cat.hi[c] - cat.lo[c]),
  ) as V3;

/** Where a vertex is now, in model space: the same sum the shader does. */
export function skinned(cat: Cat, skeleton: Skeleton, i: number): V3 {
  const p = restPoint(cat, i);
  const out: V3 = [0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const w = cat.weights[i * 4 + k] / 255;
    if (!w) continue;
    const m = cat.joints[i * 4 + k] * 12;
    for (let r = 0; r < 3; r++) {
      const s = skeleton.matrix;
      out[r] +=
        w *
        (s[m + r * 4] * p[0] +
          s[m + r * 4 + 1] * p[1] +
          s[m + r * 4 + 2] * p[2] +
          s[m + r * 4 + 3]);
    }
  }
  return out;
}
