"use client";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { portfolio } from "../../content/portfolio";
import {
  board,
  families,
  iconPath,
  isPicture,
  members,
  tools,
  type Family,
  type Tool,
} from "../../content/tools";
import { calm } from "../../lib/motion";
import { familyScene, Player, scenes } from "./scenes";
import { Board } from "./tools-engine";
import { isMuted, onMuted, setMuted, Voice } from "./tools-sound";
import "./tools.css";
import "./scenes/scenes.css";

/** Where a cap sits, in key units: [column, row, width]. */
type Place = [number, number, number];
type Cap = {
  tool: Tool;
  family: Family;
  wide: Place;
  narrow: Place;
  /** The physical key that presses it. */
  code: string;
};

const family = (tool: Tool) =>
  (Object.keys(members) as Family[]).find((name) =>
    members[name].includes(tool),
  )!;

/** Rows of [tool, width]; a row's columns are the running total. */
function place(rows: [Tool, number][][]) {
  const at = new Map<Tool, Place>();
  rows.forEach((row, y) => {
    let x = 0;
    for (const [tool, width] of row) {
      at.set(tool, [x, y, width]);
      x += width;
    }
  });
  return at;
}

const wideRows: [Tool, number][][] = [
  [
    ["typescript", 1.5],
    ["javascript", 1],
    ["html5", 1],
    ["css", 1],
    ["react", 1],
    ["nextdotjs", 1],
    ["tailwindcss", 1],
    ["radixui", 1],
    ["shadcnui", 1.5],
  ],
  [
    ["nodedotjs", 1.75],
    ["python", 1],
    ["postgresql", 1],
    ["supabase", 1],
    ["clerk", 1],
    ["dodopayments", 1.25],
    ["git", 1],
    ["github", 2],
  ],
  [
    ["gsap", 2.25],
    ["motion", 1],
    ["remotion", 1],
    ["webgl", 1.25],
    ["playwright", 1],
    ["vitest", 1.25],
    ["vercel", 2.25],
  ],
  [
    ["opencode", 1.25],
    ["codex", 1],
    ["openai", 1],
    ["claudecode", 2.75],
    ["claude", 1],
    ["t3", 1],
    ["deepseek", 1],
    ["hermesagent", 1],
  ],
];
const narrowRows: [Tool, number][][] = [
  [
    ["typescript", 1],
    ["javascript", 1],
    ["html5", 1],
    ["css", 1],
    ["react", 1],
    ["nextdotjs", 1],
  ],
  [
    ["tailwindcss", 1.75],
    ["radixui", 2],
    ["shadcnui", 2.25],
  ],
  [
    ["nodedotjs", 1],
    ["python", 1],
    ["postgresql", 1],
    ["supabase", 1],
    ["clerk", 1],
    ["dodopayments", 1],
  ],
  [
    ["gsap", 2.25],
    ["motion", 1],
    ["remotion", 1],
    ["webgl", 1.75],
  ],
  [
    ["git", 1],
    ["github", 1.5],
    ["playwright", 1],
    ["vitest", 1],
    ["vercel", 1.5],
  ],
  [
    ["opencode", 1],
    ["codex", 1],
    ["openai", 1],
    ["claudecode", 2],
    ["claude", 1],
  ],
  [
    ["t3", 1.75],
    ["deepseek", 1.75],
    ["hermesagent", 2.5],
  ],
];
const codes = ["123456789", "QWERTYUI", "ASDFGHJ", "ZXCVBNM,"].map((row) =>
  [...row].map((c) =>
    c === "," ? "Comma" : /\d/.test(c) ? `Digit${c}` : `Key${c}`,
  ),
);
const wide = place(wideRows);
const narrow = place(narrowRows);
/** In reading order on a wide screen, which is also the tab order. */
const caps: Cap[] = wideRows.flatMap((row, y) =>
  row.map(([tool], x) => ({
    tool,
    family: family(tool),
    wide: wide.get(tool)!,
    narrow: narrow.get(tool)!,
    code: codes[y][x],
  })),
);
const indexOf = (tool: Tool) => caps.findIndex((cap) => cap.tool === tool);
const byCode = new Map(caps.map((cap, index) => [cap.code, index]));
const legend = (code: string) =>
  code === "Comma" ? "," : code.replace(/Key|Digit/, "");
const roster = (name: Family) =>
  members[name].map((tool) => tools[tool][0]).join(", ");
const FIRST: Tool = "react";
/** One notch of the knob, in degrees. */
const NOTCH = 30;

export function Tools() {
  const [chosen, choose] = useState<Tool>(FIRST);
  const [lit, highlight] = useState<Family | null>(null);
  const [stop, setStop] = useState(() => indexOf(FIRST));
  const root = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof wire> | null>(null);
  // The server cannot know the choice, so it draws the switch as on.
  const muted = useSyncExternalStore(onMuted, isMuted, () => false);

  useEffect(() => {
    api.current = wire(root.current!, (tool) => {
      choose(tool);
      setStop(indexOf(tool));
      highlight(null);
    });
    return () => {
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  function arrows(event: ReactKeyboardEvent<HTMLDivElement>) {
    const from = (event.target as HTMLElement).closest<HTMLElement>(".key");
    if (!from || !api.current?.keyboardFocus()) return;
    const to = api.current.neighbour(from, event.key);
    if (!to) return;
    event.preventDefault();
    to.focus();
  }

  return (
    <section className="block tools" id="stack" aria-labelledby="stack-heading">
      <h2 id="stack-heading">{portfolio.tools}</h2>
      <p className="tools-hint" id="stack-hint">
        {portfolio.toolsHint}
      </p>
      <div
        ref={root}
        className="toolbox"
        data-lit={lit ?? undefined}
        onKeyDown={(event) => {
          // A held Enter would click, and sound, over and over.
          if (event.key === "Enter" && event.repeat) event.preventDefault();
        }}
      >
        <div
          className="case"
          onPointerLeave={(event) => api.current?.away(event)}
        >
          <div className="deck">
            <div
              className="screen"
              data-family={family(FIRST)}
              data-tool={FIRST}
            >
              <p className="screen-top" aria-hidden>
                <span className="screen-family">{families[family(FIRST)]}</span>
                <span className="screen-hint">{board.hint}</span>
              </p>
              <p className="screen-name">{tools[FIRST][0]}</p>
              <div className="screen-lines">
                <p className="explain">
                  <span className="typed">{tools[FIRST][1]}</span>
                  <span className="caret" aria-hidden />
                  <span className="untyped" />
                </p>
                {/* Holds room for the longest line, so nothing below moves. */}
                {Object.values(tools).map(([name, text]) => (
                  <span key={name} className="room" data-text={text} />
                ))}
                {(Object.keys(families) as Family[]).map((name) => (
                  <span
                    key={name}
                    className="room"
                    data-wide
                    data-text={roster(name)}
                  />
                ))}
              </div>
              {/* The pressed key's mark, large. */}
              <span className="glyph" aria-hidden>
                <span
                  className={isPicture(FIRST) ? "picture" : "mark"}
                  data-tool={FIRST}
                  style={
                    { "--icon": `url(${iconPath(FIRST)})` } as CSSProperties
                  }
                />
              </span>
              {/* Where the tool is shown at work: an illustration only. */}
              <div className="screen-stage" aria-hidden />
              <span className="sr said" aria-live="polite" aria-atomic />
              <button
                type="button"
                className="mute"
                aria-label={board.sound}
                title={board.sound}
                aria-pressed={!muted}
                onClick={() => api.current?.quiet(!muted)}
              >
                <svg viewBox="0 0 20 20" aria-hidden>
                  <path className="horn" d="M3 7.5h2.5L10 4v12l-4.5-3.5H3z" />
                  <path
                    d={
                      muted
                        ? "m13 7.75 4.5 4.5m0-4.5-4.5 4.5"
                        : "M12.75 7.5a3.6 3.6 0 0 1 0 5m2.25-7.25a6.8 6.8 0 0 1 0 9.5"
                    }
                  />
                </svg>
              </button>
            </div>
            <button
              type="button"
              className="dial"
              aria-label={board.dial}
              onClick={(event) => api.current?.turn(event.detail)}
              aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
              onPointerDown={(event) => api.current?.grab(event)}
              onKeyDown={(event) => api.current?.nudge(event)}
            >
              <span className="knob" aria-hidden>
                <span />
              </span>
            </button>
          </div>
          <div
            className="plate"
            role="toolbar"
            aria-label={board.label}
            aria-describedby="stack-hint"
            onKeyDown={arrows}
          >
            {caps.map((cap, index) => (
              <button
                type="button"
                key={cap.tool}
                className="key"
                data-tool={cap.tool}
                data-family={cap.family}
                data-code={cap.code}
                aria-label={tools[cap.tool][0]}
                aria-pressed={chosen === cap.tool}
                tabIndex={stop === index ? 0 : -1}
                style={
                  {
                    "--x": cap.wide[0],
                    "--y": cap.wide[1],
                    "--w": cap.wide[2],
                    "--nx": cap.narrow[0],
                    "--ny": cap.narrow[1],
                    "--nw": cap.narrow[2],
                  } as CSSProperties
                }
                onFocus={(event) => {
                  setStop(index);
                  api.current?.focus(index, event.currentTarget);
                }}
                onBlur={() => api.current?.blur(index)}
                onPointerEnter={(event) => api.current?.enter(index, event)}
                onPointerLeave={() => api.current?.leave(index)}
                onPointerDown={(event) => api.current?.down(index, event)}
                onClick={(event) => api.current?.click(index, event.detail)}
              >
                {/* From the bottom up: the socket in the plate, the cap's
                    shadow, the light under it, then the cap in its slot. */}
                <span className="well" aria-hidden />
                <span className="shade" aria-hidden />
                <span className="glow" aria-hidden />
                <span className="slot" aria-hidden>
                  <span className="cap">
                    <span className="top">
                      <span
                        className={isPicture(cap.tool) ? "picture" : "mark"}
                        style={
                          {
                            "--icon": `url(${iconPath(cap.tool)})`,
                          } as CSSProperties
                        }
                      />
                      <span className="legend">{legend(cap.code)}</span>
                      <span className="dim" />
                    </span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="families" role="group" aria-label={board.families}>
          {(Object.keys(families) as Family[]).map((name) => (
            <button
              type="button"
              key={name}
              data-family={name}
              aria-pressed={lit === name}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") api.current?.family(name);
              }}
              onPointerLeave={() => api.current?.family(null)}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible"))
                  api.current?.family(name);
              }}
              onBlur={() => api.current?.family(null)}
              onClick={() => {
                const next = lit === name ? null : name;
                highlight(next);
                api.current?.pin(next);
              }}
            >
              <span className="swatch" aria-hidden />
              {families[name]}
            </button>
          ))}
        </div>
        <dl className="roster">
          {(Object.keys(families) as Family[]).map((name) => (
            <div key={name}>
              <dt>{families[name]}</dt>
              <dd>{roster(name)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Joins the markup to the springs and the sound: pointers, typing, the wave,
    idle play. Only what a person does is heard. */
function wire(root: HTMLDivElement, choose: (tool: Tool) => void) {
  const $ = <T extends Element = HTMLElement>(selector: string) =>
    root.querySelector<T & HTMLElement>(selector)!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>(".key")];
  const screen = $(".screen");
  const title = $(".screen-name");
  const badge = $(".screen-family");
  const said = $(".said");
  const glyph = $(".glyph > span");
  const dial = $(".dial");
  const engine = new Board(
    buttons.map((button) => ({
      cap: button.querySelector<HTMLElement>(".cap")!,
      glow: button.querySelector<HTMLElement>(".glow")!,
      shade: button.querySelector<HTMLElement>(".shade")!,
      dim: button.querySelector<HTMLElement>(".dim")!,
    })),
    $(".typed"),
    $(".untyped"),
    $(".knob"),
  );
  const voice = new Voice();
  const still = matchMedia(calm);
  engine.still = still.matches;
  const stage = $(".screen-stage");
  const player = new Player(
    stage,
    () => {
      const mark = glyph.parentElement!;
      return {
        x: mark.offsetLeft + mark.offsetWidth / 2 - stage.offsetLeft,
        y: mark.offsetTop + mark.offsetHeight / 2 - stage.offsetTop,
        size: mark.offsetWidth,
      };
    },
    () => engine.resume(),
  );
  player.still = still.matches;
  engine.screen = (elapsed) => player.step(elapsed);

  /** The visitor's choice, and the key the screen is showing just now. */
  let selected = indexOf(FIRST);
  let on = selected;
  let pinned: Family | null = null;
  let shown = "";
  let visible = false;
  let waved = false;
  let typedFocus = false;
  let quietUntil = 0;
  let idle = 0;
  let playedAt = performance.now();
  /** Notches the knob has been turned from where it started. */
  let notch = 0;
  let dragged = false;
  /** Wheel travel not yet spent on a notch, and when it last moved or stepped. */
  let scrolled = 0;
  let wheeledAt = 0;
  let steppedAt = 0;
  let pageScrolledAt = -Infinity;
  /** Every finger or button still down, so that two thumbs can overlap. */
  type Press = { index: number; wait: number };
  const presses = new Map<number, Press>();
  /** Keys whose press was heard, for the click that follows it. */
  const heard = new Set<number>();
  /** Presses heard whose release is still to come, and when they were. */
  const sounding = new Map<number, number>();

  function draw(tool: Tool | null, at: "once" | "typed") {
    screen.toggleAttribute("data-family-view", !tool);
    if (!tool) return;
    screen.dataset.tool = tool;
    glyph.className = isPicture(tool) ? "picture" : "mark";
    glyph.dataset.tool = tool;
    glyph.style.setProperty("--icon", `url(${iconPath(tool)})`);
    // The name arrives with its scene.
    if (at === "typed" && !still.matches)
      title.animate(
        { opacity: [0.2, 1], translate: ["0 5px", "0 0"] },
        { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    if (at === "typed" && !still.matches)
      glyph.animate(
        { opacity: [0, 1], scale: [0.82, 1] },
        { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
  }
  function show(name: string, text: string, of: Family, at: "once" | "typed") {
    if (shown === name) return;
    shown = name;
    screen.dataset.family = of;
    badge.textContent = families[of];
    title.textContent = name;
    engine.type(text, at);
  }
  const showKey = (index: number, at: "once" | "typed" = "typed") => {
    const { tool, family } = caps[index];
    on = index;
    if (shown !== tools[tool][0]) draw(tool, at);
    show(tools[tool][0], tools[tool][1], family, at);
    player.show(tool, () => scenes[tool]);
  };
  const showFamily = (name: Family) => {
    draw(null, "once");
    delete screen.dataset.tool;
    show(families[name], roster(name), name, "typed");
    player.show(name, () =>
      familyScene(
        members[name].map((tool) => ({
          name: tools[tool][0],
          src: iconPath(tool),
          picture: isPicture(tool),
        })),
      ),
    );
  };
  const back = () => (pinned ? showFamily(pinned) : showKey(selected));
  const busy = (ms: number) => {
    quietUntil = Math.max(quietUntil, performance.now() + ms);
  };

  /** The plate gives a little: the keys beside a press barely stir. */
  function ripple(from: number, force = 1) {
    const origin = centre(buttons[from]);
    const unit = buttons[from].offsetHeight;
    buttons.forEach((button, index) => {
      if (index === from) return;
      const at = centre(button);
      const far = Math.hypot(at.x - origin.x, at.y - origin.y) / unit;
      const near = 1 - far / 2.4;
      if (near > 0)
        engine.knock(index, 45 * near * force, 0.3 * near, far * 45);
    });
  }
  function centre(button: HTMLElement) {
    return {
      x: button.offsetLeft + button.offsetWidth / 2,
      y: button.offsetTop + button.offsetHeight / 2,
    };
  }

  function select(index: number, announce: boolean) {
    selected = index;
    const { tool } = caps[index];
    choose(tool);
    // A key pressed lights the whole board again.
    pinned = null;
    engine.releaseAll("chip");
    delete root.dataset.peek;
    shown = "";
    showKey(index);
    if (announce) said.textContent = `${tools[tool][0]}. ${tools[tool][1]}`;
    ripple(index);
    busy(9000);
  }

  function wave() {
    const plate = $(".plate");
    const span = plate.offsetWidth + plate.offsetHeight;
    buttons.forEach((button, index) => {
      const at = centre(button);
      engine.knock(index, 320, 0.95, ((at.x + at.y) / span) * 750);
    });
  }

  /** Left alone, the board types for itself, once a scene has been seen. */
  function play() {
    if (
      !visible ||
      !player.done() ||
      performance.now() - playedAt < 4600 ||
      document.hidden ||
      still.matches ||
      pinned ||
      performance.now() < quietUntil ||
      root.matches(":focus-within") ||
      $(".case").matches(":hover")
    )
      return;
    let next = Math.floor(Math.random() * (caps.length - 1));
    if (next >= on) next++;
    engine.tap(next);
    ripple(next, 0.5);
    shown = "";
    showKey(next);
    playedAt = performance.now();
  }

  /** A wide cap is a bigger piece of plastic: deeper, a little fuller. */
  function timbre(index: number) {
    const { offsetWidth, offsetHeight } = buttons[index];
    const extra = Math.max(0, offsetWidth / offsetHeight - 1);
    return {
      pitch: Math.max(0.86, 1 - 0.09 * extra),
      level: 1 + 0.05 * extra,
    };
  }
  function strikeDown(index: number) {
    if (!voice.play("down", timbre(index))) return false;
    sounding.set(index, performance.now());
    return true;
  }
  /** The release, never so soon that it merges with its own press. */
  function strikeUp(index: number) {
    const since = sounding.get(index);
    if (since === undefined) return;
    sounding.delete(index);
    const wait = Math.max(0, 60 - (performance.now() - since)) / 1000;
    voice.play("up", timbre(index), wait);
  }
  function stroke(index: number) {
    if (strikeDown(index)) strikeUp(index);
  }
  /** A press that was waiting to see whether it is a scroll. */
  function sound(press: Press) {
    if (!press.wait) return;
    clearTimeout(press.wait);
    press.wait = 0;
    if (strikeDown(press.index)) heard.add(press.index);
  }

  function lift(event: PointerEvent) {
    const press = presses.get(event.pointerId);
    if (!press) return;
    presses.delete(event.pointerId);
    // A touch that turned into a scroll was never a press.
    if (event.type === "pointerup") {
      sound(press);
      strikeUp(press.index);
    } else {
      clearTimeout(press.wait);
      sounding.delete(press.index);
    }
    engine.release(press.index, "press");
  }

  function typing(event: KeyboardEvent) {
    if (
      !visible ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.defaultPrevented ||
      event.isComposing
    )
      return;
    const target = event.target as Element;
    // Never take keys from a field or from the mountain game.
    if (target.closest?.("input, textarea, select, [contenteditable], header"))
      return;
    const index = byCode.get(event.code);
    if (index === undefined) return;
    engine.hold(index, "typed");
    strikeDown(index);
    select(index, false);
  }
  function typed(event: KeyboardEvent) {
    const index = byCode.get(event.code);
    if (index === undefined) return;
    engine.release(index, "typed");
    strikeUp(index);
  }
  /** Someone walks on the caps: each gives a little under his weight. */
  function step(event: Event) {
    const { tool, weight } = (event as CustomEvent).detail;
    const index = indexOf(tool);
    if (index >= 0) engine.knock(index, 210 * weight, 0);
  }
  function forget() {
    presses.forEach((press) => clearTimeout(press.wait));
    presses.clear();
  }
  function drop() {
    forget();
    engine.releaseAll("press");
    engine.releaseAll("typed");
    sounding.clear();
  }
  function motion() {
    engine.still = player.still = still.matches;
    engine.rest();
    player.rebuild();
    engine.resume();
  }
  /* A scene is built to its stage: a new width needs a fresh one. */
  let wide = stage.offsetWidth;
  const size = new ResizeObserver(() => {
    if (stage.offsetWidth === wide) return;
    wide = stage.offsetWidth;
    player.rebuild();
  });
  /* The scene runs only while the screen can be seen. */
  const view = new IntersectionObserver(([entry]) => {
    player.visible = entry.isIntersecting;
    if (entry.isIntersecting) engine.resume();
  });

  const watch = new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.35;
      root.toggleAttribute("data-live", visible);
      if (!entry.isIntersecting) {
        engine.rest();
        engine.resume();
      }
      // The wave waits until most of the board is there to be seen.
      else if (entry.intersectionRatio >= 0.6 && !waved) {
        waved = true;
        busy(3500);
        wave();
      }
    },
    { threshold: [0, 0.35, 0.6] },
  );
  /* The wheel turns the knob, but a page being scrolled past it stays a page
     being scrolled. */
  function wheel(event: WheelEvent) {
    const now = performance.now();
    if (event.ctrlKey) return;
    if (now - pageScrolledAt < 250) {
      pageScrolledAt = now;
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (now - wheeledAt > 200) scrolled = 0;
    wheeledAt = now;
    const delta = event.deltaY || event.deltaX;
    scrolled += delta * (event.deltaMode ? 16 : 1);
    if (Math.abs(scrolled) < 30 || now - steppedAt < 70) return;
    steppedAt = now;
    twist(Math.sign(scrolled));
    scrolled = 0;
  }
  function pageWheel() {
    pageScrolledAt = performance.now();
  }

  player.show(FIRST, () => scenes[FIRST]);
  size.observe(stage);
  view.observe(screen);
  watch.observe($(".plate"));
  idle = window.setInterval(play, 1000);
  document.addEventListener("keydown", typing);
  document.addEventListener("keyup", typed);
  document.addEventListener("guide:step", step);
  addEventListener("pointerup", lift);
  addEventListener("pointercancel", lift);
  addEventListener("blur", drop);
  still.addEventListener("change", motion);
  dial.addEventListener("wheel", wheel, { passive: false });
  addEventListener("wheel", pageWheel, { passive: true });
  root.dataset.ready = "";

  return {
    keyboardFocus: () => typedFocus,
    focus(index: number, button: HTMLElement) {
      typedFocus = button.matches(":focus-visible");
      if (!typedFocus) return;
      engine.hold(index, "focus");
      shown = "";
      showKey(index, "once");
      busy(6000);
    },
    blur(index: number) {
      engine.release(index, "focus");
    },
    enter(index: number, event: ReactPointerEvent) {
      if (event.pointerType !== "mouse") return;
      engine.hold(index, "hover");
      showKey(index);
    },
    leave(index: number) {
      engine.release(index, "hover");
      engine.release(index, "press");
      for (const press of presses.values())
        if (press.index === index && !press.wait) strikeUp(index);
    },
    away(event: ReactPointerEvent) {
      busy(3000);
      if (event.pointerType === "mouse") back();
    },
    down(index: number, event: ReactPointerEvent) {
      if (event.button !== 0) return;
      typedFocus = false;
      engine.hold(index, "press");
      heard.delete(index);
      const press: Press = { index, wait: 0 };
      presses.set(event.pointerId, press);
      // A finger may only be starting a scroll: give it a moment to say.
      if (event.pointerType === "touch")
        press.wait = window.setTimeout(() => sound(press), 60);
      else if (strikeDown(index)) heard.add(index);
      busy(6000);
    },
    click(index: number, detail: number) {
      // Enter and Space arrive without a pointer: give them the whole stroke.
      if (detail === 0) engine.tap(index);
      // Also the first tap on a phone, before which there was no sound to make.
      if (detail === 0 || !heard.has(index)) stroke(index);
      heard.delete(index);
      select(index, true);
    },
    family(name: Family | null) {
      if (!name) {
        delete root.dataset.peek;
        back();
        return;
      }
      root.dataset.peek = name;
      showFamily(name);
    },
    pin(name: Family | null) {
      // The small swatches click too, lighter than a full key.
      voice.play("down", { pitch: 1.2, level: 0.55 });
      voice.play("up", { pitch: 1.2, level: 0.55 }, 0.06);
      pinned = name;
      engine.releaseAll("chip");
      delete root.dataset.peek;
      shown = "";
      if (name) {
        caps.forEach((cap, index) => {
          if (cap.family === name) engine.hold(index, "chip");
        });
        showFamily(name);
        said.textContent = `${families[name]}. ${roster(name)}`;
      } else showKey(selected);
    },
    turn(detail: number) {
      // A drag ends in a click that must not count as one more step.
      if (dragged && detail !== 0) return;
      twist(1);
    },
    nudge(event: ReactKeyboardEvent) {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[
        event.key
      ];
      if (!by || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      twist(by);
    },
    quiet(value: boolean) {
      setMuted(value);
      if (value) return;
      // Turned on: let it be heard.
      voice.play("down");
      voice.play("up", {}, 0.07);
    },
    grab(event: ReactPointerEvent<HTMLButtonElement>) {
      const box = dial.getBoundingClientRect();
      const at = (e: { clientX: number; clientY: number }) =>
        (Math.atan2(
          e.clientY - box.top - box.height / 2,
          e.clientX - box.left - box.width / 2,
        ) *
          180) /
        Math.PI;
      let previous = at(event);
      /** How far the finger is past the notch the knob sits in. */
      let past = 0;
      dragged = false;
      voice.wake();
      dial.setPointerCapture(event.pointerId);
      const move = (e: PointerEvent) => {
        const now = at(e);
        past += ((now - previous + 540) % 360) - 180;
        previous = now;
        // A little over half way, so it cannot chatter on the boundary.
        while (Math.abs(past) >= NOTCH * 0.58) {
          const by = Math.sign(past);
          past -= by * NOTCH;
          dragged = true;
          twist(by);
        }
        // It gives a little under the finger before it lets go.
        engine.turn(notch * NOTCH + (still.matches ? 0 : past * 0.3));
      };
      const end = () => {
        engine.turn(notch * NOTCH);
        dial.removeEventListener("pointermove", move);
        dial.removeEventListener("lostpointercapture", end);
      };
      dial.addEventListener("pointermove", move);
      dial.addEventListener("lostpointercapture", end);
    },
    neighbour(from: HTMLElement, key: string) {
      const index = buttons.indexOf(from as HTMLButtonElement);
      if (key === "Home") return buttons[0];
      if (key === "End") return buttons.at(-1);
      if (key === "ArrowLeft") return buttons[index - 1];
      if (key === "ArrowRight") return buttons[index + 1];
      if (key !== "ArrowUp" && key !== "ArrowDown") return;
      const here = centre(from);
      const sign = key === "ArrowUp" ? -1 : 1;
      let best: HTMLElement | undefined;
      let score = Infinity;
      for (const button of buttons) {
        const at = centre(button);
        const rise = (at.y - here.y) * sign;
        if (rise < from.offsetHeight / 2) continue;
        const cost = rise * 1000 + Math.abs(at.x - here.x);
        if (cost < score) [best, score] = [button, cost];
      }
      return best;
    },
    destroy() {
      watch.disconnect();
      view.disconnect();
      size.disconnect();
      engine.screen = null;
      player.destroy();
      clearInterval(idle);
      document.removeEventListener("keydown", typing);
      document.removeEventListener("keyup", typed);
      document.removeEventListener("guide:step", step);
      removeEventListener("pointerup", lift);
      removeEventListener("pointercancel", lift);
      removeEventListener("blur", drop);
      still.removeEventListener("change", motion);
      dial.removeEventListener("wheel", wheel);
      removeEventListener("wheel", pageWheel);
      forget();
      voice.close();
      engine.rest();
    },
  };

  /** One notch of the knob, and the technology that goes with it. */
  function twist(by: number) {
    notch += by;
    engine.turn(notch * NOTCH);
    voice.detent(by);
    const next = (on + by + caps.length) % caps.length;
    engine.tap(next);
    select(next, true);
  }
}
