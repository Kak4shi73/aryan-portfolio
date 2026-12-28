// The cat, its mind and the butterfly, stepped together. No drawing and no page, so
// the tests run exactly what the visitor sees.
import { newBody, step, type Room } from "./body.ts";
import { chaseFrame, launch, newChase, startle, type Point } from "./chase.ts";
import { call, hop, newMind, pet, send, think } from "./mind.ts";
import type { Cat } from "./rig.ts";
import {
  CAT_X,
  EYE,
  FOCAL,
  HORIZON,
  clamp,
  inWorld,
  onScreen,
} from "./stage.ts";

/** The stretch of boardwalk that keeps the whole cat in a picture this shape. */
export function fit(room: Room, aspect: number) {
  const narrow = aspect < 2;
  // A phone brings the cat closer, so it is still big enough to read.
  room.depth = narrow ? 3.65 : 3.85;
  room.scale = narrow ? 1.14 : clamp(0.6 + aspect * 0.18, 0.95, 1.12);
  room.near = room.depth - 0.35;
  room.far = room.depth + (narrow ? 0.55 : 0.45);
  const spare = (narrow ? 0.34 : 0.5) * room.scale,
    unit = room.near / FOCAL;
  room.min = (-aspect / 2 - CAT_X) * unit + spare;
  room.max = Math.max(room.min + 0.4, (aspect / 2 - CAT_X) * unit - spare);
  return room;
}

export function newPlay(cat: Cat, aspect: number, seed = 11) {
  const room = fit(
    { min: 0, max: 0, depth: 4, near: 4, far: 4, scale: 1 },
    aspect,
  );
  return {
    time: 0,
    aspect,
    room,
    body: newBody(cat, room),
    mind: newMind(seed),
    chase: newChase(),
  };
}
export type Play = ReturnType<typeof newPlay>;

/** The place in the world that the screen point shows, at the cat's distance. */
export const spot = (play: Play, at: Point) =>
  inWorld(at.x, at.y, play.room.depth);

/** Moves everything on; returns where the butterfly touched the water, if it did. */
export function tick(play: Play, dt: number, gust = 0.4) {
  const { body, mind, chase, room } = play;
  play.time += dt;
  fit(room, play.aspect);
  const splash = chaseFrame(chase, play.time, play.aspect);
  const about =
    chase.state === "here" &&
    chase.fly.opacity > 0.6 &&
    play.time - chase.start > 0.7;
  const intent = think(mind, dt, {
    x: body.x,
    z: body.z,
    heading: body.heading,
    speed: body.speed,
    leaping: !!body.leap,
    room,
    fly: about ? spot(play, chase.fly) : null,
  });
  step(body, intent, dt, gust, room);
  // The butterfly sees the paws coming at the top of the jump.
  const { leap } = body;
  if (leap && leap.t > leap.pre + leap.air * 0.42 && chase.state === "here") {
    const near = spot(play, chase.fly);
    if (Math.hypot(near[0] - leap.target[0], near[1] - leap.target[1]) < 0.45)
      startle(chase, play.time, onScreen([body.x, 0, body.z]).x);
  }
  return splash;
}

/** Is this point of the picture on the cat? */
export function onCat({ body, room }: Play, at: Point) {
  const size = (room.scale * FOCAL) / body.z;
  return [
    [body.head, 0.11],
    [body.chest, 0.14],
    [body.rump, 0.14],
    [body.chest.map((v, i) => (v + body.rump[i]) / 2), 0.14],
  ].some(([p, radius]) => {
    const on = onScreen(p as [number, number, number]);
    return Math.hypot(at.x - on.x, at.y - on.y) < (radius as number) * size;
  });
}

/**
 * A tap. On the cat it reacts; anywhere else a butterfly turns up there and the cat
 * goes after it. Returns whether the tap landed on the water.
 */
export function tap(play: Play, at: Point) {
  if (onCat(play, at)) {
    pet(play.mind);
    return false;
  }
  launch(play.chase, play.time, at);
  const goal = spot(play, play.chase.spot);
  // A tap on the boards also says how near or far.
  if (at.y < 0.17)
    goal[2] = clamp(
      (FOCAL * EYE) / (HORIZON - at.y),
      play.room.near,
      play.room.far,
    );
  call(play.mind, goal);
  return at.y < HORIZON - 0.01 && at.y > 0.19;
}

/** An arrow key: a flat-out run to that end of the boards. */
export function dash(play: Play, direction: number) {
  const { body, mind, room } = play;
  const goal = direction < 0 ? room.min : room.max;
  // Nowhere left to run that way: a hop, so the key is never ignored.
  if (Math.abs(goal - body.x) < 0.3 * room.scale) hop(mind);
  else send(mind, goal, room);
}
