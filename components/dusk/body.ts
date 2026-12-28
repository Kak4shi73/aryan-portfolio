// The cat's body: where it is, which clips it is playing and how they cross-fade,
// its jump, and where its head is turned. No drawing and no clock of its own, so
// the same input always gives the same movement.
//
// Paws do not slide: scripts/pack-cat.py pins every standing paw of the walk and
// run clips to one ground speed, and here the clip plays exactly as fast as the
// cat covers ground, and covers ground only as far as those clips are showing.
import {
  blend,
  newPose,
  newSkeleton,
  sample,
  solve,
  times,
  turned,
  type Cat,
  type ClipName,
  type Quat,
} from "./rig.ts";
import { clamp, mix, random, smooth, type V3 } from "./stage.ts";

/** World units for one model unit, before the size of the picture is allowed for. */
export const SIZE = 0.43;

export type Posture = "stand" | "sit" | "crouch" | "stretch" | "play" | "sleep";
export type Spot = [number, number];
export type Intent = {
  /** Where to go on the boards, x and depth; null stays put. */
  goal: Spot | null;
  /** Fastest it may go, world units a second. */
  pace: number;
  /** Which way to turn once there: 0 looks away at the sun, PI/2 is right. */
  face: number | null;
  posture: Posture;
  happy: boolean;
  /** Something to keep an eye on. */
  look: V3;
  /** Set once to jump at a point; the body clears it. */
  leap: V3 | null;
};
export type Room = {
  min: number;
  max: number;
  /** The depth it lives at, and how near and far it may stray from it. */
  depth: number;
  near: number;
  far: number;
  scale: number;
};
type Layer = { clip: ClipName; time: number; weight: number; fade: number };
type Leap = {
  t: number;
  /** Seconds pushing off, then in the air. */
  pre: number;
  air: number;
  from: Spot;
  to: Spot;
  apex: number;
  target: V3;
};

const POSTURES: Record<Posture, ClipName> = {
  stand: "idle",
  sit: "sit",
  crouch: "crouch",
  stretch: "stretch",
  play: "play",
  sleep: "sleep",
};
const FADES: Record<ClipName, number> = {
  walk: 0.24,
  run: 0.26,
  idle: 0.34,
  sit: 0.6,
  crouch: 0.3,
  stretch: 0.35,
  play: 0.32,
  sleep: 0.9,
  pounce: 0.09,
};
/** How freely each clip lets the head be steered. */
const HEAD: Record<ClipName, number> = {
  walk: 0.85,
  run: 0.7,
  idle: 1,
  sit: 1,
  crouch: 1,
  // Lying or reared up with its back to the picture, the face still comes round.
  stretch: 0.55,
  play: 0.7,
  sleep: 0.9,
  pounce: 0.45,
};
const NECK: [string, number][] = [
  ["neck_01", 0.3],
  ["neck1", 0.3],
  ["head", 0.4],
];
const TAIL = ["tail_01", "tail1", "tail_03", "tail2", "tail3", "tail4"];

export const restIntent = (): Intent => ({
  goal: null,
  pace: 0.5,
  face: null,
  posture: "stand",
  happy: false,
  look: [0, 0.6, 0],
  leap: null,
});

export function newBody(cat: Cat, room: Room, seed = 5) {
  const body = {
    cat,
    t: 0,
    x: 0.1,
    z: room.depth,
    scale: room.scale,
    heading: 2.25,
    speed: 0,
    /** Radians a second it is turning. */
    turning: 0,
    height: 0,
    layers: [{ clip: "sit", time: 0, weight: 1, fade: 1 }] as Layer[],
    leap: null as Leap | null,
    yaw: 0,
    pitch: 0,
    steer: 1,
    rand: random(seed),
    blink: 0,
    blinkAt: 2.4,
    pose: newPose(),
    spare: newPose(),
    skeleton: newSkeleton(),
    /** Turns and sizes a model point into the world, column by column. */
    place: new Float32Array(9),
    origin: [0, 0, room.depth] as V3,
    /** The four paws over the boards: x, depth, height. */
    paws: new Float32Array(12),
    head: [0, 0, room.depth] as V3,
    chest: [0, 0, room.depth] as V3,
    rump: [0, 0, room.depth] as V3,
  };
  // Already sitting in the first picture, as the still poster is.
  step(body, { ...restIntent(), posture: "sit" }, 0, 0, room);
  return body;
}
export type Body = ReturnType<typeof newBody>;

/** A model point, or a joint, in the world. */
export function toWorld(body: Body, p: V3): V3 {
  const m = body.place,
    o = body.origin;
  return [
    m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + o[0],
    m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + o[1],
    m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + o[2],
  ];
}
export function jointAt(body: Body, joint: number): V3 {
  const { at } = body.skeleton;
  return toWorld(body, [at[joint * 3], at[joint * 3 + 1], at[joint * 3 + 2]]);
}

const wrap = (a: number) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** How much of each layer is showing, top one last. */
function shares(layers: Layer[]) {
  const out = layers.map((l) => smooth(0, 1, l.weight));
  let left = 1;
  for (let i = out.length - 1; i >= 0; i--) {
    const w = i ? out[i] : 1;
    out[i] = w * left;
    left *= 1 - w;
  }
  return out;
}
export const showing = (body: Body, clip: ClipName) =>
  shares(body.layers).reduce(
    (sum, share, i) => sum + (body.layers[i].clip === clip ? share : 0),
    0,
  );

function change(body: Body, clip: ClipName) {
  const top = body.layers[body.layers.length - 1];
  if (top.clip === clip) return;
  const clips = body.cat.clips;
  let time = 0;
  // Walking into running keeps the place in the stride.
  if (
    (clip === "run" && top.clip === "walk") ||
    (clip === "walk" && top.clip === "run")
  )
    time = (top.time / clips[top.clip].duration) * clips[clip].duration;
  body.layers.push({ clip, time, weight: 0, fade: FADES[clip] });
  if (body.layers.length > 4) body.layers.shift();
}

function takeOff(body: Body, target: V3, room: Room) {
  const k = room.scale;
  const to: Spot = [
    clamp(mix(body.x, target[0], 0.78), room.min, room.max),
    clamp(mix(body.z, target[2], 0.6), room.near, room.far),
  ];
  const apex = clamp(target[1] - 0.4 * k, 0.1, 0.6);
  body.leap = {
    t: 0,
    pre: 0.07,
    air: clamp(2 * Math.sqrt((2 * apex) / 4.6), 0.36, 0.72),
    from: [body.x, body.z],
    to,
    apex,
    target,
  };
  change(body, "pounce");
}

export function step(
  body: Body,
  intent: Intent,
  dt: number,
  gust: number,
  room: Room,
) {
  const { cat } = body;
  const k = (body.scale = room.scale);
  body.t += dt;
  const size = SIZE * k;
  const top = () => body.layers[body.layers.length - 1];

  // Where it wants to face and how fast it wants to go.
  let want = 0,
    aim = intent.face ?? body.heading,
    far = 0;
  // Before it settles into a stretch, a game or a nap it comes round, so that it
  // is not done with its back to the picture.
  const resting =
    intent.posture === "stretch" ||
    intent.posture === "play" ||
    intent.posture === "sleep";
  const settling =
    resting &&
    Math.abs(wrap(aim - body.heading)) > 0.45 &&
    showing(body, POSTURES[intent.posture]) < 0.05;
  const still =
    intent.posture === "stand" || intent.posture === "sit" || settling;
  if (intent.goal) {
    const dx = intent.goal[0] - body.x,
      dz = intent.goal[1] - body.z;
    far = Math.hypot(dx, dz);
    if (far > (body.speed > 0.05 ? 0.05 : 0.16) * k) {
      aim = Math.atan2(dx, dz);
      // Slows as it arrives, never slower than a slow step.
      want = Math.min(intent.pace * k, 0.16 + Math.sqrt(3.4 * far));
    }
  }
  let error = wrap(aim - body.heading);
  // Turning right round, it goes by way of the visitor, not the far shore.
  if (Math.abs(error) > 2.5)
    error = Math.abs(error) * (Math.sin(body.heading) >= 0 ? 1 : -1);
  if (want > 0 && Math.abs(error) > 0.8) want = Math.min(want, 0.34 * k);
  else if (!want && still && Math.abs(error) > 0.35)
    // Turning on the spot is a few small steps round a tight circle.
    want = 0.2 * k;
  // It has to be up on its feet before it can go anywhere.
  if (showing(body, "sit") + showing(body, "sleep") > 0.3 && want) {
    want = 0;
    change(body, "idle");
  }

  if (!body.leap && intent.leap) {
    takeOff(body, intent.leap, room);
    intent.leap = null;
  }
  if (body.leap) {
    const l = body.leap;
    l.t += dt;
    const u = clamp((l.t - l.pre) / l.air);
    const layer = body.layers.findLast((x) => x.clip === "pounce")!;
    const clip = cat.clips.pounce;
    layer.time =
      l.t < l.pre
        ? (l.t / l.pre) * 0.06
        : l.t < l.pre + l.air
          ? 0.06 + u * 0.37
          : 0.43 + (l.t - l.pre - l.air) * 1.1;
    const before = [body.x, body.z];
    body.x = mix(l.from[0], l.to[0], u);
    body.z = mix(l.from[1], l.to[1], u);
    body.height = 4 * l.apex * u * (1 - u);
    body.speed = dt
      ? Math.min(2, Math.hypot(body.x - before[0], body.z - before[1]) / dt)
      : 0;
    const toward_ = Math.atan2(l.target[0] - l.from[0], 0.001);
    if (Math.abs(l.target[0] - l.from[0]) > 0.15 * k)
      body.heading += wrap(toward_ - body.heading) * Math.min(1, dt * 9);
    body.turning = 0;
    if (layer.time > Math.min(0.78, clip.duration)) {
      body.leap = null;
      body.height = 0;
      body.speed = 0;
      change(body, "idle");
    }
  } else {
    body.speed += clamp(want - body.speed, -3 * k * dt, 1.9 * k * dt);
    if (body.speed < 0.03 && !want) body.speed = 0;
    const most = 2.4 + 1.6 * body.speed;
    const turn =
      body.speed > 0.02 || Math.abs(error) < 0.4
        ? clamp(error * 5, -most, most)
        : 0;
    body.heading = wrap(body.heading + turn * dt);
    body.turning = turn;
    const top_ = top().clip;
    const gait =
      body.speed > (top_ === "run" ? 0.8 : 1.02) * k ? "run" : "walk";
    if (body.speed > 0) change(body, gait);
    else change(body, settling ? "idle" : POSTURES[intent.posture]);
  }

  // Run the clips and fade between them.
  for (const layer of body.layers) {
    const clip = cat.clips[layer.clip];
    if (layer.clip === "walk" || layer.clip === "run")
      layer.time += dt * Math.min(2.3, body.speed / (clip.speed * size));
    else if (layer.clip !== "pounce") layer.time += dt;
    layer.weight = Math.min(1, layer.weight + dt / layer.fade);
  }
  if (top().weight >= 1) body.layers = [top()];
  body.layers[0].weight = 1;
  const share = shares(body.layers);
  body.layers.forEach((layer, i) => {
    const out = i ? body.spare : body.pose;
    sample(cat.clips[layer.clip], layer.time, out);
    if (i) blend(body.pose, out, smooth(0, 1, layer.weight));
  });

  if (!body.leap) {
    let gait = 0;
    body.layers.forEach((layer, i) => {
      if (layer.clip === "walk" || layer.clip === "run") gait += share[i];
    });
    const move = body.speed * gait * dt;
    // A tight turn at the end of the boards may carry it a little over.
    body.x = clamp(
      body.x + Math.sin(body.heading) * move,
      room.min - 0.1,
      room.max + 0.1,
    );
    body.z = clamp(
      body.z + Math.cos(body.heading) * move,
      room.near - 0.08,
      room.far + 0.08,
    );
  }

  pose(body, intent, dt, gust, share);

  body.blink = 0;
  if (body.t > body.blinkAt) {
    const since = body.t - body.blinkAt;
    body.blink = since < 0.2 ? Math.sin((since / 0.2) * Math.PI) : 0;
    if (since >= 0.2) body.blinkAt = body.t + mix(2.2, 6, body.rand());
  }
  // Eyes shut to sleep, and half shut when it is pleased.
  body.blink = Math.max(
    body.blink,
    intent.happy ? 0.6 : 0,
    smooth(0.2, 0.85, showing(body, "sleep")),
  );
}

/** Turns the blended clips into bones, with the head and tail steered on top. */
function pose(
  body: Body,
  intent: Intent,
  dt: number,
  gust: number,
  share: number[],
) {
  const { cat, skeleton, heading } = body;
  const size = SIZE * body.scale;
  const c = Math.cos(heading) * size,
    s = Math.sin(heading) * size;
  body.place.set([c, 0, -s, 0, size, 0, s, 0, c]);
  body.origin = [body.x, body.height, body.z];

  const extra = new Map<number, Quat>();
  // The tail never quite rests, and more of the sway the further out it is.
  TAIL.forEach((name, i) => {
    const sway =
      (Math.sin(body.t * 1.6 - i * 0.65) * (0.025 + 0.02 * gust) +
        clamp(body.turning, -2, 2) * 0.03) *
      (0.4 + i / TAIL.length);
    extra.set(cat.joint(name), [0, Math.sin(sway / 2), 0, Math.cos(sway / 2)]);
  });
  // An ear flicks now and then.
  const flick = Math.max(0, Math.sin(body.t * 0.9 + 1.7)) ** 40 * 0.35;
  extra.set(cat.joint("head_04"), [0, 0, Math.sin(flick), Math.cos(flick)]);

  solve(cat, body.pose, skeleton, extra);

  // Look at it: where the face points now against where it should.
  const h = cat.head;
  const turn: Quat = [
    skeleton.turn[h * 4],
    skeleton.turn[h * 4 + 1],
    skeleton.turn[h * 4 + 2],
    skeleton.turn[h * 4 + 3],
  ];
  const face = turned(turn, cat.face);
  const head = jointAt(body, h);
  const d = [
    intent.look[0] - head[0],
    intent.look[1] - head[1],
    intent.look[2] - head[2],
  ];
  // It always leans its face a little to the visitor, or side on to the right it
  // would show only the back of its head.
  d[2] -= 0.55 * Math.abs(d[0]);
  const side = d[0] * Math.cos(heading) - d[2] * Math.sin(heading),
    ahead = d[0] * Math.sin(heading) + d[2] * Math.cos(heading);
  let yaw = Math.atan2(side, ahead);
  // Right behind it, a cat faces front and does not wring its neck.
  yaw = Math.abs(yaw) > 2.5 ? 0 : clamp(yaw, -1.15, 1.15);
  const pitch = clamp(Math.atan2(d[1], Math.hypot(side, ahead)), -0.4, 0.5);
  const ease = dt ? 1 - Math.exp(-dt * 6.5) : 1;
  body.yaw += (yaw - body.yaw) * ease;
  // Asleep it does not lift its chin to anyone.
  body.pitch += (mix(pitch, -0.32, showing(body, "sleep")) - body.pitch) * ease;
  let steer = 0;
  body.layers.forEach((layer, i) => (steer += HEAD[layer.clip] * share[i]));
  body.steer = steer;
  // Turned and tipped, never rolled: a head that takes the shortest way round
  // ends up cocked to one side.
  const was = Math.atan2(face[0], face[2]),
    turnBy = wrap(body.yaw - was) * steer,
    tipBy = (body.pitch - Math.asin(clamp(face[1], -1, 1))) * steer;
  const turnedTo = (part: number): Quat => {
    const y = (turnBy * part) / 2,
      p = (-tipBy * part) / 2;
    return times(
      [0, Math.sin(y), 0, Math.cos(y)],
      [
        Math.cos(was) * Math.sin(p),
        0,
        -Math.sin(was) * Math.sin(p),
        Math.cos(p),
      ],
    );
  };
  let done = 0;
  for (const [name, part] of NECK) {
    const [x, y, z, w] = turnedTo(done);
    extra.set(
      cat.joint(name),
      times(turnedTo((done += part)), [-x, -y, -z, w]),
    );
  }
  solve(cat, body.pose, skeleton, extra);

  (["frontToe.L", "frontToe.R", "rearToe.L", "rearToe.R"] as const).forEach(
    (name, i) => {
      const p = jointAt(body, cat.joint(name));
      // The toe bone sits a little above the sole.
      body.paws.set([p[0], p[2], Math.max(0, p[1] - 0.05 * size)], i * 3);
    },
  );
  body.head = jointAt(body, h);
  body.chest = jointAt(body, cat.joint("chest"));
  body.rump = jointAt(body, cat.hips);
}
