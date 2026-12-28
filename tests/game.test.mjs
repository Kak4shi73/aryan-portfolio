import { test } from "node:test";
import assert from "node:assert/strict";
import { jump, newRun, step } from "../components/trail/game.ts";

function advance(run, seconds) {
  for (let n = 0; n < seconds * 120; n++) step(run, 1 / 120);
}
test("the demonstration keeps clearing the trail at maximum speed", () => {
  const run = newRun();
  advance(run, 120);
  assert.equal(run.mode, "demo");
  assert.ok(run.score > 60);
});
test("an early jump cannot clear a distant mushroom or be chained midair", () => {
  const run = newRun("playing");
  jump(run);
  advance(run, 0.35);
  assert.equal(jump(run), false);
  advance(run, 2);
  assert.equal(run.mode, "over");
  assert.equal(run.score, 0);
});
test("a timed jump earns one point and the next missed jump ends the run", () => {
  const run = newRun("playing");
  advance(run, 1.6);
  jump(run);
  advance(run, 0.85);
  assert.equal(run.mode, "playing");
  assert.equal(run.score, 1);
  advance(run, 3);
  assert.equal(run.mode, "over");
  assert.equal(run.score, 1);
});
