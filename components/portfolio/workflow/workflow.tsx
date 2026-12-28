"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { calm, gsap, settle, time } from "../../../lib/motion";
import { portfolio } from "../../../content/portfolio";
import * as clock from "./player";
import { Scene } from "./scene";
import { END, sequence } from "./sequence";
import "./workflow.css";

const copy = portfolio.workflow;
// The same points in the same order, so that one glyph can become the other.
const pauseGlyph = "M5 4L8 4L8 16L5 16ZM12 4L15 4L15 16L12 16Z";
const playGlyph =
  "M5 3L10.5 6.5L10.5 13.5L5 17ZM10.5 6.5L16 10L16 10L10.5 13.5Z";
// The playhead shows once per page load that it can be taken hold of.
let hinted = false;

/** The film, its thread and captions, and the hand on all three. */
function play(
  section: HTMLElement,
  state: clock.Player,
): { sync: () => void; revert: () => void } {
  const pick = (query: string) => section.querySelector<HTMLElement>(query)!;
  const stage = pick(".wf-stage");
  const bench = pick(".wf-bench");
  const thread = pick(".wf-thread");
  const lit = section.querySelector<SVGElement>(".wf-thread-lit")!;
  const head = pick(".wf-head");
  const object = pick(".wf-object");
  const captions = Array.from(stage.querySelectorAll<HTMLElement>(".wf-phase"));
  const stops = Array.from(stage.querySelectorAll<HTMLElement>("[data-stop]"));

  const isPhone = () => stage.offsetWidth < 600;
  let phone = isPhone();
  let film = sequence(stage, phone);
  let width = thread.clientWidth;
  let beat = -1;
  let frame = 0;
  let last = 0;
  let inView = false;
  let visible = false;
  let hint: Animation | undefined;

  const auto = () => visible && !state.paused;

  function caption(next: number, instant: boolean) {
    captions.forEach((item, index) => {
      const on = index === next;
      gsap.set(item, { pointerEvents: on ? "auto" : "none" });
      if (instant) {
        gsap.killTweensOf(item);
        gsap.set(item, { opacity: on ? 1 : 0, y: on ? 0 : 6 });
      } else if (on) {
        if (Number(gsap.getProperty(item, "opacity")) < 0.05)
          gsap.set(item, { y: 6 });
        gsap.to(item, {
          opacity: 1,
          y: 0,
          duration: time.move,
          delay: 0.12,
          ease: settle,
          overwrite: true,
        });
      } else
        gsap.to(item, {
          opacity: 0,
          duration: 0.15,
          ease: "power1.out",
          overwrite: true,
        });
    });
  }

  function paint(now?: number, instant = false) {
    const { t } = state;
    film.seek(t);
    if (now !== undefined && auto()) film.breathe(t, now);
    const share = t / END;
    lit.style.setProperty("--p", (share * 100).toFixed(3) + "%");
    head.style.translate = (share * width).toFixed(2) + "px";
    object.style.rotate = state.tilt ? `y ${state.tilt.toFixed(3)}deg` : "";
    thread.setAttribute("aria-valuenow", String(Math.round(share * 100)));
    // While it rewinds the words stay on the last beat, and change once.
    const next = state.rewind !== null ? beat : clock.beatAt(t);
    if (next === beat && !instant) return;
    beat = next < 0 ? clock.beatAt(t) : next;
    stage.dataset.beat = String(beat);
    thread.setAttribute("aria-valuetext", copy.stops[beat]);
    stops.forEach((stop, index) => {
      if (index === beat) stop.setAttribute("aria-current", "step");
      else stop.removeAttribute("aria-current");
    });
    caption(beat, instant);
  }

  const needed = () =>
    !document.hidden && inView && (auto() || clock.moving(state));
  function tick(now: number) {
    const dt = last
      ? Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      : 1 / 60;
    last = now;
    const before = state.t;
    clock.advance(state, dt, auto());
    paint(now);
    if (!hinted && auto() && before < 1.2 && state.t >= 1.2) {
      hinted = true;
      hint = head.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], {
        duration: 560,
        easing: "cubic-bezier(0.45, 0, 0.25, 1)",
      });
    }
    frame = needed() ? requestAnimationFrame(tick) : 0;
  }
  function sync() {
    if (!needed()) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
    if (state.paused) {
      // Paused is still: finish what was fading and leave nothing running.
      hint?.cancel();
      gsap.getTweensOf(captions).forEach((tween) => tween.progress(1));
      object.style.rotate = "";
    }
  }

  // --- the hand, on the page or on the thread ---
  let press: {
    id: number;
    surface: HTMLElement;
    x: number;
    y: number;
    from: number;
    lastX: number;
    lastAt: number;
    velocity: number;
    engaged: boolean;
    moved: boolean;
  } | null = null;
  let dragged = false;
  const timeAt = (x: number) => {
    const box = thread.getBoundingClientRect();
    return clock.clamp(((x - box.left) / box.width) * END);
  };

  function down(event: PointerEvent) {
    dragged = false;
    const surface = event.currentTarget as HTMLElement;
    if (press || !event.isPrimary || event.button !== 0) return;
    press = {
      id: event.pointerId,
      surface,
      x: event.clientX,
      y: event.clientY,
      from: 0,
      lastX: event.clientX,
      lastAt: event.timeStamp,
      velocity: 0,
      engaged: false,
      moved: false,
    };
    clock.touch(state);
    // A finger on the thread may only be scrolling past: it waits to be sure.
    if (surface === thread && event.pointerType !== "touch")
      surface.classList.add("holding");
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }
  function move(event: PointerEvent) {
    if (!press || event.pointerId !== press.id) return;
    // The button came up somewhere that never told us.
    if (event.pointerType === "mouse" && !(event.buttons & 1))
      return end(event, false);
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (Math.hypot(dx, dy) > 6) press.moved = true;
    if (!press.engaged) {
      if (Math.abs(dx) <= 6 || Math.abs(dx) <= Math.abs(dy)) return;
      press.engaged = true;
      press.surface.setPointerCapture(press.id);
      press.surface.classList.add("holding");
      clock.grab(state);
      // Counted from here, so that the page does not jump the first six pixels.
      press.x = press.lastX = event.clientX;
      press.from = state.t;
    }
    const elapsed = event.timeStamp - press.lastAt;
    if (elapsed > 0) {
      const speed = (event.clientX - press.lastX) / Math.max(8, elapsed);
      press.velocity = press.velocity * 0.3 + speed * 0.7;
      press.lastX = event.clientX;
      press.lastAt = event.timeStamp;
    }
    state.goal =
      press.surface === thread
        ? timeAt(event.clientX)
        : clock.clamp(
            press.from +
              ((event.clientX - press.x) / bench.offsetWidth) *
                clock.BENCH_SPAN,
          );
    sync();
  }
  function end(event: PointerEvent, finished: boolean) {
    if (!press) return;
    const { surface, engaged, moved, velocity, lastAt } = press;
    press = null;
    surface.classList.remove("holding");
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
    if (engaged) {
      dragged = true;
      const flung = finished && event.timeStamp - lastAt < 80;
      clock.release(
        state,
        flung ? velocity : 0,
        surface === thread ? width : bench.offsetWidth,
        surface === thread ? END : clock.BENCH_SPAN,
      );
    } else if (finished && !moved && surface === thread)
      clock.seekTo(state, timeAt(event.clientX));
    sync();
  }
  function up(event: PointerEvent) {
    if (event.pointerId === press?.id) end(event, event.type === "pointerup");
  }
  function click(event: MouseEvent) {
    // The end of a drag is not a click on anything.
    if (dragged && event.detail) {
      dragged = false;
      event.stopPropagation();
      return;
    }
    const stop = (event.target as Element).closest<HTMLElement>("[data-stop]");
    if (!stop) return;
    clock.toBeat(state, Number(stop.dataset.stop));
    sync();
  }
  function key(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const from = clock.beatAt(state.goal ?? state.t);
    if (event.key === "ArrowRight") clock.toBeat(state, from + 1);
    else if (event.key === "ArrowLeft") clock.toBeat(state, from - 1);
    else if (event.key === "Home") clock.seekTo(state, 0);
    else if (event.key === "End") clock.seekTo(state, END);
    else return;
    event.preventDefault();
    sync();
  }
  bench.addEventListener("pointerdown", down);
  thread.addEventListener("pointerdown", down);
  thread.addEventListener("keydown", key);
  stage.addEventListener("click", click, true);

  // It starts once half is in view (less where the window is too short for
  // that), and stops only when gone.
  let watch: IntersectionObserver | undefined;
  let needs = 0;
  function watchView() {
    const share = Math.min(
      0.5,
      (0.9 * innerHeight) / Math.max(1, stage.offsetHeight),
    );
    if (Math.abs(share - needs) < 0.01) return;
    needs = share;
    watch?.disconnect();
    watch = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        inView = entry.isIntersecting;
        if (entry.intersectionRatio >= needs - 0.005) visible = true;
        else if (!inView) {
          visible = false;
          // The next visit begins with the note, unless it was held.
          if (!state.paused && !press) {
            clock.rest(state);
            paint(undefined, true);
          }
        }
        sync();
      },
      { threshold: [0, share] },
    );
    watch.observe(stage);
  }

  const resize = () => {
    watchView();
    const flipped = phone !== isPhone();
    if (!flipped && width === thread.clientWidth) return;
    width = thread.clientWidth;
    if (flipped) rebuild();
    else paint();
  };
  // The wide and the phone page are different compositions: measure again.
  function rebuild() {
    phone = isPhone();
    object.style.rotate = "";
    film.revert();
    film = sequence(stage, phone);
    paint();
  }
  const size = new ResizeObserver(resize);
  size.observe(stage);
  addEventListener("resize", watchView);
  document.addEventListener("visibilitychange", sync);
  let alive = true;
  // The cursors are placed by where the words sit, which waits for the fonts.
  if (document.fonts.status !== "loaded")
    document.fonts.ready.then(() => alive && rebuild());

  paint(undefined, true);
  watchView();

  return {
    sync,
    revert() {
      alive = false;
      cancelAnimationFrame(frame);
      if (press) {
        press.surface.classList.remove("holding");
        press = null;
        state.held = false;
        state.goal = null;
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
      }
      hint?.cancel();
      watch?.disconnect();
      size.disconnect();
      removeEventListener("resize", watchView);
      document.removeEventListener("visibilitychange", sync);
      bench.removeEventListener("pointerdown", down);
      thread.removeEventListener("pointerdown", down);
      thread.removeEventListener("keydown", key);
      stage.removeEventListener("click", click, true);
      gsap.killTweensOf(captions);
      gsap.set(captions, { clearProps: "all" });
      object.style.rotate = "";
      film.revert();
      lit.style.removeProperty("--p");
      head.style.translate = "";
      delete stage.dataset.beat;
      thread.removeAttribute("aria-valuenow");
      thread.removeAttribute("aria-valuetext");
      stops.forEach((stop) => stop.removeAttribute("aria-current"));
    },
  };
}

function watchCalm(change: () => void) {
  const query = matchMedia(calm);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
}

export function Workflow() {
  const root = useRef<HTMLElement>(null);
  const glyph = useRef<SVGPathElement>(null);
  const state = useRef(clock.player());
  const running = useRef<ReturnType<typeof play>>(null);
  const [held, hold] = useState(false);
  const [printing, print] = useState(false);
  // The server, no script, reduced motion and paper all get the finished page.
  const lively = useSyncExternalStore(
    watchCalm,
    () => !matchMedia(calm).matches,
    () => false,
  );
  const live = lively && !printing;

  useEffect(() => {
    // Synchronously, so that the page is finished before it is printed.
    const toPaper = () => flushSync(() => print(true));
    const fromPaper = () => print(false);
    addEventListener("beforeprint", toPaper);
    addEventListener("afterprint", fromPaper);
    return () => {
      removeEventListener("beforeprint", toPaper);
      removeEventListener("afterprint", fromPaper);
    };
  }, []);

  // Built only once the live markup is there for it to take hold of.
  useLayoutEffect(() => {
    if (!live) return;
    const film = play(root.current!, state.current);
    running.current = film;
    return () => {
      running.current = null;
      film.revert();
    };
  }, [live]);

  function toggle() {
    const paused = !state.current.paused;
    clock.pause(state.current, paused);
    hold(paused);
    gsap.to(glyph.current, {
      attr: { d: paused ? playGlyph : pauseGlyph },
      duration: time.quick,
      ease: "power2.out",
      overwrite: true,
    });
    running.current?.sync();
  }

  return (
    <section
      ref={root}
      id="workflow"
      className="block workflow"
      data-live={live ? "" : undefined}
    >
      <div className="row">
        <h2>{copy.heading}</h2>
        <button
          type="button"
          className="wf-toggle"
          onClick={toggle}
          aria-label={held ? copy.resume : copy.pause}
        >
          <svg viewBox="0 0 20 20" width="19" height="19" aria-hidden>
            {/* GSAP owns the shape from here: React must not rewrite it. */}
            <path ref={glyph} fill="currentColor" d={pauseGlyph} />
          </svg>
        </button>
      </div>
      <p className="sr">{copy.description}</p>
      <Scene live={live} />
    </section>
  );
}
