// What the cat wants. It reads the visitor, the butterfly and its own mood and
// answers with an intent; body.ts does the moving. Same seed, same performance.
import { restIntent, type Intent, type Room, type Spot } from "./body.ts";
import { clamp, inWorld, mix, random, EYE, type V3 } from "./stage.ts";

export type Act =
  | "sit"
  | "sleep"
  | "stretch"
  | "play"
  | "stand"
  | "walk"
  | "trot"
  | "run"
  | "follow"
  | "hunt"
  | "crouch"
  | "leap"
  | "watch";
type Senses = {
  x: number;
  z: number;
  heading: number;
  speed: number;
  leaping: boolean;
  room: Room;
  /** The butterfly, where the cat could meet it; null when it is not about. */
  fly: V3 | null;
};

export const PACE = { walk: 0.46, trot: 0.92, run: 2 };
const SUNSET = inWorld(0.205, 0.53, 9);
/** Whoever is looking at the picture. */
const VISITOR: V3 = [0, EYE, 0];
const SIGHTS: V3[] = [
  SUNSET,
  inWorld(0.67, 0.5, 9),
  inWorld(-0.7, 0.7, 9),
  inWorld(0.05, 0.8, 7),
];

export function newMind(seed = 11) {
  return {
    rand: random(seed),
    t: 0,
    act: "sit" as Act,
    since: 0,
    until: 1.6,
    goal: [0, 4] as Spot,
    pace: PACE.walk,
    face: 2.45 as number | null,
    look: VISITOR,
    /** Where to jump from a crouch. Null hops on the spot. */
    at: null as V3 | null,
    hunting: false,
    /** Run here, then pounce. Set by a tap. */
    order: null as V3 | null,
    pointer: null as { at: V3; moved: number } | null,
    /** Something in the sky worth a look while it sits. */
    sight: null as { at: V3; until: number } | null,
    link: null as V3 | null,
    rested: 0,
    slept: -20,
    petted: 0,
    happy: -9,
    /** A key press holds off the butterfly until the run is over. */
    told: 0,
    /** Whether the last idle thing it did kept it in one place. */
    still: true,
    intent: restIntent(),
  };
}
export type Mind = ReturnType<typeof newMind>;

function begin(m: Mind, act: Act, lasts: number) {
  m.act = act;
  m.since = m.t;
  m.until = m.t + lasts;
}
const moving = (act: Act) => act === "walk" || act === "trot" || act === "run";
const busy = (act: Act) => act === "crouch" || act === "leap";

/** Somewhere a fair way off, so that going there is worth watching. */
function away(m: Mind, x: number, room: Room, least: number) {
  const wide = room.max - room.min;
  const left = x - room.min,
    right = room.max - x;
  const dir = m.rand() < left / wide ? -1 : 1;
  const span = dir < 0 ? left : right;
  return x + dir * mix(Math.min(least * wide, span), span, m.rand());
}
/** Turned to the visitor, a little to the side it came from. */
const toVisitor = (heading: number) => (heading >= 0 ? 2.55 : -2.55);

function idle(m: Mind, s: Senses) {
  const roll = m.rand();
  if (m.still || roll < 0.5) {
    m.still = false;
    const kind = m.rand();
    const act = kind < 0.45 ? "walk" : kind < 0.7 ? "trot" : "run";
    m.goal = [
      away(m, s.x, s.room, act === "run" ? 0.65 : 0.4),
      mix(s.room.near, s.room.far, m.rand()),
    ];
    m.pace = PACE[act];
    m.face = null;
    begin(m, act, 12);
    return;
  }
  m.still = true;
  const next = m.rand();
  m.face = toVisitor(s.heading);
  if (next < 0.36) {
    m.look = VISITOR;
    begin(m, "sit", mix(4, 6.5, m.rand()));
  } else if (next < 0.5) {
    // Side on, so the whole long back can be seen.
    m.face = s.heading >= 0 ? 1.85 : -1.85;
    begin(m, "stretch", 2.5);
  } else if (next < 0.62) begin(m, "play", 3.5);
  else if (next < 0.82) {
    m.face = null;
    pounce(m, null, 0.8);
  } else if (next < 0.92 && m.t - m.slept > 45) {
    m.slept = m.t;
    m.face = s.heading >= 0 ? 1.7 : -1.7;
    begin(m, "sleep", mix(6.5, 8.5, m.rand()));
  } else {
    m.look = SIGHTS[Math.floor(m.rand() * SIGHTS.length)];
    m.face = (s.heading >= 0 ? 1 : -1) * 1.9;
    begin(m, "stand", mix(1, 2, m.rand()));
  }
}

function pounce(m: Mind, at: V3 | null, lasts = 0.8) {
  m.at = at;
  begin(m, "crouch", lasts);
}

/** Birds, a falling star, a fish: only a cat with nothing to do looks up. */
export function notice(m: Mind, at: V3, hold = 2) {
  m.sight = { at, until: m.t + hold };
}
/** The pointer moved over the lake. */
export function point(m: Mind, at: V3) {
  m.pointer = { at, moved: m.t };
}
export function leave(m: Mind) {
  m.pointer = null;
}
/** A link has the visitor's attention. */
export function glance(m: Mind, at: V3 | null) {
  m.link = at;
}
/** A tap on the picture: there is something there, go and get it. */
export function call(m: Mind, at: V3) {
  m.order = at;
  m.pointer = null;
  m.happy = -9;
  if (m.act !== "leap") begin(m, "run", 8);
}
/** A tap on the cat itself: a hop the first time, the next it rears up to play. */
export function pet(m: Mind) {
  m.order = null;
  if (busy(m.act)) return;
  m.happy = m.t + 1.6;
  if (m.petted++ % 2 === 0) pounce(m, null, 0.34);
  else begin(m, "play", 3);
}
export function send(m: Mind, x: number, room: Room) {
  m.order = null;
  m.pointer = null;
  m.goal = [clamp(x, room.min, room.max), room.depth];
  m.pace = PACE.run;
  m.face = null;
  m.still = false;
  m.told = m.t + 3.5;
  if (m.act !== "leap") begin(m, "run", 8);
}
export function hop(m: Mind) {
  m.order = null;
  if (!busy(m.act)) pounce(m, null, 0.3);
}

export function think(m: Mind, dt: number, s: Senses): Intent {
  m.t += dt;
  const { t } = m,
    { room } = s,
    k = room.scale;
  const age = t - m.since;
  const intent = m.intent;
  const side = (x: number) => (x >= s.x ? 1 : -1);
  const fresh = m.pointer && t - m.pointer.moved < 3.2 ? m.pointer : null;
  intent.goal = null;
  intent.leap = null;
  intent.posture = "stand";
  intent.pace = m.pace;

  // What outranks what: a tap, the pointer, a link, the butterfly, its own ideas.
  if (!busy(m.act) && !m.order) {
    if (fresh || m.link) {
      if (m.act !== "follow") begin(m, "follow", 99);
    } else if (s.fly && m.act !== "watch" && t > m.told) {
      if (m.act !== "hunt") begin(m, "hunt", 99);
    } else if (m.act === "follow" || m.act === "hunt") {
      m.face = null;
      begin(m, "stand", 1.1);
    }
  }

  if (m.order) {
    // Tapped while it was in the air: it sets off as soon as it lands.
    if (!moving(m.act) && !busy(m.act)) begin(m, "run", 8);
    const dir = side(m.order[0]),
      mark = m.order[0] - dir * 0.5 * k;
    intent.goal = [clamp(mark, room.min, room.max), room.depth];
    intent.pace = PACE.run;
    intent.look = m.order;
    if (!busy(m.act)) {
      const near =
        Math.abs(intent.goal[0] - s.x) < 0.3 * k ||
        Math.abs(m.order[0] - s.x) < 0.55 * k;
      if (near && s.speed < 1.4) {
        pounce(m, m.order, 0.5);
        m.order = null;
      } else if (age > 6) m.order = null;
    }
  }
  intent.face = m.face;

  switch (m.act) {
    case "walk":
    case "trot":
    case "run":
      if (!m.order) {
        const goal: Spot = [
          clamp(m.goal[0], room.min, room.max),
          clamp(m.goal[1], room.near, room.far),
        ];
        intent.goal = goal;
        intent.look = [goal[0], 0.45 * k, goal[1]];
        const there = Math.hypot(goal[0] - s.x, goal[1] - s.z) < 0.17 * k;
        if ((there && s.speed < 0.3) || age > m.until - m.since) {
          m.told = 0;
          idle(m, s);
        }
      }
      break;
    case "sit":
      intent.posture = "sit";
      // Mostly at the visitor, now and then out over the water.
      intent.look =
        m.sight && t < m.sight.until
          ? m.sight.at
          : age % 6 > 4.2
            ? SUNSET
            : VISITOR;
      if (t > m.until) idle(m, s);
      break;
    case "sleep":
    case "stretch":
    case "play":
      intent.posture = m.act;
      intent.look = VISITOR;
      // Tapped mid-walk, it has no side to turn to the visitor yet.
      intent.face = m.face ??= toVisitor(s.heading);
      // Coming round does not use up the time.
      if (s.speed > 0.05) m.until += dt;
      if (t > m.until) idle(m, s);
      break;
    case "stand":
    case "watch":
      intent.look =
        m.act === "watch"
          ? (s.fly ?? m.look)
          : m.sight && t < m.sight.until
            ? m.sight.at
            : m.look;
      if (t > m.until) {
        m.still = false;
        idle(m, s);
      }
      break;
    case "follow": {
      const at = fresh?.at ?? m.link;
      if (!at || m.order) break;
      const dx = at[0] - s.x,
        far = Math.abs(dx) / k;
      intent.look = at;
      intent.face = side(at[0]) * 2.05;
      if (far > (s.speed > 0.2 ? 0.55 : 0.85)) {
        intent.goal = [
          clamp(at[0] - side(at[0]) * 0.48 * k, room.min, room.max),
          room.depth,
        ];
        intent.pace = far > 1.5 ? PACE.run : far > 0.9 ? PACE.trot : PACE.walk;
      }
      const stopped =
        s.speed < 0.08 &&
        (intent.goal === null || Math.abs(intent.goal[0] - s.x) < 0.1 * k);
      const held = fresh ? t - fresh.moved : age;
      if (stopped) {
        if (at[1] > 1.15 * k || !fresh) {
          // Out of reach: sit under it and look up.
          if (held > 0.8) intent.posture = "sit";
        } else if (held > 0.75 && t > m.rested && at[1] > 0.12) {
          m.rested = t + 4.5;
          m.hunting = false;
          pounce(m, at);
        }
      }
      break;
    }
    case "hunt": {
      const fly = s.fly;
      if (!fly) break;
      const dx = fly[0] - s.x,
        far = Math.abs(dx) / k,
        dir = side(fly[0]);
      intent.look = fly;
      intent.face = dir * 1.8;
      if (far > 0.9) {
        intent.goal = [
          clamp(fly[0] - dir * 0.6 * k, room.min, room.max),
          room.depth,
        ];
        intent.pace = far > 1.6 ? PACE.run : PACE.trot;
      }
      const facing = Math.sin(s.heading) * dir > 0.6;
      // Close enough, or as close as the boards let it get.
      const close =
        far <= 0.9 ||
        (intent.goal !== null && Math.abs(intent.goal[0] - s.x) < 0.12 * k);
      if (close && facing && s.speed < 0.9 && age > 0.5 && t > m.rested) {
        m.rested = t + 3.4;
        m.hunting = true;
        pounce(m, fly, mix(0.7, 1.1, m.rand()));
      }
      break;
    }
    case "crouch": {
      intent.posture = "crouch";
      // The wiggle only counts once it has stopped and got down.
      if (s.speed > 0.05) m.until += dt;
      const at = m.hunting && s.fly ? s.fly : m.at;
      if (at) {
        m.at = at;
        intent.look = at;
        intent.face =
          Math.abs(at[0] - s.x) > 0.15 * k ? side(at[0]) * 1.75 : null;
      } else {
        // A hop for whoever touched it, or just for the joy of it.
        intent.face = null;
        intent.look = VISITOR;
      }
      if (t > m.until) {
        const ahead = Math.sin(s.heading);
        intent.leap = at
          ? [at[0], at[1], room.depth]
          : [s.x + ahead * 0.28 * k, 0.53 * k, s.z];
        begin(m, "leap", 2.2);
      }
      break;
    }
    case "leap":
      intent.look = s.fly ?? m.at ?? VISITOR;
      intent.face = null;
      if (age > 0.12 && !s.leaping) {
        m.hunting = false;
        m.look = m.at ?? VISITOR;
        m.face = null;
        begin(m, "watch", m.happy > t ? 0.3 : 0.6);
      } else if (age > 2.2) begin(m, "stand", 0.5);
      break;
  }
  intent.happy = t < m.happy;
  if (moving(m.act) && !m.order) m.still = false;
  return intent;
}
