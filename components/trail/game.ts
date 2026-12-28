export type Mode = "demo" | "playing" | "over";
export const flight = 0.68;
export const height = 31;
export function arc(t: number, peak = height) {
  return 4 * peak * t * (1 - t);
}
export function newRun(mode: Mode = "demo") {
  return {
    mode,
    score: 0,
    x: mode === "demo" ? 180 : 202,
    spacing: 274,
    elapsed: 0,
    air: 0,
    distance: 0,
    passed: false,
  };
}
export type Run = ReturnType<typeof newRun>;
export function jump(run: Run) {
  if (run.air > 0 || run.mode === "over") return false;
  run.air = flight;
  return true;
}
export function lift(run: Run) {
  const t = run.air / flight;
  return arc(t);
}
// Units match the original pixel art. The obstacle position is relative to the cat.
export function step(run: Run, dt: number) {
  if (run.mode === "over") return;
  const speed = 104 + Math.min(run.score * 4, 76);
  if (run.mode === "demo" && run.x > 0 && run.x < (speed * flight) / 2)
    jump(run);
  run.elapsed += dt;
  run.distance += dt * speed;
  run.air = Math.max(0, run.air - dt);
  run.x -= dt * speed;
  if (Math.abs(run.x) < 11 && lift(run) < 11) {
    run.mode = "over";
    return;
  }
  if (run.x <= -11 && !run.passed) {
    run.passed = true;
    run.score++;
  }
  if (run.x < -140) {
    run.x += run.spacing;
    run.spacing = 276 + 24 * Math.sin(run.score * 11);
    run.passed = false;
  }
}
