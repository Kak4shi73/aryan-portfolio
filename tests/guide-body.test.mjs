import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  newBody,
  parseNeel,
  skinned,
  tick,
  tipOf,
} from "../components/guide/body.ts";

const file = (name) => new URL("../public/guide/" + name, import.meta.url);
const model = parseNeel(gunzipSync(readFileSync(file("neel.dat"))));
const FRAME = 1 / 60;
const calm = {
  clip: "idle",
  yaw: 0,
  speed: 0,
  look: null,
  point: null,
  mouth: 0,
  tilt: 0,
};
const run = (body, seconds, want, each) => {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    tick(
      body,
      { ...calm, ...(typeof want === "function" ? want(i * FRAME) : want) },
      FRAME,
    );
    each?.(i * FRAME);
  }
  return body;
};
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const balls = (body) =>
  ["LeftToeBase", "RightToeBase"].map((n) => [...body.at[body.joint(n)]]);
/** What he would look like a moment later, as the largest move of any bone. */
const watch = (body) => {
  let before = null,
    most = 0,
    who = "";
  return {
    step(t, ground = 0) {
      const now = body.at.slice(0, 22).map((p) => [...p]);
      if (before)
        now.forEach((p, j) => {
          const d = far(p, before[j]) - ground * FRAME;
          if (d > most)
            [most, who] = [d, model.names[j] + " at " + t.toFixed(2)];
        });
      before = now;
    },
    get most() {
      return most;
    },
    get who() {
      return who;
    },
  };
};

test("model and texture stay inside their budget", () => {
  const size =
    statSync(file("neel.dat")).size + statSync(file("neel.webp")).size;
  assert.ok(size < 1.2e6, size + " bytes");
  assert.equal(model.position.length, model.vertices * 3);
  for (let i = 0; i < model.vertices; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += model.weights[i * 4 + k];
    assert.equal(sum, 255);
  }
});

test("loops close, and everything he does is finite", () => {
  for (const [name, clip] of Object.entries(model.clips)) {
    const body = newBody(model);
    run(body, 2.5, { clip: name, speed: clip.speed });
    assert.ok(body.matrix.every(Number.isFinite), name);
  }
});

test("planted feet stay where they are at a walk and at a run", () => {
  for (const [clip, speeds] of [
    ["walk", [0.45, 0.8, 1.3]],
    ["run", [1.8, 2.7, 3.2]],
  ])
    for (const speed of speeds) {
      const body = newBody(model);
      let before = null,
        most = 0,
        seen = 0;
      run(body, 3, { clip, speed }, (t) => {
        const now = balls(body);
        const down = body.feet.map((f) => f.down && f.step < 0);
        if (before && t > 0.8)
          now.forEach((p, i) => {
            if (!down[i] || !before.down[i]) return;
            seen++;
            most = Math.max(
              most,
              Math.hypot(
                p[0] - before.now[i][0],
                p[2] + speed * FRAME - before.now[i][2],
              ),
            );
          });
        before = { now, down };
      });
      assert.ok(seen > 20, clip);
      // A thousandth of his height: a sixth of a pixel at 150 px.
      assert.ok(
        most < 0.0022,
        `${clip} at ${speed} slips ${most.toFixed(4)} a frame`,
      );
    }
});

test("each stride lands left, then right", () => {
  const body = newBody(model);
  const steps = [];
  run(body, 4, { clip: "walk", speed: 0.8 }, (t) => {
    if (t > 0.6) steps.push(...body.landed);
  });
  assert.ok(steps.length >= 5 && steps.length <= 8, steps.join());
  steps.forEach((s, i) => i && assert.notEqual(s, steps[i - 1]));
});

test("no pops between clips", () => {
  const plan = [
    ["idle", 0],
    ["walk", 0.8],
    ["idle", 0],
    ["talk", 0],
    ["talk-raised", 0],
    ["run", 2.6],
    ["point-side", 0],
    ["wave", 0],
    ["walk", 0.9],
    ["point-down", 0],
    ["bow", 0],
    ["idle", 0],
  ];
  const body = newBody(model);
  const eye = watch(body);
  let speed = 0;
  run(
    body,
    plan.length * 0.7,
    (t) => {
      const [clip, goal] = plan[Math.min(plan.length - 1, Math.floor(t / 0.7))];
      speed += (goal - speed) * 0.12;
      return { clip, speed: goal ? speed : 0 };
    },
    (t) => eye.step(t),
  );
  assert.ok(eye.most < 0.075, `${eye.most.toFixed(3)} by ${eye.who}`);
});

test("turning round moves the feet in steps, and leaves them under him", () => {
  const body = newBody(model);
  run(body, 0.5, {});
  run(body, 0.5, (t) => ({ yaw: Math.min(1.5, t * 5) }));
  run(body, 1.2, { yaw: 1.5 });
  for (const hold of body.feet)
    assert.ok(Math.hypot(hold.x, hold.z) < 0.06, "a foot was left behind");
});

test("the staff lands on what he points at, all round", () => {
  for (const tilt of [0, 0.34])
    for (const yaw of [0, 0.45, -0.45])
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const point = [
          Math.cos(a) * 0.75,
          Math.max(0.03, 0.62 + Math.sin(a) * 0.6),
        ];
        const body = newBody(model);
        run(body, 1.4, { clip: "point-side", point, yaw, tilt });
        const [x, y, z] = tipOf(body);
        const shown = [x, y * Math.cos(tilt) - z * Math.sin(tilt)];
        const miss = Math.hypot(shown[0] - point[0], shown[1] - point[1]);
        assert.ok(
          miss < 0.03,
          `${point} at ${yaw}, ${tilt}: ${miss.toFixed(3)}`,
        );
      }
});

test("the staff stands on the ground beside him, and never in it", () => {
  const body = newBody(model);
  const lows = [];
  run(
    body,
    6,
    (t) => (t < 3 ? {} : { clip: "walk", speed: 0.8 }),
    (t) => {
      const low = body.at[body.bones - 1][1];
      assert.ok(low > -0.003, "in the ground at " + t);
      if (t < 3) assert.ok(low < 0.004, "off the ground at " + t);
      else lows.push(low);
    },
  );
  assert.ok(lows.some((y) => y < 0.004) && lows.some((y) => y > 0.05));
});

test("the head turns within limits, and the soles stay at the ground", () => {
  const body = newBody(model);
  for (const look of [
    [9, 0],
    [-9, 0],
    [0, 9],
    [0, -9],
    [-9, 9],
  ]) {
    run(body, 1, { look });
    assert.ok(
      Math.abs(body.head.yaw) <= 1.2 && Math.abs(body.head.pitch) < 0.9,
    );
  }
  run(body, 1, {});
  let low = 1;
  for (let i = 0; i < model.vertices; i += 3)
    low = Math.min(low, skinned(body, i)[1]);
  assert.ok(Math.abs(low) < 0.012, "soles at " + low);
});

test("the coat hangs again after a run, and never folds up", () => {
  const body = newBody(model);
  run(body, 1.5, { clip: "run", speed: 2.7 }, () => {
    for (const p of body.panels) assert.ok(p.tip[1] < p.root[1] + 0.03);
  });
  run(body, 1.5, {});
  for (const p of body.panels)
    assert.ok(p.tip[1] < 0.44, "still up at " + p.tip[1]);
});
