// Neel's body, as packed by scripts/pack-neel.py: which clips he is playing and how
// they cross-fade, feet that stay where they were put, the staff, where he points
// and looks, and the coat that swings after him. No drawing and no clock of its own,
// so the same input always gives the same movement.
//
// Units are the model's: his soles are at 0, he is about 0.97 tall and faces +z.
export type V3 = [number, number, number];
export type Quat = [number, number, number, number];
export type ClipName =
  | "idle"
  | "walk"
  | "run"
  | "talk"
  | "talk-raised"
  | "point-side"
  | "point-down"
  | "wave"
  | "bow"
  | "jump";
type Clip = {
  fps: number;
  count: number;
  loop: boolean;
  /** Seconds once through. */
  duration: number;
  /** Walking and running: ground covered by a planted foot, units a second. */
  speed: number;
  /** Walking and running: when the left and right foot land, and for how long. */
  plant: [number, number][];
  /** Jumping: the seconds his feet are off the ground. */
  air?: [number, number];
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
  bind: V3[];
  /** The hem below each of the six coat panels. */
  tips: V3[];
  /** The middle of the closed right hand. */
  grip: V3;
  eyes: V3[];
  mouth: V3;
  clips: Record<
    ClipName,
    Pick<Clip, "fps" | "count" | "loop" | "air"> &
      Partial<Pick<Clip, "speed" | "plant">>
  >;
  arrays: Record<string, [number, keyof Kinds, number]>;
};

/** Reads the unzipped file. The arrays are views into it, not copies. */
export function parseNeel(bytes: Uint8Array) {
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
  for (const [name, info] of Object.entries(head.clips))
    clips[name as ClipName] = {
      speed: 0,
      plant: [],
      ...info,
      duration: (info.loop ? info.count : info.count - 1) / info.fps,
      q: array<"int16">("q:" + name),
      hips: array<"float32">("h:" + name),
    };
  return {
    ...head,
    clips,
    position: array<"uint16">("position"),
    normal: array<"int8">("normal"),
    uv: array<"uint16">("uv"),
    joints: array<"uint8">("joints"),
    weights: array<"uint8">("weights"),
    /** Per vertex: how much of it is face, and hair. */
    extra: array<"uint8">("extra"),
    index: array<"uint16">("index"),
  };
}
export type Model = ReturnType<typeof parseNeel>;

// ------------------------------------------------------------------ small sums

export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How much of the way to go in this step, for a thing that takes `time` to follow. */
const ease = (dt: number, time: number) => 1 - Math.exp(-dt / time);
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => mul(a, 1 / (length(a) || 1));
const lerp = (a: V3, b: V3, t: number): V3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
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
const about = (a: V3, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [a[0] * s, a[1] * s, a[2] * s, Math.cos(angle / 2)];
};
/** The shortest turn from one direction to another. */
function between(a: V3, b: V3): Quat {
  const u = unit(a),
    v = unit(b),
    c = cross(u, v),
    w = 1 + dot(u, v);
  if (w < 1e-6)
    return about(Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], Math.PI);
  const l = Math.hypot(...c, w);
  return [c[0] / l, c[1] / l, c[2] / l, w / l];
}
/** The turn that carries x, y and z onto three directions at right angles. */
function facing(x: V3, y: V3, z: V3): Quat {
  const t = x[0] + y[1] + z[2];
  let q: Quat;
  if (t > 0) q = [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t];
  else if (x[0] > y[1] && x[0] > z[2])
    q = [1 + x[0] - y[1] - z[2], x[1] + y[0], z[0] + x[2], y[2] - z[1]];
  else if (y[1] > z[2])
    q = [x[1] + y[0], 1 + y[1] - x[0] - z[2], y[2] + z[1], z[0] - x[2]];
  else q = [z[0] + x[2], y[2] + z[1], 1 + z[2] - x[0] - y[1], x[1] - y[0]];
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
const UP: V3 = [0, 1, 0];

// ------------------------------------------------------------------ poses

/** Bones with clips; the twelve coat bones come after them, then the staff. */
const JOINTS = 22;
type Frame = Float32Array;
const newFrame = (): Frame => new Float32Array(JOINTS * 4 + 3);

function sample(clip: Clip, time: number, out: Frame) {
  const { count, fps, loop, q, hips } = clip;
  let at = time * fps;
  at = loop ? ((at % count) + count) % count : clamp(at, 0, count - 1);
  const a = Math.min(count - 1, Math.floor(at)),
    b = loop ? (a + 1) % count : Math.min(count - 1, a + 1),
    f = at - a;
  for (let j = 0; j < JOINTS; j++) {
    const i = (a * JOINTS + j) * 4,
      k = (b * JOINTS + j) * 4;
    let same = 0;
    for (let c = 0; c < 4; c++) same += q[i + c] * q[k + c];
    const sign = same < 0 ? -1 : 1;
    for (let c = 0; c < 4; c++)
      out[j * 4 + c] = (q[i + c] * (1 - f) + q[k + c] * sign * f) / 32767;
  }
  for (let c = 0; c < 3; c++)
    out[JOINTS * 4 + c] = mix(hips[a * 3 + c], hips[b * 3 + c], f);
}
/** Moves pose a part of the way to pose b. */
function blend(a: Frame, b: Frame, w: number) {
  for (let j = 0; j < JOINTS * 4; j += 4) {
    let same = 0,
      size = 0;
    for (let c = 0; c < 4; c++) same += a[j + c] * b[j + c];
    const sign = same < 0 ? -1 : 1;
    for (let c = 0; c < 4; c++) {
      a[j + c] += (b[j + c] * sign - a[j + c]) * w;
      size += a[j + c] ** 2;
    }
    size = Math.sqrt(size) || 1;
    for (let c = 0; c < 4; c++) a[j + c] /= size;
  }
  for (let c = JOINTS * 4; c < JOINTS * 4 + 3; c++) a[c] += (b[c] - a[c]) * w;
}

// ------------------------------------------------------------------ the body

/** Seconds a clip takes to come in. */
const FADES: Record<ClipName, number> = {
  idle: 0.3,
  walk: 0.2,
  run: 0.2,
  talk: 0.4,
  "talk-raised": 0.38,
  "point-side": 0.32,
  "point-down": 0.32,
  wave: 0.28,
  bow: 0.25,
  jump: 0.12,
};
export const STAFF = 0.86;
/** Where the staff stands beside him, and how far up he holds it. */
const REST: V3 = [-0.205, 0, 0.115];
const HOLD = 0.585;
/** At this pace his steps are longer than the clip's, or there would be too many. */
const LONGER = 0.2;
/**
 * How much of a step towards the visitor shows in the picture. The page is seen from
 * higher up than he is drawn, so his legs are drawn as if from up there too.
 */
export const DEEP = 0.7;
/** A foot further than this from where it belongs takes a small step. */
const SLACK = 0.055;

export type Want = {
  clip: ClipName;
  yaw: number;
  /** Units a second over the ground. */
  speed: number;
  /** From his head to what he looks at, x right and y up; null is the visitor. */
  look: [number, number] | null;
  /** From his feet to where the staff should touch, x right and y up. */
  point: [number, number] | null;
  mouth: number;
  /** How far the camera looks down on him. */
  tilt: number;
};
type Layer = { clip: ClipName; time: number; weight: number };
/** A foot or the staff: how far it is held from where the clip has it. */
type Hold = {
  x: number;
  z: number;
  yaw: number;
  down: boolean;
  /** Seconds into a small step that puts it back, or -1. */
  step: number;
  /** Where it was a moment ago. */
  last: [number, number] | null;
};
const newHold = (): Hold => ({
  x: 0,
  z: 0,
  yaw: 0,
  down: true,
  step: -1,
  last: null,
});

export function newBody(model: Model, seed = 7) {
  const joint = (name: string) => model.names.indexOf(name);
  const bones = model.names.length + 1;
  const panels = model.tips.map((tip, i) => {
    const first = JOINTS + i * 2;
    const root = model.bind[first],
      knee = model.bind[first + 1];
    const middle = unit([root[0] + knee[0], 0, root[2] + knee[2] + 0.02]);
    return {
      first,
      root,
      upper: sub(knee, root),
      lower: sub(tip, knee),
      out: middle,
      knee: [...knee] as V3,
      tip: [...tip] as V3,
      kneeV: [0, 0, 0] as V3,
      tipV: [0, 0, 0] as V3,
    };
  });
  return {
    model,
    joint,
    bones,
    t: 0,
    yaw: 0,
    phase: 0,
    layers: [{ clip: "idle", time: 0, weight: 1 }] as Layer[],
    pose: newFrame(),
    spare: newFrame(),
    turn: Array.from({ length: bones }, (): Quat => [0, 0, 0, 1]),
    at: Array.from({ length: bones }, (): V3 => [0, 0, 0]),
    /** Three rows of a 3 by 4 matrix per bone, as the shader takes them. */
    matrix: new Float32Array(bones * 12),
    feet: [newHold(), newHold()],
    staff: {
      hold: newHold(),
      /** 1 carried along at a run or a jump, 0 used as a walking stick. */
      carry: 0,
      grip: HOLD,
      way: [0, 1, 0] as V3,
      hand: [-0.2, HOLD, 0.1] as V3,
    },
    aim: {
      much: 0,
      speed: 0,
      /** In the world, not turned with him. */
      target: [0, 0, 0] as V3,
      /** Whether the top end points, or the foot of the staff. */
      top: true,
      set: false,
    },
    head: { yaw: 0, pitch: 0 },
    eyes: [0, 0] as [number, number],
    lids: 0,
    blinkAt: 1.6,
    mouth: 0,
    drop: 0,
    /** How much further his feet reach in depth than the rest of him, on the move. */
    deeper: 0,
    seed,
    panels,
    /** Feet that landed in the last step of time; shuffling on the spot is not told. */
    landed: [] as ("left" | "right")[],
  };
}
export type Body = ReturnType<typeof newBody>;

function random(body: Body) {
  body.seed = (body.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(body.seed ^ (body.seed >>> 15), 1 | body.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const moves = (clip: ClipName) => clip === "walk" || clip === "run";

/** Which clips are showing, and how far through each is. */
function advance(body: Body, want: Want, ground: number, dt: number) {
  const { layers, model } = body;
  let clip = want.clip;
  if (moves(clip) && want.speed < 0.02) clip = "idle";
  let top = layers.find((l) => l.clip === clip);
  if (!top) {
    // He sets off from the moment in the stride that looks most like standing.
    if (moves(clip) && !layers.some((l) => moves(l.clip) && l.weight > 0.2)) {
      const [start, long] = model.clips[clip].plant[0];
      body.phase = (start + long * 0.45) % 1;
    }
    top = { clip, time: 0, weight: layers.length ? 0 : 1 };
    layers.push(top);
  } else if (layers.length > 1 && !model.clips[clip].loop && top.weight < 0.05)
    top.time = 0;
  const step = dt / FADES[clip];
  let rest = 0;
  for (const l of layers) if (l !== top) rest += l.weight;
  const gain = Math.min(1 - top.weight, step);
  top.weight = rest ? top.weight + gain : 1;
  for (const l of layers)
    if (l !== top) l.weight *= rest ? (1 - top.weight) / rest : 0;
  body.layers = layers.filter((l) => l === top || l.weight > 0.004);
  let stride = 0,
    share = 0;
  for (const l of body.layers) {
    l.time += dt;
    if (!moves(l.clip)) continue;
    const c = model.clips[l.clip];
    const longer = l.clip === "walk" ? 1 + LONGER : 1;
    stride += l.weight * c.speed * c.duration * longer;
    share += l.weight;
  }
  if (share) body.phase = (body.phase + (ground * dt) / (stride / share)) % 1;
  return clip;
}

/** The weight of each clip after it has been eased, so fades start and end softly. */
function mixed(body: Body) {
  const { layers, model, pose, spare } = body;
  const eased = layers.map((l) => smooth(0, 1, l.weight));
  const total = eased.reduce((a, b) => a + b, 0) || 1;
  let sum = 0;
  layers.forEach((l, i) => {
    const w = eased[i] / total;
    const clip = model.clips[l.clip];
    const time = moves(l.clip) ? body.phase * clip.duration : l.time;
    sample(clip, time, sum ? spare : pose);
    if (sum) blend(pose, spare, w / (sum + w));
    sum += w;
  });
  return (pick: (clip: ClipName) => number) =>
    layers.reduce((n, l, i) => n + (eased[i] / total) * pick(l.clip), 0);
}

const inside = (phase: number, [start, long]: [number, number]) =>
  (phase - start + 2) % 1 < long;

/** World turn and place of one bone, from its parent and its own turn. */
function place(body: Body, j: number, extra?: Quat) {
  const { model, pose, turn, at } = body;
  const p = model.parent[j];
  let q: Quat = [
    pose[j * 4],
    pose[j * 4 + 1],
    pose[j * 4 + 2],
    pose[j * 4 + 3],
  ];
  if (p < 0)
    at[j] = [pose[JOINTS * 4], pose[JOINTS * 4 + 1], pose[JOINTS * 4 + 2]];
  else {
    at[j] = add(at[p], turned(turn[p], sub(model.bind[j], model.bind[p])));
    q = times(turn[p], q);
  }
  turn[j] = extra ? times(extra, q) : q;
}

/**
 * Bends a two-bone limb so that its end is at `goal`, keeping the side it bends to.
 * Returns where the end really got to.
 */
function reach(
  body: Body,
  a: number,
  goal: V3,
  end: Quat | null,
  pole?: V3,
): V3 {
  const { at, turn, model } = body;
  const b = a + 1,
    c = a + 2;
  const l1 = length(sub(model.bind[b], model.bind[a])),
    l2 = length(sub(model.bind[c], model.bind[b]));
  const line = sub(goal, at[a]);
  const d = clamp(length(line), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998);
  const way = unit(line);
  const bend = pole ?? sub(at[b], at[a]);
  let side = sub(bend, mul(way, dot(bend, way)));
  if (length(side) < 1e-4) side = [0, 0, -1];
  side = unit(side);
  const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const elbow = add(
    at[a],
    add(mul(way, l1 * cos), mul(side, l1 * Math.sqrt(1 - cos * cos))),
  );
  const hand = add(at[a], mul(way, d));
  turn[a] = times(between(sub(at[b], at[a]), sub(elbow, at[a])), turn[a]);
  turn[b] = times(between(sub(at[c], at[b]), sub(hand, elbow)), turn[b]);
  at[b] = elbow;
  at[c] = hand;
  if (end) turn[c] = end;
  return hand;
}

/** Keeps a planted thing still while the body moves over it. */
function carry(hold: Hold, drift: V3, spin: number, x: number, z: number) {
  // Its place in his own frame moves against him.
  if (!hold.last) return;
  const px = hold.last[0] - drift[0],
    pz = hold.last[1] - drift[2];
  const c = Math.cos(-spin),
    s = Math.sin(-spin);
  hold.x = px * c + pz * s - x;
  hold.z = pz * c - px * s - z;
  hold.yaw -= spin;
}
function settle(hold: Hold, k: number) {
  hold.x *= 1 - k;
  hold.z *= 1 - k;
  hold.yaw *= 1 - k;
}
/** One small step back to where the clip wants it. Returns how high it is lifted. */
function restep(hold: Hold, dt: number, long: number, high: number) {
  const before = 1 - smooth(0, 1, hold.step / long);
  hold.step += dt;
  const t = hold.step / long,
    after = 1 - smooth(0, 1, t);
  settle(hold, before > 1e-4 ? 1 - after / before : 1);
  if (t < 1) return Math.sin(Math.PI * t) * high;
  hold.step = -1;
  return 0;
}

/** Where the ankle goes when the foot turns and moves about its ball. */
function around(hold: Hold, ball: V3): V3 {
  return add(sub(ball, turned(about(UP, hold.yaw), ball)), [hold.x, 0, hold.z]);
}

function legs(
  body: Body,
  drift: V3,
  spin: number,
  dt: number,
  planted: (side: 0 | 1) => number,
  going: number,
  longer: number,
) {
  const { feet, joint, turn, at, model } = body;
  const goals: V3[] = [],
    ways: Quat[] = [];
  for (const side of [0, 1] as const) {
    const hold = feet[side];
    const foot = joint(side ? "RightFoot" : "LeftFoot");
    const [ax, ay] = at[foot];
    // What stands still is the ball of the foot; the heel rolls over it.
    const x = at[foot + 1][0],
      z = at[foot + 1][2] * longer;
    const az = z + at[foot][2] - at[foot + 1][2];
    let high = 0;
    const on = planted(side) > 0.5;
    if (on && hold.step < 0) {
      if (!hold.down) body.landed.push(side ? "right" : "left");
      hold.down = true;
      carry(hold, drift, spin, x, z);
      const off = Math.hypot(hold.x, hold.z) + Math.abs(hold.yaw) * 0.09;
      const other = feet[1 - side];
      if (off > mix(SLACK, 0.2, going) && (other.step < 0 || going > 0.5))
        hold.step = 0;
      // At a walk the clip is right already; what is left over fades away unseen.
      settle(hold, ease(dt, going > 0.5 ? 1.5 : 4));
    }
    if (hold.step >= 0) {
      carry(hold, drift, spin, x, z);
      high = restep(hold, dt, 0.24, 0.035);
    } else if (!on) {
      hold.down = false;
      settle(hold, ease(dt, 0.07));
    }
    hold.last = [x + hold.x, z + hold.z];
    goals.push(add([ax, ay + high, az], around(hold, [x - ax, 0, z - az])));
    ways.push(times(about(UP, hold.yaw), turn[foot]));
  }
  // The hips come down as far as the further foot needs.
  let need = 0;
  for (const side of [0, 1]) {
    const hip = joint(side ? "RightUpLeg" : "LeftUpLeg");
    const long =
      length(sub(model.bind[hip + 1], model.bind[hip])) +
      length(sub(model.bind[hip + 2], model.bind[hip + 1]));
    const flat = Math.hypot(
      goals[side][0] - at[hip][0],
      goals[side][2] - at[hip][2],
    );
    const tall = Math.sqrt(Math.max(0.01, (long * 0.996) ** 2 - flat * flat));
    need = Math.max(need, at[hip][1] - goals[side][1] - tall);
  }
  body.drop = Math.max(need, body.drop * (1 - ease(dt, 0.08)));
  if (body.drop > 1e-5)
    for (let j = 0; j < JOINTS; j++)
      at[j] = [at[j][0], at[j][1] - body.drop, at[j][2]];
  for (const side of [0, 1]) {
    const hip = joint(side ? "RightUpLeg" : "LeftUpLeg");
    // Knees bend to the front of the thigh, however straight the leg is.
    reach(body, hip, goals[side], ways[side], turned(turn[hip], [0, 0, 1]));
    place(body, hip + 3);
  }
}

/** The world place that the picture shows at (x, y), as far from the shoulder as suits a staff. */
function inReach(point: [number, number], tilt: number, shoulder: V3): V3 {
  const s = Math.sin(tilt),
    c = Math.cos(tilt);
  const at = (z: number): V3 => [point[0], (point[1] + z * s) / c, z];
  let best = at(0.1),
    least = Infinity;
  for (let z = -0.15; z <= 0.62; z += 0.03) {
    const p = at(z);
    if (p[1] < -0.002 && s > 0.05) continue;
    const cost =
      Math.abs(length(sub(p, shoulder)) - 0.72) + Math.abs(z - 0.12) * 0.25;
    if (cost < least) [best, least] = [p, cost];
  }
  return best;
}

/** The staff and the right arm that holds it. */
function arm(
  body: Body,
  want: Want,
  drift: V3,
  spin: number,
  dt: number,
  much: (pick: (clip: ClipName) => number) => number,
  target: V3 | null,
) {
  const { staff, aim, joint, at, turn, model } = body;
  const shoulder = joint("RightArm"),
    wrist = joint("RightHand");
  const S = at[shoulder];
  const inGrip = sub(model.grip, model.bind[wrist]);
  const walking = much((c) => (c === "walk" ? 1 : 0));

  // 1. As a walking stick: it lands with the left foot, and he passes it.
  const plant = model.clips.walk.plant[0];
  const { speed, duration } = model.clips.walk;
  const pace = speed * duration * (1 + LONGER * walking);
  const since = (body.phase - plant[0] + 1) % 1;
  const long = plant[1] + 0.06;
  let stepZ: number,
    lift = 0;
  const front = pace * long * 0.5 + 0.03,
    back = front - pace * long;
  if (since < long) stepZ = front - pace * since;
  else {
    const t = (since - long) / (1 - long);
    stepZ = mix(back, front, smooth(0, 1, t));
    lift = Math.sin(Math.PI * t) * 0.075;
  }
  const hold = staff.hold;
  const footX = REST[0],
    footZ = mix(REST[2], stepZ, walking);
  const down = lift * walking < 0.004 && staff.carry < 0.5 && aim.much < 0.4;
  let high = lift * walking;
  if (hold.step >= 0 || (down && hold.down))
    carry(hold, drift, spin, footX, footZ);
  hold.down = down;
  if (hold.step >= 0) high += restep(hold, dt, 0.26, 0.05);
  else if (down) {
    if (Math.hypot(hold.x, hold.z) > mix(0.07, 0.16, walking)) hold.step = 0;
    settle(hold, ease(dt, walking > 0.5 ? 0.3 : 5));
  } else settle(hold, ease(dt, 0.08));
  const foot: V3 = [footX + hold.x, high, footZ + hold.z];
  hold.last = [foot[0], foot[2]];
  const hips = at[joint("Hips")];
  const swing = Math.cos((since - 0.1) * 2 * Math.PI);
  const near: V3 = [
    -0.178 + (hips[0] + 0.002) * 0.6,
    0,
    mix(0.095, 0.1 + 0.055 * swing, walking) + (S[2] + 0.013) * 0.35,
  ];
  const flat = Math.hypot(near[0] - foot[0], near[2] - foot[2]);
  near[1] = foot[1] + Math.sqrt(Math.max(0.05, HOLD * HOLD - flat * flat));
  let hand = near,
    way = unit(sub(near, foot)),
    grip = HOLD;

  // 2. Carried: the arm swings as the clip has it, the staff low and forward.
  if (staff.carry > 0.001) {
    const free = add(at[wrist], turned(turn[wrist], inGrip));
    free[0] = Math.min(free[0], -0.13);
    free[1] = Math.max(free[1], 0.42);
    const sway = clamp((free[2] - 0.05) * 0.6, -0.25, 0.25);
    const along = lerp(
      unit([-0.12, 0.42 + sway, -0.88]),
      unit([0.2, 0.85, -0.4]),
      much((c) => (c === "jump" ? 1 : 0)),
    );
    const k = smooth(0, 1, staff.carry);
    hand = lerp(hand, free, k);
    way = unit(lerp(way, along, k));
    grip = mix(grip, 0.47, k);
  }

  // 3. Pointing: the hand goes part of the way and the staff does the rest.
  if (target && aim.much > 0.001) {
    const line = sub(target, S);
    const k = smooth(0, 1, aim.much);
    let to: V3, u: V3, held: number;
    if (aim.top) {
      const far = length(line);
      to = add(
        S,
        mul(
          unit(add(unit(line), [0, -0.22, 0.12])),
          clamp(far - 0.5, 0.17, 0.262),
        ),
      );
      const rest = sub(target, to);
      u = unit(rest);
      held = STAFF - clamp(length(rest), 0.26, 0.66);
    } else {
      const out = unit([line[0], 0, line[2]]);
      to = [
        S[0] + out[0] * 0.13 - 0.03,
        Math.max(0.5, target[1] + 0.42),
        S[2] + Math.max(0.09, out[2] * 0.15 + 0.03),
      ];
      const rest = sub(to, target);
      u = unit(rest);
      held = clamp(length(rest), 0.3, 0.68);
    }
    hand = lerp(hand, to, k);
    // Swings in an arc, never through its own middle.
    way = unit(lerp(way, u, k));
    grip = mix(grip, held, k);
  }

  // The foot of the staff never goes into the ground.
  const low = hand[1] - way[1] * grip;
  if (low < 0) hand = [hand[0], hand[1] - low, hand[2]];
  const top = hand[1] + way[1] * (STAFF - grip);
  if (top < 0) hand = [hand[0], hand[1] - top, hand[2]];

  // The fist closes round the staff: its thumb side is the staff's upper end.
  let forearm = unit(sub(hand, S));
  let q: Quat = turn[wrist];
  const bend: V3 = [-0.55, -0.6, mix(-0.55, -0.2, aim.much)];
  for (let i = 0; i < 2; i++) {
    const along = add(forearm, [0, -0.12, 0.1]);
    const x = unit(mul(sub(along, mul(way, dot(along, way))), -1));
    q = facing(x, cross(way, x), way);
    const goal = sub(hand, turned(q, inGrip));
    const got = reach(body, shoulder, goal, q, bend);
    forearm = unit(sub(got, at[shoulder + 1]));
    if (i) hand = add(got, turned(q, inGrip));
  }
  if (target && aim.much > 0.98) {
    // What the arm could not reach, the staff makes up for.
    way = unit(aim.top ? sub(target, hand) : sub(hand, target));
    const far = length(sub(target, hand));
    grip = aim.top ? STAFF - clamp(far, 0.2, 0.7) : clamp(far, 0.2, 0.72);
  }
  if (staff.carry < 0.001 && aim.much < 0.001) {
    // The foot of the staff stays put; his hand slides on it if it has to.
    way = unit(sub(hand, foot));
    grip = length(sub(hand, foot));
  }
  staff.hand = hand;
  staff.way = way;
  staff.grip = grip;
  const bone = body.bones - 1;
  turn[bone] = between(UP, way);
  at[bone] = sub(hand, mul(way, grip));
}

/** Six cloth panels, each two links hanging from the hips and kept off the thighs. */
function coat(body: Body, drift: V3, spin: number, dt: number) {
  const { turn, at, model, joint } = body;
  const hips = joint("Hips");
  // A turn all at once takes the cloth along.
  const c = Math.cos(-clamp(spin, -0.3, 0.3)),
    s = Math.sin(-clamp(spin, -0.3, 0.3));
  const still = (p: V3): V3 => {
    const x = p[0] - drift[0],
      z = p[2] - drift[2];
    return [x * c + z * s, p[1], z * c - x * s];
  };
  const thighs = ["LeftUpLeg", "RightUpLeg"].map((n) => {
    const j = joint(n);
    return [at[j], at[j + 1]] as const;
  });
  // Cloth only ever moves outwards, so it cannot end up behind a leg.
  const off = (p: V3, out: V3, thick: number): V3 => {
    for (const [a, b] of thighs) {
      const ab = sub(b, a);
      const t = clamp(dot(sub(p, a), ab) / dot(ab, ab), 0, 1.15);
      const gap = sub(p, add(a, mul(ab, t)));
      const along = dot(gap, out);
      const beside = length(sub(gap, mul(out, along)));
      const need = Math.sqrt(Math.max(0, thick * thick - beside * beside));
      if (need && along < need) p = add(p, mul(out, need - along));
    }
    return p;
  };
  const steps = Math.max(1, Math.ceil(dt * 120));
  const h = dt / steps;
  for (const panel of body.panels) {
    const { first, upper, lower } = panel;
    const root = add(
      at[hips],
      turned(turn[hips], sub(panel.root, model.bind[hips])),
    );
    const out = turned(turn[hips], panel.out);
    const kneeRest = add(root, turned(turn[hips], upper));
    panel.knee = still(panel.knee);
    panel.tip = still(panel.tip);
    for (let i = 0; i < steps && dt > 0; i++) {
      const pull = (p: V3, v: V3, goal: V3, k: number, drag: number) => {
        const f = 1 / (1 + h * drag);
        for (let n = 0; n < 3; n++) {
          v[n] = (v[n] + (goal[n] - p[n]) * k * h) * f;
          p[n] += v[n] * h;
        }
      };
      const before = [panel.knee, panel.tip].map((p) => [...p] as V3);
      pull(panel.knee, panel.kneeV, kneeRest, 260, 11);
      const tipRest = add(
        panel.knee,
        lerp(
          turned(turn[hips], lower),
          mul(unit(sub(panel.knee, root)), length(lower)),
          0.45,
        ),
      );
      pull(panel.tip, panel.tipV, tipRest, 170, 8);
      const upperWay = within(
        sub(off(panel.knee, out, 0.066), root),
        turned(turn[hips], upper),
        0.85,
      );
      panel.knee = add(root, mul(upperWay, length(upper)));
      const lowerWay = within(
        within(sub(off(panel.tip, out, 0.062), panel.knee), upperWay, 0.5),
        turned(turn[hips], lower),
        0.95,
      );
      panel.tip = add(panel.knee, mul(lowerWay, length(lower)));
      // What the cloth ran into takes its speed away.
      [panel.knee, panel.tip].forEach((p, n) => {
        const v = n ? panel.tipV : panel.kneeV;
        for (let k = 0; k < 3; k++)
          v[k] = mix(v[k], (p[k] - before[n][k]) / h, 0.5);
      });
    }
    const swing = (rest: V3, now: V3) =>
      times(between(turned(turn[hips], rest), now), turn[hips]);
    at[first] = root;
    turn[first] = swing(upper, sub(panel.knee, root));
    at[first + 1] = add(root, turned(turn[first], upper));
    turn[first + 1] = swing(lower, sub(panel.tip, panel.knee));
  }
}

/** A direction, brought back to within an angle of another. */
function within(way: V3, middle: V3, most: number): V3 {
  const w = unit(way),
    m = unit(middle);
  const angle = Math.acos(clamp(dot(w, m), -1, 1));
  if (angle <= most) return w;
  const side = unit(sub(w, mul(m, dot(w, m))));
  return add(mul(m, Math.cos(most)), mul(side, Math.sin(most)));
}

function matrices(body: Body) {
  const { model, turn, at, matrix } = body;
  for (let j = 0; j < body.bones; j++) {
    const [a, b, c, d] = turn[j];
    const [x, y, z] = at[j];
    const bind = model.bind[j] ?? [0, 0, 0];
    const rows = [
      [1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), x],
      [2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d), y],
      [2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b), z],
    ];
    rows.forEach((r, i) => {
      const o = j * 12 + i * 4;
      matrix[o] = r[0];
      matrix[o + 1] = r[1];
      matrix[o + 2] = r[2];
      matrix[o + 3] = r[3] - r[0] * bind[0] - r[1] * bind[1] - r[2] * bind[2];
    });
  }
}

/** One step of time. */
export function tick(body: Body, want: Want, dt: number) {
  const { model, joint, turn, at, aim } = body;
  body.t += dt;
  body.landed.length = 0;
  const spin = wrap(want.yaw - body.yaw);
  body.yaw = want.yaw;
  const s = Math.sin(body.yaw),
    c = Math.cos(body.yaw);
  const ground = want.speed;
  const drift: V3 = [0, 0, ground * dt];
  const clip = advance(body, want, ground, dt);
  const much = mixed(body);
  const going = much((n) => (moves(n) ? 1 : 0));
  body.deeper =
    want.tilt > 0.05 ? clamp(DEEP - Math.sin(want.tilt), 0, 0.45) * going : 0;
  const flying = much((n) => (n === "jump" ? 1 : 0));

  // Where to point, in the world and then in his own frame.
  if (want.point) {
    const S = at[joint("RightArm")];
    const from: V3 = [S[0] * c + S[2] * s, S[1] || 0.76, S[2] * c - S[0] * s];
    const goal = inReach(want.point, want.tilt, from);
    if (!aim.set || aim.much < 0.05) {
      aim.target = goal;
      const wide = Math.hypot(goal[0] - from[0], goal[2] - from[2]);
      aim.top = goal[1] - 0.52 > -0.5 * wide;
    } else aim.target = lerp(aim.target, goal, ease(dt, 0.09));
    aim.set = true;
  } else aim.set = false;
  aim.much = clamp(aim.much + (aim.set ? dt / 0.42 : -dt / 0.38), 0, 1);
  const target: V3 | null = aim.much
    ? [
        aim.target[0] * c - aim.target[2] * s,
        aim.target[1],
        aim.target[2] * c + aim.target[0] * s,
      ]
    : null;
  const pointing = smooth(0, 1, aim.much);

  // The chest comes round towards what he shows, and leans over a low thing.
  let twist = 0,
    lean = 0;
  if (target) {
    const side = Math.atan2(target[0], Math.max(0.08, target[2] + 0.12));
    twist = clamp(side * 0.42 + 0.12, -0.5, 0.62) * pointing;
    lean = smooth(0.55, 0, target[1]) * 0.12 * pointing;
  }
  const breath = Math.sin(body.t * 1.75) * 0.008 * (1 - going);
  const bones = model.names;
  for (let j = 0; j < JOINTS; j++) {
    const spine = bones[j].startsWith("Spine");
    place(
      body,
      j,
      spine && (twist || lean || breath)
        ? times(about(UP, twist / 3), about([1, 0, 0], lean / 3 + breath))
        : undefined,
    );
  }

  const air = model.clips.jump.air ?? [0, 0];
  const jump = body.layers.find((l) => l.clip === "jump");
  legs(
    body,
    drift,
    spin,
    dt,
    (side) =>
      much((n) => {
        if (moves(n))
          return inside(body.phase, model.clips[n].plant[side]) ? 1 : 0;
        if (n === "jump")
          return jump!.time > air[0] && jump!.time < air[1] ? 0 : 1;
        return 1;
      }),
    going,
    1 + LONGER * much((n) => (n === "walk" ? 1 : 0)),
  );
  const carried = clip === "run" || clip === "jump" ? 1 : 0;
  body.staff.carry = clamp(
    body.staff.carry + (carried ? dt / 0.2 : -dt / 0.3),
    0,
    1,
  );

  // The head turns towards what he looks at; the eyes get there first.
  const chest = joint("Spine2"),
    neck = joint("Neck"),
    skull = joint("Head");
  const see = want.look
    ? unit([want.look[0], want.look[1], 0.95])
    : ([0, Math.sin(want.tilt * 0.6), 1] as V3);
  const seen: V3 = [see[0] * c - see[2] * s, see[1], see[2] * c + see[0] * s];
  const ahead = turned(turn[skull], [0, 0, 1]);
  const front = turned(turn[chest], [0, 0, 1]);
  const bearing = Math.atan2(ahead[0], ahead[2]);
  const trunk = Math.atan2(front[0], front[2]);
  // On the move he mostly watches where he is going.
  const care = want.look ? mix(1, 0.75, going) : mix(1, 0.3, going);
  const round = clamp(wrap(Math.atan2(seen[0], seen[2]) - trunk), -1.15, 1.15);
  const goalYaw = wrap(trunk + round - bearing) * care * (1 - flying * 0.7);
  const tall = Math.asin(clamp(ahead[1], -1, 1));
  const goalPitch =
    (clamp(Math.asin(clamp(seen[1], -1, 1)), -0.5, 0.5) - tall * 0.6) * care;
  const { head, eyes } = body;
  const follow = ease(dt, 0.14);
  head.yaw += (clamp(goalYaw, -1.2, 1.2) - head.yaw) * follow;
  head.pitch += (goalPitch - head.pitch) * follow;
  const quick = ease(dt, 0.045);
  eyes[0] += (clamp((goalYaw - head.yaw) * 2.4, -1, 1) - eyes[0]) * quick;
  eyes[1] += (clamp((goalPitch - head.pitch) * 2.4, -1, 1) - eyes[1]) * quick;
  const nod = (part: number): Quat => {
    const way = bearing + head.yaw;
    return times(
      about([Math.cos(way), 0, -Math.sin(way)], -head.pitch * part),
      about(UP, head.yaw * part),
    );
  };
  place(body, neck, nod(0.38));
  place(body, skull, nod(0.62));

  arm(body, want, drift, spin, dt, much, target);
  coat(body, drift, spin, dt);
  matrices(body);

  // Lids and lips.
  const since = body.t - body.blinkAt;
  body.lids = since < 0 ? 0 : 1 - Math.abs(clamp(since / 0.15, 0, 1) * 2 - 1);
  if (since > 0.15)
    body.blinkAt =
      body.t + (random(body) < 0.16 ? 0.12 : 1.8 + random(body) * 3.6);
  body.mouth += (clamp(want.mouth, 0, 1) - body.mouth) * ease(dt, 0.028);
  return body;
}

/** Where the working end of the staff is, in the world. */
export function tipOf(body: Body): V3 {
  const { staff, aim, yaw } = body;
  const end = aim.much && aim.top ? STAFF - staff.grip : -staff.grip;
  const p = add(staff.hand, mul(staff.way, end));
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  return [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s];
}

/** Where a vertex is now, in his own frame: the same sum the shader does. */
export function skinned(body: Body, i: number): V3 {
  const { model, matrix } = body;
  const p = [0, 1, 2].map((k) =>
    mix(model.lo[k], model.hi[k], model.position[i * 3 + k] / 65535),
  );
  const out: V3 = [0, 0, 0];
  for (let k = 0; k < 4; k++) {
    const w = model.weights[i * 4 + k] / 255;
    const m = model.joints[i * 4 + k] * 12;
    for (let r = 0; r < 3; r++)
      out[r] +=
        w *
        (matrix[m + r * 4] * p[0] +
          matrix[m + r * 4 + 1] * p[1] +
          matrix[m + r * 4 + 2] * p[2] +
          matrix[m + r * 4 + 3]);
  }
  return out;
}
