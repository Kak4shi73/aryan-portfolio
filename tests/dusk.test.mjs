import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { jointAt, showing } from "../components/dusk/body.ts";
import { chaseFrame, launch, newChase } from "../components/dusk/chase.ts";
import { buildFur, buildWhiskers, HAIR_BYTES } from "../components/dusk/fur.ts";
import { hop, point } from "../components/dusk/mind.ts";
import { dash, newPlay, spot, tap, tick } from "../components/dusk/play.ts";
import { parseCat, turned } from "../components/dusk/rig.ts";
import { onScreen } from "../components/dusk/stage.ts";

const file = (name) => new URL("../public/dusk/" + name, import.meta.url);
const cat = parseCat(gunzipSync(readFileSync(file("cat.dat"))));
const TOES = ["frontToe.L", "frontToe.R", "rearToe.L", "rearToe.R"].map(
  cat.joint,
);
const CLIPS = [
  "walk",
  "run",
  "idle",
  "sit",
  "crouch",
  "stretch",
  "play",
  "sleep",
  "pounce",
];
const DESKTOP = 2.65,
  PHONES = [350 / 215, 280 / 215];

const fresh = (aspect = DESKTOP) => newPlay(cat, aspect);
/** A cat nothing else distracts. */
const alone = (aspect) => {
  const play = fresh(aspect);
  play.chase.next = 1e9;
  return play;
};
const run = (play, seconds, each) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    tick(play, 1 / 60);
    each?.(play);
  }
};
const until = (play, what, seconds = 20) => {
  for (let i = 0; i < seconds * 60; i++) {
    tick(play, 1 / 60);
    if (what(play)) return true;
  }
  return false;
};

test("the packed cat is whole and small enough to load fast", () => {
  const bytes =
    statSync(file("cat.dat")).size + statSync(file("cat.webp")).size;
  assert.ok(bytes < 1.5e6, "weighs " + bytes);
  assert.deepEqual(Object.keys(cat.clips).sort(), [...CLIPS].sort());
  assert.equal(cat.position.length, cat.vertices * 3);
  assert.ok(cat.index.every((i) => i < cat.vertices));
  for (let i = 0; i < cat.vertices; i++) {
    const w = cat.weights.subarray(i * 4, i * 4 + 4);
    assert.ok(Math.abs(w[0] + w[1] + w[2] + w[3] - 255) <= 2, "weights " + i);
  }
  for (const clip of Object.values(cat.clips))
    assert.ok(clip.q.length === clip.count * 44 * 4 && clip.duration > 0);
});

test("the coat and whiskers are grown complete", () => {
  const work = buildFur(cat, 6000, () => [1, 1, 1]);
  let step = work.next();
  while (!step.done) step = work.next();
  const { data, count } = step.value;
  assert.equal(count, 6000);
  assert.equal(data.byteLength, 6000 * HAIR_BYTES);
  const floats = new Float32Array(data);
  let bare = 0;
  for (let i = 0; i < count; i++) {
    const at = (i * HAIR_BYTES) / 4;
    assert.ok(floats.subarray(at, at + 12).every(Number.isFinite));
    if (floats[at + 3] === 0) bare++;
  }
  // Eyes and nose stay clear; nearly everything else has fur.
  assert.ok(bare < count * 0.02, "bare " + bare);
  const whiskers = buildWhiskers(cat);
  assert.ok(whiskers.length > 0 && whiskers.every(Number.isFinite));
});

for (const [pace, speed, allowed] of [
  ["walk", 0.46, 0.04],
  ["run", 2, 0.2],
])
  test(`a planted paw does not slide at a ${pace}`, () => {
    const play = alone(6);
    const { body, mind, room } = play;
    run(play, 1);
    dash(play, -1);
    run(play, 4);
    Object.assign(mind, {
      act: pace,
      pace: speed,
      goal: [room.max, room.depth],
      face: null,
      order: null,
      since: mind.t,
      until: mind.t + 30,
      told: mind.t + 30,
    });
    run(play, 2.5);
    const floor = [1, 1, 1, 1];
    const frames = [];
    run(play, 1.5, () => {
      const paws = TOES.map((joint) => jointAt(body, joint));
      paws.forEach((p, i) => (floor[i] = Math.min(floor[i], p[1])));
      frames.push(paws);
    });
    assert.ok(body.speed > speed * 0.9, "only reached " + body.speed);
    const slid = [];
    for (let f = 1; f < frames.length; f++)
      frames[f].forEach((p, i) => {
        const before = frames[f - 1][i];
        if (p[1] < floor[i] + 0.008 && before[1] < floor[i] + 0.008)
          slid.push(Math.hypot(p[0] - before[0], p[2] - before[2]) * 60);
      });
    slid.sort((a, b) => a - b);
    const median = slid[slid.length >> 1];
    assert.ok(slid.length > 20, "only " + slid.length + " planted frames");
    assert.ok(median < allowed, "planted paw moves at " + median);
  });

/** Ten minutes of the cat left to itself, watched once and judged several ways. */
function watch(aspect) {
  const play = fresh(aspect);
  const seen = {
    travel: 0,
    moving: 0,
    frames: 0,
    stillest: 0,
    outside: 0,
    finite: true,
    acts: new Set(),
    clips: new Set(),
  };
  let x = play.body.x,
    z = play.body.z,
    since = 0;
  run(play, 600, ({ body, mind, room }) => {
    seen.frames++;
    seen.acts.add(mind.act);
    seen.clips.add(body.layers.at(-1).clip);
    seen.travel += Math.hypot(body.x - x, body.z - z);
    x = body.x;
    z = body.z;
    if (body.speed > 0.1) {
      seen.moving++;
      since = 0;
    } else seen.stillest = Math.max(seen.stillest, ++since / 60);
    seen.outside = Math.max(seen.outside, room.min - x, x - room.max);
    seen.finite &&= Number.isFinite(x + body.head[1] + body.paws[11]);
  });
  return seen;
}
const desktop = watch(DESKTOP);

test("left alone it travels, does all sorts, and never stays put for long", () => {
  const { finite, travel, moving, frames, stillest, acts, clips } = desktop;
  assert.ok(finite);
  assert.ok(travel > 130, "travelled " + travel);
  assert.ok(moving / frames > 0.4, "moving " + moving / frames);
  assert.ok(stillest < 12, "stood still for " + stillest);
  for (const act of [
    "walk",
    "trot",
    "run",
    "sit",
    "sleep",
    "stretch",
    "play",
    "hunt",
    "crouch",
    "leap",
  ])
    assert.ok(acts.has(act), "never did " + act);
  for (const clip of CLIPS) assert.ok(clips.has(clip), "never showed " + clip);
});

test("ten minutes later it is still in the picture, phones included", () => {
  // A tight turn at the end of the boards may carry it a tenth over.
  assert.ok(desktop.outside <= 0.101, "out by " + desktop.outside);
  for (const aspect of PHONES) {
    const phone = watch(aspect);
    assert.ok(phone.finite);
    assert.ok(phone.outside <= 0.101, aspect + " out by " + phone.outside);
    assert.ok(phone.travel > 80, aspect + " travelled " + phone.travel);
  }
});

test("the same seed gives the same performance", () => {
  const a = fresh(),
    b = fresh();
  run(a, 40);
  run(b, 40);
  assert.deepEqual(
    [...a.body.skeleton.matrix, a.body.x, a.body.z],
    [...b.body.skeleton.matrix, b.body.x, b.body.z],
  );
});

test("sitting at first, it turns its face to whoever is looking", () => {
  const play = alone();
  run(play, 1.2);
  const { body } = play;
  assert.ok(showing(body, "sit") > 0.9);
  const q = body.skeleton.turn.slice(cat.head * 4, cat.head * 4 + 4);
  const face = turned([...q], cat.face);
  const towards =
    -face[0] * Math.sin(body.heading) + face[2] * Math.cos(body.heading);
  // The visitor is toward -z.
  assert.ok(towards < -0.4, "faces " + towards);
});

test("with its back to the picture it comes round before it rests", () => {
  for (const act of ["sleep", "stretch", "play"]) {
    const play = alone();
    const { body, mind } = play;
    run(play, 1);
    // Up, and looking away at the sun.
    Object.assign(mind, { act: "stand", until: mind.t + 9, face: 0.2 });
    run(play, 2);
    Object.assign(mind, { act, since: mind.t, until: mind.t + 2.5, face: 1.8 });
    assert.ok(
      until(play, () => showing(body, act) > 0.5, 5),
      "no " + act,
    );
    assert.ok(Math.abs(body.heading - 1.8) < 0.5, act + " " + body.heading);
  }
});

test("asleep, its eyes are shut", () => {
  const play = alone();
  run(play, 0.5);
  Object.assign(play.mind, {
    act: "sleep",
    since: play.mind.t,
    until: play.mind.t + 8,
    face: 1.7,
  });
  run(play, 4);
  assert.ok(showing(play.body, "sleep") > 0.99);
  assert.ok(play.body.blink > 0.99);
});

test("an arrow key runs the whole way, and soon", () => {
  const play = alone();
  dash(play, -1);
  assert.ok(until(play, ({ body, room }) => body.x - room.min < 0.15, 3.5));
  dash(play, 1);
  // Turned round and into a gallop.
  assert.ok(
    until(
      play,
      ({ body }) => body.speed > 1.8 && showing(body, "run") > 0.9,
      2,
    ),
  );
  assert.ok(until(play, ({ body, room }) => room.max - body.x < 0.3, 3));
});

test("it runs to the pointer, and pounces once the pointer holds still", () => {
  const play = alone();
  const at = spot(play, { x: -0.8, y: 0.45 });
  for (let i = 0; i < 240; i++) {
    point(play.mind, at);
    tick(play, 1 / 60);
  }
  assert.ok(Math.abs(play.body.x - at[0]) < 0.9, "stopped at " + play.body.x);
  assert.ok(until(play, ({ body }) => body.leap, 3));
});

test("a tap on the water brings a butterfly, and the cat jumps for it", () => {
  const play = fresh();
  assert.equal(tap(play, { x: -0.7, y: 0.33 }), true);
  assert.equal(play.chase.state, "here");
  assert.ok(until(play, ({ body }) => body.leap, 8));
  const { target } = play.body.leap;
  assert.ok(Math.abs(onScreen(target).x + 0.7) < 0.2);
  assert.ok(until(play, ({ chase }) => chase.state === "flee", 2));
});

test("a tap made mid-jump is not forgotten", () => {
  const play = alone();
  run(play, 0.2);
  hop(play.mind);
  assert.ok(until(play, ({ body }) => body.leap, 3));
  tap(play, { x: -0.8, y: 0.33 });
  // It lands first, then sets off and jumps again.
  assert.ok(until(play, ({ body }) => !body.leap, 3));
  assert.ok(until(play, ({ body }) => body.leap, 6));
  assert.ok(Math.abs(onScreen(play.body.leap.target).x + 0.8) < 0.2);
});

test("a tap on the cat makes it hop, and the next one makes it play", () => {
  const play = alone();
  run(play, 0.5);
  const onIt = () => onScreen(play.body.chest);
  assert.equal(tap(play, onIt()), false);
  assert.equal(play.chase.state, "away");
  const from = play.body.x;
  let high = 0;
  run(play, 1.8, ({ body }) => (high = Math.max(high, body.height)));
  assert.ok(high > 0.1, "rose " + high);
  assert.ok(Math.abs(play.body.x - from) < 0.5);
  run(play, 0.4);
  tap(play, onIt());
  assert.equal(play.mind.act, "play");
});

test("a jump leaves the boards and lands on them again", () => {
  const play = alone();
  run(play, 0.2);
  hop(play.mind);
  assert.ok(until(play, ({ body }) => body.height > 0.12, 3));
  const off = () => [2, 5, 8, 11].map((i) => play.body.paws[i]);
  assert.ok(Math.min(...off()) > 0.04, "paws at " + off());
  assert.ok(until(play, ({ body }) => !body.leap, 2));
  assert.equal(play.body.height, 0);
  run(play, 0.3);
  assert.ok(Math.max(...off()) < 0.05, "paws at " + off());
});

test("the butterfly is startled, touches the lake once and leaves", () => {
  const chase = newChase();
  launch(chase, 0, { x: 0.5, y: 0.7 });
  let splashes = 0;
  for (let tick = 1; tick < 1100; tick++)
    if (chaseFrame(chase, tick / 60, 1.3)) splashes++;
  assert.equal(splashes, 1);
  assert.equal(chase.state, "away");
  assert.equal(chase.fly.opacity, 0);
  assert.ok(chase.next > 10);
});
