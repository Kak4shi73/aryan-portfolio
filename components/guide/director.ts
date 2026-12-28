import type { LineId } from "../../content/guide";
import { calm } from "../../lib/motion";
import {
  newMind,
  think,
  type Act,
  type Happening,
  type Mind,
  type Spot,
} from "./mind";
import {
  cloudAt,
  keyOf,
  placeFor,
  readBoard,
  settled,
  small,
  spotAt,
  type Place,
} from "./places";
import { Actor, type Clip, type Pose } from "./render";
import {
  bearing,
  climb,
  descend,
  halt,
  stroll,
  strideAt,
  type Point,
  type Walk,
} from "./route";
import { Speaker } from "./voice";

/**
 * Carries out what the mind decides: moves the canvas, keeps the clock, starts
 * and stops the voice. One loop, which stops whenever nothing is moving.
 */

/** What the words on the page have to show. */
export type View = {
  mode: Mind["mode"];
  line: LineId | null;
  ask: boolean;
  /** A new number for every line, also when the same one is said again. */
  turn: number;
  muted: boolean;
  /** The captions would be over what he explains: put them at the top. */
  high: boolean;
};
export type Parts = {
  canvas: HTMLCanvasElement;
  /** The part of him that takes clicks. */
  body: HTMLElement;
  root: HTMLElement;
};

/** He gathers himself and turns before the first step. */
const SET_OFF = 0.24;
/** Turned back to the viewer, and still, before he taps the key. */
const ARRIVE = 0.24;
/** On a long way he begins to talk before he is there. */
const LONG = 1.5;
const AHEAD = 1;
const TAP = 0.42;
/** A line stays readable for a moment after its last word. */
const LINGER = 900;
const TIRED = 20;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const store = {
  get(key: string) {
    try {
      return sessionStorage.getItem("neel-" + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      sessionStorage.setItem("neel-" + key, value);
    } catch {}
  },
};

export class Director {
  private mind = newMind();
  private speaker = new Speaker();
  private life = new AbortController();
  private reduce = matchMedia(calm);
  private place: Place | null = null;
  private spot: Spot | null = null;
  private me: Point | null = null;
  private walk: Walk | null = null;
  /** Seconds into the walk, below zero while he gathers himself. */
  private gone = 0;
  /** Where he turns to once he has stopped, if a click called him back. */
  private called: Spot | null = null;
  private lift = 0;
  private yaw = 0;
  private speed = 0;
  private stage: "still" | "walk" | "arrive" | "tap" | "talk" = "still";
  private since = 0;
  private tapped = false;
  private frame = 0;
  private last = 0;
  private seconds = 0;
  /** When there was last something to do. */
  private busyAt = 0;
  private pointer: [number, number] | null = null;
  private pointedAt = -Infinity;
  private seen = true;
  private turn = 0;
  private timers = new Set<number>();
  private spans: HTMLElement[] = [];
  private word = -2;
  private muted = store.get("muted") === "1";
  private high = false;
  private clickX: number | null = null;
  onView: (view: View) => void = () => {};

  static async start(parts: Parts) {
    const actor = await Actor.load(parts.canvas);
    return actor && new Director(parts, actor);
  }

  private constructor(
    private parts: Parts,
    private actor: Actor,
  ) {
    const { signal } = this.life;
    const passive = { passive: true, signal } as const;
    actor.onStep = () => this.press(0.75);
    document.addEventListener("click", this.click, {
      ...passive,
      capture: true,
    });
    addEventListener("pointermove", this.move, passive);
    addEventListener("scroll", this.scroll, passive);
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && this.view().line) this.tell("skip");
      },
      { signal },
    );
    // A cap goes down on the press, before the click: he goes with it.
    document.addEventListener("pointerdown", () => this.wake(), passive);
    document.addEventListener("visibilitychange", () => this.wake(), {
      signal,
    });
    this.reduce.addEventListener("change", () => this.settle(), { signal });
    const size = new ResizeObserver(() => this.settle());
    size.observe(document.body);
    signal.addEventListener("abort", () => size.disconnect());
    // The question is open only as long as the visit.
    const answer = store.get("answer");
    this.after(0, () =>
      this.happen({
        type: "start",
        answer: answer === "yes" || answer === "no" ? answer : null,
        hidden: store.get("hidden") === "1",
        section: settled() ?? "hero",
      }),
    );
  }

  destroy() {
    this.life.abort();
    cancelAnimationFrame(this.frame);
    this.timers.forEach(clearTimeout);
    this.speaker.destroy();
    this.actor.destroy();
  }

  tell(type: "yes" | "no" | "skip" | "hide" | "call") {
    this.happen({ type });
  }
  show() {
    this.happen({ type: "show", section: settled() ?? "hero" });
  }
  mute() {
    this.muted = !this.muted;
    store.set("muted", this.muted ? "1" : "0");
    this.hearing();
    this.report();
  }

  /** The spans of the line on show, to be lit one by one. */
  words(spans: HTMLElement[]) {
    this.spans = spans;
    this.word = -2;
    this.light();
  }
  /** Which of these sizes his cloud takes, and where, in page pixels. */
  cloud(sizes: { width: number; height: number }[]) {
    if (!this.place || !this.me) return null;
    const view = {
      left: 22,
      right: document.documentElement.clientWidth - 22,
      top: scrollY + 20,
      bottom: scrollY + innerHeight - 20,
    };
    const at = cloudAt(
      this.stage === "walk" ? this.place : { ...this.place, ...this.me },
      sizes,
      view,
    );
    this.cloudTop = at.top;
    return at;
  }

  private view(): View {
    const { mode, line } = this.mind;
    return {
      mode,
      line,
      ask: line !== null && (mode === "asking" || mode === "unsure"),
      turn: this.turn,
      muted: this.muted,
      high: this.high,
    };
  }
  private report() {
    this.onView(this.view());
  }
  private after(ms: number, run: () => void) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      if (!this.life.signal.aborted) run();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private happen(event: Happening) {
    const before = this.mind;
    const [mind, acts] = think(before, event);
    this.mind = mind;
    if (mind.answer !== before.answer && mind.answer)
      store.set("answer", mind.answer);
    const hidden = mind.mode === "hidden";
    if (event.type === "hide" || event.type === "show")
      store.set("hidden", hidden ? "1" : "0");
    this.busyAt = this.seconds;
    for (const act of acts) this.act(act);
    this.report();
    this.wake();
  }

  private act(act: Act) {
    if (act.do === "stop") {
      this.turn++;
      this.speaker.stop();
      this.spans = [];
      // The closing cloud goes where it is, not with him to the next place.
      const { root } = this.parts;
      const ride = root.style.getPropertyValue("--ride");
      for (const cloud of root.querySelectorAll<HTMLElement>(".neel-cloud"))
        cloud.style.translate ||= ride;
      if (this.stage === "talk" || this.stage === "tap") this.to("still");
    } else if (act.do === "leave") {
      this.walk = this.called = null;
      this.speed = 0;
      this.me = this.place = this.spot = null;
      this.parts.root.dataset.out = "";
    } else if (act.do === "go") this.go(act.spot);
    else this.say(act.line);
  }

  private hearing() {
    // Nothing is heard before the visitor has touched the page.
    const { userActivation } = navigator;
    this.speaker.muted =
      this.muted ||
      this.mind.line === "hello" ||
      userActivation?.hasBeenActive === false;
  }

  private say(line: LineId) {
    const turn = ++this.turn;
    this.hearing();
    this.word = -2;
    if (this.stage === "still" || this.stage === "talk") this.to("talk");
    void this.speaker.say(line).then((end) => {
      if (end === "cut" || turn !== this.turn) return;
      this.light();
      this.after(LINGER, () => {
        if (turn === this.turn) this.happen({ type: "done" });
      });
    });
  }

  private to(stage: Director["stage"]) {
    this.stage = stage;
    this.since = this.seconds;
  }

  private go(spot: Spot) {
    const stride = this.walk && strideAt(this.walk, this.gone);
    if (stride?.step && !stride.done && !this.called) {
      // Keep the current step's lift until both feet are on the next row.
      // Rapid taps replace the pending destination.
      this.steppingTo = spot;
      return;
    }
    this.steppingTo = null;
    const width = document.documentElement.clientWidth;
    let from = this.me;
    const top = scrollY,
      bottom = scrollY + innerHeight;
    const near =
      from &&
      from.y > top + 20 &&
      from.y - from.size * 0.5 < bottom &&
      !this.out();
    const first = placeFor(
      spot,
      { x: near ? from!.x : width, cap: near ? from!.cap : null },
      this.clickX,
    );
    if (!first) return this.arrived();
    let place = first;
    if (!near) {
      // In from the nearer edge, on the level he is going to.
      const left = first.x < width / 2;
      const x = left ? -first.size * 0.5 : width + first.size * 0.5;
      place = placeFor(spot, { x, cap: null }, this.clickX) ?? first;
      from = { x, y: place.y, size: place.size, cap: null };
    }
    this.spot = spot;
    this.place = place;
    if (this.mind.purpose === "explain") this.speaker.preload(spot.line);
    delete this.parts.root.dataset.out;
    this.high =
      small() &&
      place.keep.some(
        (box) =>
          box.bottom > bottom - 78 &&
          box.top < bottom &&
          box.bottom - box.top < innerHeight / 3,
      );
    if (this.reduce.matches) return this.appear(place);
    const start = { ...from!, step: false };
    const speed = near ? this.speed : 0;
    const walk = this.way(start, place, speed);
    if (speed > 0) {
      const now = strideAt(this.walk!, this.gone).heading;
      if (Math.cos(bearing(walk) - now) < 0.5) {
        // The other way: he slows to a stop first, then turns.
        if (!this.called) {
          this.walk = halt(this.walk!, this.gone);
          this.gone = 0;
        }
        this.called = spot;
        return;
      }
    }
    this.called = null;
    this.walk = walk;
    this.me = start;
    // Already moving that way: straight on, at the speed he has.
    this.gone = speed > 0 ? 0 : -SET_OFF;
    this.to("walk");
  }

  private way(from: Point, place: Place, speed: number) {
    if (place.board && place.cap) return climb(place.board, from, place, speed);
    const board = from.cap ? readBoard() : null;
    return board
      ? descend(board, from, place, speed)
      : stroll(from, place, speed);
  }

  /** Motion reduced: he is there after a short fade, in one pose. */
  private appear(place: Place) {
    this.walk = null;
    const { canvas } = this.parts;
    canvas.animate({ opacity: [0, 1] }, { duration: 220, easing: "ease-out" });
    this.me = { ...place };
    this.yaw = this.speed = 0;
    this.arrived();
    // At once, or his words would be there a frame before him.
    this.draw(0);
  }

  private arrived() {
    const { mode, purpose } = this.mind;
    this.walk = this.called = null;
    this.steppingTo = null;
    this.speed = 0;
    this.lift = 0;
    this.tapped = false;
    const taps = this.place?.reach === "down" && purpose !== "quiet";
    this.to(taps && !this.reduce.matches ? "tap" : "still");
    if (mode === "walking") this.happen({ type: "there" });
    // He has been talking for the last few steps.
    else if (this.stage === "still" && this.mind.line) this.to("talk");
  }

  /** The page moved under him, or its size changed. */
  private settle() {
    if (!this.spot || !this.me) return;
    this.under = null;
    const place = placeFor(this.spot, this.me, this.clickX);
    if (!place) return;
    if (this.stage === "walk") {
      if (Math.hypot(place.x - this.place!.x, place.y - this.place!.y) < 2)
        return;
      this.walk = null;
      this.place = place;
      this.me = { ...place };
      this.arrived();
      return;
    }
    // He keeps his side of the key: from where he is, he would choose the same.
    this.place = place;
    this.me = { ...place };
    this.report();
    this.wake();
  }

  private press(weight: number) {
    const cap = this.me?.cap;
    if (cap && !this.reduce.matches)
      document.dispatchEvent(
        new CustomEvent("guide:step", { detail: { tool: cap, weight } }),
      );
  }

  private click = (event: MouseEvent) => {
    const target = event.target as Element;
    if (this.mind.mode === "hidden" || this.parts.root.contains(target)) return;
    const { clientX, clientY, detail } = event;
    const box = target.getBoundingClientRect();
    // From the keyboard a click has no place of its own.
    const x = detail ? clientX : box.left + box.width / 2;
    const y = detail ? clientY : box.top + box.height / 2;
    // The page's own work comes first: he reads what the click has changed.
    requestAnimationFrame(() => {
      if (this.life.signal.aborted || !target.isConnected) return;
      if (target.closest(".stage, .play") && playing())
        return this.happen({ type: "game" });
      const found = spotAt(target, x, y, (line) =>
        this.mind.heard.includes(line),
      );
      if (!found) return;
      this.clickX = x + scrollX;
      this.happen({ type: "tap", ...found });
    });
  };

  private move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    this.pointer = [event.clientX, event.clientY];
    this.pointedAt = this.seconds;
    this.wake();
  };

  private settling = 0;
  private scroll = () => {
    clearTimeout(this.settling);
    this.timers.delete(this.settling);
    this.settling = this.after(220, () => {
      const section = settled();
      if (section) this.happen({ type: "section", section });
    });
    if (this.place && this.out()) this.happen({ type: "away" });
    this.wake();
  };
  /** Whether the place he is at, or going to, has left the window. */
  private out() {
    const { y, size } = this.place!;
    return (
      y - size < scrollY - size * 0.6 || y - size * 0.75 > scrollY + innerHeight
    );
  }

  /** The loop runs again, if there is anything to see. */
  private wake() {
    if (this.frame || !this.me || document.hidden) return;
    const { y, size } = this.me;
    const on = y > scrollY - 40 && y - size * 1.4 < scrollY + innerHeight;
    // A walk is finished even when nobody can see it.
    if (!on && !this.walk && !this.view().line) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    // Kept until the end: an arrival in here must not start a second loop.
    const me = this.me;
    if (!me || document.hidden) {
      this.frame = 0;
      return;
    }
    const elapsed = this.last
      ? Math.min(0.05, (now - this.last) / 1000)
      : 0.016;
    this.last = now;
    this.seconds += elapsed;
    if (this.stage === "walk") this.advance(elapsed);
    this.light();
    this.draw(elapsed);
    const idle =
      this.stage === "still" &&
      !this.mind.line &&
      this.seconds - this.busyAt > TIRED &&
      this.seconds - this.pointedAt > 1.5;
    const frozen =
      this.reduce.matches && !this.mind.line && this.stage === "still";
    const { y, size } = me;
    const on = y > scrollY - 40 && y - size * 1.4 < scrollY + innerHeight;
    const rest = idle || frozen || (!on && !this.walk && !this.mind.line);
    this.frame = rest ? 0 : requestAnimationFrame(this.tick);
  };

  private advance(elapsed: number) {
    const walk = this.walk!;
    const me = this.me!;
    this.gone += elapsed;
    const at = strideAt(walk, Math.max(0, this.gone));
    if (this.gone < 0) {
      this.speed = 0;
      this.turnTo(strideAt(walk, 0.01).heading, elapsed);
      return;
    }
    Object.assign(me, { x: at.x, y: at.y, size: at.size, cap: at.cap });
    this.lift = at.lift;
    this.speed = at.speed;
    if (this.steppingTo && (at.done || !at.step)) {
      this.go(this.steppingTo);
      return;
    }
    const { mode, purpose } = this.mind;
    if (
      mode === "walking" &&
      purpose === "explain" &&
      !this.called &&
      !this.steppingTo &&
      walk.seconds > LONG &&
      walk.seconds - this.gone < AHEAD
    )
      this.happen({ type: "there" });
    if (at.done && this.called) {
      const spot = this.called;
      this.called = this.walk = null;
      this.speed = 0;
      this.go(spot);
    } else if (at.done) {
      // Both feet come down on the last cap.
      if (this.gone - elapsed < walk.seconds) this.press(1);
      this.speed = 0;
      if (this.gone > walk.seconds + ARRIVE) this.arrived();
      else this.turnTo(0, elapsed);
    } else this.turnTo(at.heading, elapsed);
  }
  private turnTo(yaw: number, elapsed: number) {
    this.yaw = wrap(
      this.yaw + wrap(yaw - this.yaw) * (1 - Math.exp(-elapsed * 11)),
    );
  }

  private draw(elapsed: number) {
    const { actor, parts } = this;
    const { canvas, body } = parts;
    const me = this.me!;
    const place = this.place!;
    // The canvas is drawn at one size, and only resized while he stands.
    if (this.stage !== "walk" && Math.abs(actor.height - me.size) > 0.5)
      actor.height = me.size;
    const scale = me.size / actor.height;
    const waited = this.seconds - this.since;
    // Reading the page costs a little: only while he shows something.
    const showing = this.stage === "tap" || this.stage === "talk";
    const aim = showing ? place.aim() : null;
    let clip: Clip = "idle";
    let point: Pose["point"] = null;
    const reach = (): Pose["point"] =>
      aim && [(aim[0] - me.x) / scale, (aim[1] - me.y) / scale];
    if (this.stage === "walk")
      clip = this.speed > 4 ? (this.walk?.gait ?? "walk") : "idle";
    else if (this.stage === "tap") {
      clip = "point-down";
      point = reach();
      if (!this.tapped && waited > TAP * 0.55) {
        this.tapped = true;
        this.press(0.55);
      }
      if (waited > TAP + 0.9) this.to("talk");
    } else if (this.stage === "talk") {
      const asking = this.mind.mode === "asking";
      const pointing = aim && !asking && waited < 2.2 && place.reach === "side";
      if (this.mind.mode === "unsure" && aim) {
        clip = place.reach === "down" ? "point-down" : "point-side";
        point = reach();
      } else if (pointing) {
        clip = "point-side";
        point = reach();
      } else if (asking) clip = waited < 1.9 ? "wave" : "idle";
      else if (this.mind.line) clip = this.gesture();
    }
    if (this.stage !== "walk") {
      // Half turned towards what he shows, never away from the visitor.
      const side = aim && point ? Math.sign(aim[0] - me.x) * 0.45 : 0;
      this.turnTo(place.reach === "side" ? side : 0, elapsed);
    }
    if (this.reduce.matches && clip !== "idle" && !clip.startsWith("point"))
      clip = "idle";
    const pose: Pose = {
      clip,
      yaw: this.yaw,
      speed: this.speed / scale,
      look: this.look(aim, point !== null && waited < 0.9, scale),
      point,
      mouth: this.reduce.matches || !this.mind.line ? 0 : this.speaker.level(),
      pitch: place.pitch,
    };
    actor.draw(pose, this.reduce.matches ? 0 : this.seconds);
    const y = me.y - this.lift + this.sunk();
    const [fx, fy] = actor.feet;
    canvas.style.transform = `translate3d(${(me.x - fx * scale).toFixed(2)}px, ${(y - fy * scale).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    body.style.transform = `translate3d(${me.x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${(me.size / 100).toFixed(3)})`;
    // If he is still on his way, the cloud comes along by his head.
    const riding = this.stage === "walk" && this.mind.line;
    parts.root.style.setProperty(
      "--ride",
      riding
        ? `${(me.x - place.x).toFixed(1)}px ${this.climbing(me.y - place.y).toFixed(1)}px`
        : "none",
    );
    // Over the keys a click is for the key.
    body.toggleAttribute("data-through", me.cap !== null);
  }

  private cloudTop = 0;
  /** On the keys his cloud stays below the screen, also while he comes down. */
  private climbing(by: number) {
    const { board, keep } = this.place!;
    if (!board) return by;
    return Math.max(by, Math.min(0, keep[0].bottom + 12 - this.cloudTop));
  }

  /** He opens his hands at the start of a sentence, not all the time. */
  private gesture(): Clip {
    let fresh = 0;
    for (let i = Math.max(0, this.word); i > 0; i--) {
      if (/[.?!]$/.test(this.spans[i - 1]?.textContent?.trim() ?? "")) break;
      fresh++;
    }
    return this.word > 1 && fresh < 5 ? "talk-raised" : "talk";
  }

  private look(
    aim: [number, number] | null,
    showing: boolean,
    scale: number,
  ): [number, number] {
    const me = this.me!;
    const headY = me.y - me.size * 0.9;
    if (showing && aim)
      return [(aim[0] - me.x) / scale, (aim[1] - headY) / scale];
    if (
      this.pointer &&
      !this.mind.line &&
      this.stage !== "walk" &&
      this.seconds - this.pointedAt < 2.5
    )
      return [
        (this.pointer[0] + scrollX - me.x) / scale,
        (this.pointer[1] + scrollY - headY) / scale,
      ];
    return [0, 0];
  }

  private under: { id: string; cap: HTMLElement; height: number } | null = null;
  private steppingTo: Spot | null = null;
  /** How far the cap under him is pushed down at this moment. */
  private sunk() {
    const id = this.me!.cap;
    if (!id) {
      this.under = null;
      return 0;
    }
    if (this.under?.id !== id) {
      const key = keyOf(id);
      const cap = key?.querySelector<HTMLElement>(".cap");
      if (!cap) return 0;
      const scale = key!.getBoundingClientRect().height / key!.offsetHeight;
      this.under = { id, cap, height: cap.offsetHeight * scale };
    }
    const down = /, (-?[\d.]+)%/.exec(this.under.cap.style.transform);
    return down ? (Number(down[1]) / 100) * this.under.height : 0;
  }

  private light() {
    if (!this.spans.length) return;
    const word = this.speaker.word();
    if (word === this.word) return;
    // Silent after having spoken means that the line is over.
    const over = word < 0 && this.word >= 0;
    this.word = over ? this.spans.length : word;
    this.spans.forEach((span, i) => {
      span.toggleAttribute("data-lit", i <= this.word);
      span.toggleAttribute("data-now", i === this.word);
    });
    const now = this.spans[Math.min(this.word, this.spans.length - 1)];
    const lines = now?.closest<HTMLElement>("[data-lines]");
    if (lines) {
      // On a phone a few lines show at a time, and the text moves up under them.
      const line = parseFloat(getComputedStyle(lines).lineHeight);
      const row = Math.round(now.offsetTop / line);
      const shown = Math.round(lines.parentElement!.clientHeight / line);
      lines.style.transform = `translateY(${-Math.max(0, row - shown + 1) * line}px)`;
    }
  }
}

/** The mountain game is being played, not only running by itself. */
const playing = () => !!document.querySelector(".hero .status .score");
