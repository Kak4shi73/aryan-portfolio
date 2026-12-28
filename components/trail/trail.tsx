"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { site } from "../../content/site";
import {
  calm,
  gsap,
  lively,
  ScrollTrigger,
  settle,
  useGSAP,
} from "../../lib/motion";
import { Monogram, Pad, Cat, Birds, Mushroom } from "./art";
import { type Mode, newRun, jump, lift, step } from "./game";
import "./trail.css";

// The same points in the same order, so that one can turn into the other.
const bars =
  "M6.5 4.5L7.5 4.5L7.5 15.5L6.5 15.5ZM12.5 4.5L13.5 4.5L13.5 15.5L12.5 15.5Z";
const arrow = "M6 4L10.5 7L10.5 13L6 16ZM10.5 7L15 10L15 10L10.5 13Z";

/** The orange dot jumps out of the signature and lands where it was. */
function hopDot(link: HTMLElement) {
  const dot = link.querySelector("[data-dot]")!;
  if (dot.getAnimations().length || matchMedia(calm).matches) return;
  dot.animate(
    [
      { translate: "0 0", easing: "cubic-bezier(0.3333, 0.6667, 0.6667, 1)" },
      {
        translate: "0 -9px",
        easing: "cubic-bezier(0.3333, 0, 0.6667, 0.3333)",
      },
      { translate: "0 0" },
    ],
    300,
  );
}

type Command = "action" | "pause" | "sound" | "exit";
const initial = {
  mode: "demo" as Mode,
  score: 0,
  best: 0,
  paused: false,
  sound: false,
  ready: false,
};

/** The whole first screen: a window onto the trail. The children stand in its sky. */
export function Trail({ children }: { children: ReactNode }) {
  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLButtonElement>(null);
  const controls = useRef<(command: Command) => void>(() => {});
  const icon = useRef<SVGPathElement>(null);
  const [state, setState] = useState(initial);
  useEffect(() => {
    const el = stage.current!;
    // The window is taller than the game. Keys belong to it only while the cat
    // itself is on the screen.
    const cat = el.querySelector(".player")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let inView = true,
      catInView = true;
    let run = newRun(),
      paused = reduce.matches,
      sound = false,
      best = 0,
      frame = 0,
      last = 0;
    let audio: AudioContext | undefined;
    try {
      best = Number(localStorage.getItem("trail-best")) || 0;
    } catch {}
    function sync() {
      setState({
        mode: run.mode,
        score: run.score,
        paused,
        sound,
        best,
        ready: true,
      });
    }
    function tone(from: number, to: number) {
      if (!sound || !audio) return;
      const osc = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      osc.type = "square";
      osc.frequency.setValueAtTime(from, now);
      osc.frequency.exponentialRampToValueAtTime(to, now + 0.1);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(now + 0.17);
    }
    function draw() {
      const set = (name: string, value: number) =>
        el.style.setProperty(name, String(Math.round(value)));
      set("--scroll", -run.distance % 480);
      set("--wind", (-run.elapsed * 4) % 480);
      set("--drift", (-run.elapsed * 7 - 210) % 480);
      set("--flock", Math.sin(run.elapsed * 0.28) * 24);
      set("--obstacle", run.x);
      set("--spacing", run.spacing);
      set("--lift", lift(run));
      el.dataset.stride = run.air
        ? "air"
        : Math.floor(run.elapsed * 9) % 2
          ? "out"
          : "in";
    }
    function tick(time: number) {
      let dt = last ? Math.min(0.06, (time - last) / 1000) : 0;
      last = time;
      const score = run.score;
      while (dt > 0) {
        const sub = Math.min(dt, 1 / 120);
        step(run, sub);
        dt -= sub;
      }
      draw();
      if (run.mode === "over") {
        tone(240, 70);
        sync();
        return;
      }
      if (run.mode === "playing" && score !== run.score) {
        tone(740, 1060);
        if (run.score > best) {
          best = run.score;
          try {
            localStorage.setItem("trail-best", String(best));
          } catch {}
        }
        sync();
      }
      frame = requestAnimationFrame(tick);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      last = 0;
      draw();
      sync();
      if (inView && !paused && !document.hidden && run.mode !== "over")
        frame = requestAnimationFrame(tick);
    }
    function command(key: Command) {
      if (key === "sound") {
        sound = !sound;
        if (sound) {
          audio ??= new AudioContext();
          void audio.resume();
          tone(420, 730);
        }
        sync();
        return;
      }
      if (key === "exit") {
        run = newRun();
        paused = reduce.matches;
      }
      if (key === "pause") paused = !paused;
      if (key === "action") {
        if (run.mode !== "playing")
          run = {
            ...newRun("playing"),
            distance: run.distance,
            elapsed: run.elapsed,
          };
        paused = false;
        if (jump(run)) tone(360, 720);
        // In a short window the trail can be below the fold when Play is pressed.
        if (!catInView) el.scrollIntoView({ block: "end" });
      }
      refresh();
    }
    controls.current = command;
    function keys(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.defaultPrevented
      )
        return;
      if (event.key === "Escape" && run.mode !== "demo") {
        command("exit");
        return;
      }
      if (!catInView) return;
      if (event.code !== "Space" && event.code !== "ArrowUp") return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("button,a,input,textarea,summary,[role=slider]") &&
        event.target !== el
      )
        return;
      event.preventDefault();
      if (!event.repeat) command("action");
    }
    function motion() {
      paused = reduce.matches;
      refresh();
    }
    function visibility() {
      if (document.hidden && run.mode === "playing") paused = true;
      refresh();
    }
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries)
        if (target === el) inView = isIntersecting;
        else catInView = isIntersecting;
      if (!catInView && run.mode === "playing") paused = true;
      refresh();
    });
    observer.observe(el);
    observer.observe(cat);
    document.addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", visibility);
    reduce.addEventListener("change", motion);
    refresh();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      void audio?.close();
      document.removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", visibility);
      reduce.removeEventListener("change", motion);
    };
  }, []);
  const { mode, score, best, paused, sound, ready } = state;
  const label =
    mode === "demo" ? site.play : mode === "over" ? site.retry : site.jump;
  useGSAP(
    () => {
      if (!icon.current) return;
      gsap.to(icon.current, {
        attr: { d: paused ? arrow : bars },
        duration: matchMedia(calm).matches ? 0 : 0.4,
        ease: settle,
        overwrite: true,
      });
    },
    { dependencies: [paused, mode === "over"] },
  );
  // The sun sets as you walk away, and rises again on the way back up.
  useGSAP(
    () => {
      const el = hero.current!;
      const media = gsap.matchMedia();
      // Where hero.css moves the sun to the glass's side, it has further to go.
      media.add({ lively, beside: "(min-width: 900px)" }, (context) => {
        const { lively: moving, beside } = context.conditions!;
        if (!moving) return;
        // Only the disc sinks. Its stripes stay as the horizon, and the edge of
        // the drawing swallows it, so it never comes down over the peaks.
        const disc = el.querySelector(".dawn .sun path")!;
        const glow = el.querySelector(".afterglow")!;
        gsap
          .timeline({
            scrollTrigger: {
              trigger: el,
              start: 0,
              end: () => "+=" + Math.round(el.offsetHeight * 0.45),
              scrub: true,
            },
          })
          // In the drawing's own units: one is a pixel of the art.
          .fromTo(
            disc,
            { y: 0 },
            { y: beside ? 22 : 14, ease: "none", duration: 1 },
            0,
          )
          .fromTo(
            glow,
            { opacity: 0 },
            { opacity: 0.9, ease: "none", duration: 1 },
            0,
          );
        // The disclosure changes the window's height on every frame it moves.
        let height = el.offsetHeight;
        let wait = 0;
        const resize = new ResizeObserver(() => {
          if (el.offsetHeight === height) return;
          height = el.offsetHeight;
          window.clearTimeout(wait);
          wait = window.setTimeout(() => ScrollTrigger.refresh(), 200);
        });
        resize.observe(el);
        return () => {
          resize.disconnect();
          window.clearTimeout(wait);
        };
      });
    },
    { scope: hero },
  );
  const digits = [...String(score).padStart(2, "0")];
  const before = String(Math.max(0, score - 1)).padStart(2, "0");
  function action() {
    controls.current("action");
    stage.current?.focus({ preventScroll: true });
  }
  return (
    <header className="hero" ref={hero}>
      <nav aria-label={site.nav}>
        <a
          href="#top"
          aria-label={site.home}
          className="logo chip"
          data-glass=""
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") hopDot(event.currentTarget);
          }}
          onFocus={(event) => {
            if (event.currentTarget.matches(":focus-visible"))
              hopDot(event.currentTarget);
          }}
        >
          <Monogram />
        </a>
        <div className="controls chip" data-glass="" hidden={!ready}>
          {mode !== "demo" && (
            <button
              className="leave"
              onClick={() => {
                controls.current("exit");
                // This button is about to go: keep the keyboard's place.
                stage.current?.focus({ preventScroll: true });
              }}
              aria-label={site.exit}
              title={site.exit}
            >
              <svg viewBox="0 0 20 20">
                <path d="M5 5l10 10M5 15 15 5" />
              </svg>
            </button>
          )}
          {mode !== "over" && (
            <button
              onClick={() => controls.current("pause")}
              title={paused ? site.resume : site.pause}
              aria-label={paused ? site.resume : site.pause}
            >
              <svg viewBox="0 0 20 20" className="switch">
                <path ref={icon} d={bars} />
              </svg>
            </button>
          )}
          <button
            onClick={() => controls.current("sound")}
            aria-label={sound ? site.sound : site.muted}
            title={sound ? site.sound : site.muted}
          >
            <svg viewBox="0 0 20 20" data-sound={sound ? "on" : "off"}>
              <path d="M2 8h3l4-4v12l-4-4H2z" />
              <path
                className="waves"
                pathLength="1"
                d="M12 7q3 3 0 6m3-9q6 6 0 12"
              />
              <path className="cross" pathLength="1" d="M13 8l4 4m0-4-4 4" />
            </svg>
          </button>
          <button className="play" onClick={action}>
            <Pad />
            {label}
          </button>
        </div>
      </nav>
      <button
        className="stage"
        ref={stage}
        aria-label={ready ? site.game + " — " + label : site.scene}
        aria-describedby="instructions"
        disabled={!ready}
        onClick={action}
      >
        <span className="sky" aria-hidden="true">
          <span className="afterglow" />
          <span className="clouds high" />
          <Birds />
        </span>
        <span className="land" aria-hidden="true">
          <span className="clouds" />
          <span className="mountains" />
          <span className="ground" />
        </span>
        <span className="player">
          <Cat />
          <Mushroom />
          <Mushroom />
        </span>
        <span className="status">
          {mode === "playing" && !score && (
            <span className="hint">{site.hint}</span>
          )}
          {mode !== "demo" && (
            <span className="score">
              {site.score}{" "}
              {digits.map((digit, i) => (
                // A new key only for the digit that changed, so only it hops.
                <span
                  key={i + digit}
                  className="digit"
                  data-new={digit !== before[i] || undefined}
                >
                  {digit}
                </span>
              ))}{" "}
              · {site.best} {String(best).padStart(2, "0")}
            </span>
          )}
          {mode === "over" && (
            <span className="result" role="status">
              {site.over} · {site.retry}{" "}
              <span className="again" aria-hidden="true">
                ↻
              </span>
            </span>
          )}
        </span>
      </button>
      <div className="hero-body">{children}</div>
      <span id="instructions" className="sr">
        {site.help}
      </span>
    </header>
  );
}
