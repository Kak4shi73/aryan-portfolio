import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { newMind, think } from "../components/guide/mind.ts";
import {
  capOf,
  climb,
  descend,
  layOut,
  halt,
  JOGGING,
  nearest,
  rowOf,
  standOn,
  WALKING,
  stroll,
  strideAt,
} from "../components/guide/route.ts";
import { newBody, parseNeel, tick } from "../components/guide/body.ts";
import { outline } from "../components/guide/cloud.ts";
import { keyLine, lines } from "../content/guide.ts";

/* The real layouts, read out of the component that draws them. */
const source = readFileSync(
  new URL("../components/portfolio/tools.tsx", import.meta.url),
  "utf8",
);
function layout(name) {
  const found = new RegExp(
    `${name}: \\[Tool, number\\]\\[\\]\\[\\] = (\\[[^;]+)`,
  )
    .exec(source)[1]
    .replace(/,(\s*\])/g, "$1");
  return JSON.parse(found);
}
function board(name, unit) {
  const caps = layout(name).flatMap((row, y) => {
    let x = 0;
    return row.map(([id, width]) => {
      const left = 100 + (x + 0.125) * unit;
      x += width;
      return {
        id,
        left,
        right: 100 + (x - 0.125) * unit,
        top: 500 + (y * 1.03 + 0.04) * unit,
        bottom: 500 + (y * 1.03 + 0.72) * unit,
        mark: unit * 0.2,
      };
    });
  });
  return layOut(caps, unit, unit * 1.4);
}
const boards = [
  ["wideRows", 79],
  ["narrowRows", 57],
  ["narrowRows", 46],
].map(([name, unit]) => [name + " at " + unit, board(name, unit)]);

for (const [name, keys] of boards) {
  const ids = keys.rows.flat().map((cap) => cap.id);
  test(`${name}: every walk stays on the caps, at a person's pace`, () => {
    assert.equal(ids.length, 32);
    for (const a of ids)
      for (const b of ids) {
        if (a === b) continue;
        const from = standOn(keys, a, 0);
        const to = standOn(keys, b, from.x);
        const walk = climb(keys, from, to);
        const pace = walk.gait === "run" ? JOGGING : WALKING;
        assert.ok(walk.top <= pace * keys.unit + 0.01);
        assert.ok(walk.seconds > 0.8 && walk.seconds < 4.6, a + b);
        for (let i = 1; i < walk.points.length; i++) {
          const p = walk.points[i - 1],
            q = walk.points[i];
          const here = capOf(keys, p.cap),
            there = capOf(keys, q.cap);
          for (const [cap, at] of [
            [here, p],
            [there, q],
          ]) {
            assert.ok(at.x >= cap.left - 0.01 && at.x <= cap.right + 0.01);
            assert.ok(at.y > cap.top && at.y < cap.bottom);
          }
          const rise = Math.abs(rowOf(keys, p.cap) - rowOf(keys, q.cap));
          assert.ok(rise <= 1, "one row at a time");
          // Between rows he goes straight across, with a cap at both ends.
          if (rise) assert.ok(Math.abs(p.x - q.x) < 0.01 && q.step);
          // Along a row he passes only between neighbours.
          else if (here !== there) {
            const row = keys.rows[rowOf(keys, p.cap)];
            assert.equal(Math.abs(row.indexOf(here) - row.indexOf(there)), 1);
          }
        }
        assert.equal(walk.points.at(-1).cap, b);
      }
  });
  test(`${name}: he stops on the key, clear of the middle of its mark`, () => {
    for (const id of ids)
      for (const from of [0, 2000]) {
        const at = standOn(keys, id, from);
        const cap = capOf(keys, id);
        assert.ok(at.x > cap.left && at.x < cap.right);
        assert.ok(
          Math.abs(at.x - (cap.left + cap.right) / 2) > keys.unit * 0.24,
          id,
        );
      }
  });
  test(`${name}: caught anywhere on the way, he can turn round`, () => {
    const from = standOn(keys, ids[0], 0);
    const walk = climb(keys, from, standOn(keys, "hermesagent", from.x));
    for (let t = 0; t < walk.seconds; t += 0.05) {
      const now = strideAt(walk, t);
      const stop = halt(walk, t);
      const first = strideAt(stop, 0),
        last = strideAt(stop, stop.seconds);
      if (stop.seconds) assert.ok(Math.abs(first.speed - now.speed) < 0.01);
      assert.ok(Math.hypot(first.x - now.x, first.y - now.y) < 0.01);
      assert.ok(stop.seconds < 1);
      // He comes to rest with a cap under him, not over the gap of a step.
      const cap = capOf(keys, last.cap);
      assert.ok(last.y > cap.top && last.y < cap.bottom);
      const back = climb(keys, last, standOn(keys, "python", last.x));
      assert.ok(back.points.every((p) => p.cap && Number.isFinite(p.x)));
      const start = strideAt(back, 0);
      assert.ok(Math.hypot(start.x - last.x, start.y - last.y) < 0.01);
    }
  });
  test(`${name}: from the ground he climbs on at the end of a row`, () => {
    for (const x of [-60, 1500]) {
      const ground = { x, y: 700, size: 130, cap: null };
      const to = standOn(keys, "supabase", x);
      const walk = climb(keys, ground, to);
      assert.equal(walk.points.at(-1).cap, "supabase");
      const off = descend(keys, to, ground);
      assert.equal(off.points.at(-1).cap, null);
      assert.ok(off.points.some((p) => p.step));
    }
  });
}
test("his legs never blur: three steps a second, along a row and across", () => {
  const packed = readFileSync(
    new URL("../public/guide/neel.dat", import.meta.url),
  );
  const { hi } = parseNeel(gunzipSync(packed));
  for (const [, keys] of boards)
    for (const [a, b] of [
      ["nodedotjs", "clerk"],
      ["react", "claudecode"],
      ["typescript", "hermesagent"],
    ]) {
      const from = standOn(keys, a, 0);
      const walk = climb(keys, from, standOn(keys, b, from.x));
      const body = newBody(parseNeel(gunzipSync(packed)));
      let steps = 0;
      const flat = [0.2, walk.seconds - 0.3];
      for (let t = 0; t < walk.seconds; t += 1 / 60) {
        const { speed, size, heading } = strideAt(walk, t);
        const pace = (speed / size) * hi[1];
        const want = { clip: walk.gait, yaw: heading, speed: pace, look: null };
        tick(body, { ...want, point: null, mouth: 0, tilt: 0.42 }, 1 / 60);
        if (t > flat[0] && t < flat[1]) steps += body.landed.length;
      }
      const cadence = steps / (flat[1] - flat[0]);
      assert.ok(cadence < 3.5, `${a} to ${b}: ${cadence.toFixed(1)} a second`);
    }
});
test("near keys are walked to, he jogs to the far corner", () => {
  const [, keys] = boards[0];
  const go = (a, b) => {
    const from = standOn(keys, a, 0);
    return climb(keys, from, standOn(keys, b, from.x));
  };
  assert.equal(go("react", "nextdotjs").gait, "walk");
  assert.equal(go("nodedotjs", "supabase").gait, "walk");
  assert.equal(go("typescript", "hermesagent").gait, "run");
  assert.equal(nearest(keys, 0, 0).id, "typescript");
});
test("a stride starts and ends at rest and never goes back", () => {
  const point = (x, y) => ({ x, y, size: 130, cap: null });
  const walk = stroll(point(0, 0), point(300, 80));
  assert.equal(strideAt(walk, 0).speed, 0);
  let last = -1;
  for (let t = 0; t <= walk.seconds; t += 1 / 60) {
    const { x } = strideAt(walk, t);
    assert.ok(x >= last);
    last = x;
  }
  // Never a jump in speed, also when he sets off already moving.
  for (const entry of [0, 60, 240])
    for (const far of [20, 90, 300, 1200]) {
      const way = stroll(point(0, 0), point(far, 0), entry);
      let before = { x: 0, speed: entry };
      for (let t = 0; t <= way.seconds; t += 1 / 120) {
        const now = strideAt(way, t);
        if (far > 80) assert.ok(Math.abs(now.speed - before.speed) < 12);
        assert.ok(now.x >= before.x - 1e-6 && now.x <= far + 1e-6);
        before = now;
      }
      assert.ok(Math.abs(before.x - far) < 1);
    }
  const end = strideAt(walk, walk.seconds);
  assert.ok(end.done && end.x === 300 && end.speed === 0);
  assert.ok(strideAt(walk, walk.seconds - 0.001).speed < 5);
  for (const entry of [0, 100]) {
    const here = stroll(point(5, 5), point(5, 5), entry);
    assert.equal(here.seconds, 0);
    assert.equal(strideAt(here, 0).done, true);
  }
});

/* The mind */
const key = (id) => ({ id, section: "stack", line: id });
function visit(events, mind = newMind()) {
  const acts = [];
  for (const event of events) {
    const [next, more] = think(
      mind,
      typeof event === "string" ? { type: event } : event,
    );
    mind = next;
    acts.push(...more);
  }
  const said = acts.filter((a) => a.do === "say").map((a) => a.line);
  const gone = acts.filter((a) => a.do === "go").map((a) => a.spot.id);
  return { mind, acts, said, gone };
}
const start = (answer = null, section = "hero", hidden = false) => ({
  type: "start",
  answer,
  hidden,
  section,
});
const tap = (id, sure = true) => ({ type: "tap", spot: key(id), sure });
const section = (id) => ({ type: "section", section: id });
const toured = () => visit([start("yes", "stack"), "there", "done"]).mind;

test("he asks first, and a yes starts the tour with the section in view", () => {
  const { mind, said } = visit([start(), "there"]);
  assert.equal(mind.mode, "asking");
  assert.deepEqual(said, ["hello"]);
  const on = visit(["yes", "done", "there", "done"], mind);
  assert.deepEqual(on.said, ["yes", "hero"]);
  assert.equal(on.mind.mode, "resting");
});
test("a no is silence until he is called", () => {
  const no = visit([start(), "there", "no", "done"]);
  assert.deepEqual(no.said, ["hello", "no"]);
  assert.deepEqual(no.gone, ["home", "edge"]);
  const later = visit([section("work"), tap("react"), "there"], no.mind);
  assert.deepEqual(later.acts, []);
  const called = visit(["call", "there"], later.mind);
  assert.deepEqual(called.said, ["hello"]);
  assert.equal(called.mind.mode, "asking");
});
test("the question comes along once, then silence is taken as a no", () => {
  const { mind, said } = visit([
    start(),
    "there",
    section("work"),
    "there",
    section("github"),
  ]);
  assert.deepEqual(said, ["hello", "hello"]);
  assert.equal(mind.mode, "waiting");
  assert.equal(mind.answer, "no");
});
test("a section is explained once, and not after its own parts were", () => {
  const { mind, said } = visit([
    start("yes", "hero"),
    "there",
    "done",
    "away",
    section("stack"),
    "there",
    "away",
    section("hero"),
    section("stack"),
  ]);
  assert.deepEqual(said, ["hero", "stack"]);
  assert.equal(mind.mode, "resting");
  const direct = visit([
    start("yes", "hero"),
    "there",
    tap("react"),
    "there",
    "done",
    section("stack"),
  ]);
  assert.deepEqual(direct.said, ["hero", "react"]);
});
test("the newest tap wins, and only its line is said", () => {
  const { mind, said, acts } = visit(
    [
      tap("typescript"),
      "there",
      tap("css"),
      tap("git"),
      tap("codex"),
      tap("hermesagent"),
      "there",
    ],
    toured(),
  );
  assert.deepEqual(said, ["typescript", "hermesagent"]);
  assert.equal(mind.line, "hermesagent");
  assert.equal(acts.filter((a) => a.do === "stop").length, 1);
  // The same key again does not start him over.
  assert.deepEqual(visit([tap("hermesagent")], mind).acts, []);
});
test("scrolling away ends the line and he does not follow", () => {
  const { mind, acts } = visit([tap("react"), "there", "away"], toured());
  assert.deepEqual(acts.at(-1), { do: "stop" });
  assert.equal(mind.mode, "resting");
});
test("he asks when unsure, but never twice in a row", () => {
  const asked = visit([tap("react", false), "there"], toured());
  assert.equal(asked.mind.mode, "unsure");
  assert.deepEqual(asked.said, ["unsure"]);
  assert.deepEqual(visit(["yes"], asked.mind).said, ["react"]);
  const no = visit(["no", "done", tap("css", false)], asked.mind);
  assert.deepEqual(no.said, ["sorry"]);
  assert.deepEqual(no.gone, []);
  const again = visit(
    [tap("css"), "there", "done", tap("git", false), "there"],
    no.mind,
  );
  assert.deepEqual(again.said, ["css", "unsure"]);
});
test("skip, hide and bringing him back", () => {
  const skipped = visit([tap("react"), "there", "skip"], toured());
  assert.equal(skipped.mind.mode, "resting");
  const walking = visit([tap("react"), "skip", "there"], toured());
  assert.deepEqual(walking.said, []);
  const hidden = visit(["hide", tap("react"), section("work")], skipped.mind);
  assert.equal(hidden.mind.mode, "hidden");
  assert.deepEqual(hidden.gone, []);
  const back = visit(
    [{ type: "show", section: "stack" }, "there"],
    hidden.mind,
  );
  assert.deepEqual(back.said, ["back"]);
  assert.equal(visit([start("yes", "hero", true)]).mind.mode, "hidden");
});
test("things tapped all the time are explained once", () => {
  const week = {
    type: "tap",
    sure: true,
    spot: { id: "week", section: "github", line: "github-week", once: true },
  };
  const { said, gone, mind } = visit(
    [week, "there", "done", week, "there"],
    toured(),
  );
  assert.deepEqual(said, ["github-week"]);
  assert.deepEqual(gone, ["week", "week"]);
  assert.equal(mind.mode, "resting");
});
test("every key on the board has a line", () => {
  for (const [, keys] of boards)
    for (const { id } of keys.rows.flat()) assert.ok(keyLine(id) in lines, id);
  assert.equal(keyLine("github"), "github-key");
});
test("the cloud's outline is closed and has no broken numbers", () => {
  for (const [w, h] of [
    [120, 50],
    [318, 140],
  ])
    assert.match(outline(w, h), /^M[\d. ]+(A[-\d. ]+){8,}Z$/);
});
