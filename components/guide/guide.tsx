"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import type { LineId } from "../../content/guide";
import { outline } from "./cloud";
import type { Director, View } from "./director";
import "./guide.css";

const labels = {
  name: "Aryan, your guide",
  yes: "Yes",
  no: "No",
  mute: "Mute",
  unmute: "Unmute",
  skip: "Skip this line",
  hide: "Hide the guide",
  back: "Bring the guide back",
  call: "Ask for a tour",
};
type Lines = typeof import("../../content/guide").lines;

/** How long the hero has to itself before he walks in. */
const SETTLE = 1700;
const PHONE = "(max-width: 600px)";
const onPhone = (run: () => void) => {
  const media = matchMedia(PHONE);
  media.addEventListener("change", run);
  return () => media.removeEventListener("change", run);
};

function Words({ text }: { text: string }) {
  return text.split(/\s+/).map((word, i) => <span key={i}>{word} </span>);
}

/** Keeps a line on show while it leaves, so that nothing vanishes at once. */
function useLast(view: View | null) {
  const [last, setLast] = useState(view);
  if (view?.line && view.turn !== last?.turn) setLast(view);
  else if (view?.line && view.ask !== last?.ask) setLast(view);
  return last?.line ? last : null;
}

type SpeechProps = {
  view: View;
  text: string;
  open: boolean;
  director: Director;
};

/** A button pressed from the keyboard is about to go: keep the place near it. */
function keepPlace(event: MouseEvent, next: string) {
  if (event.detail) return;
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(next)?.focus({ preventScroll: true }),
  );
}

function Answers({ director }: { director: Director }) {
  const reply = (say: "yes" | "no") => (event: MouseEvent) => {
    director.tell(say);
    keepPlace(event, ".neel-skip");
  };
  return (
    <span className="neel-answers">
      <button type="button" onClick={reply("yes")}>
        {labels.yes}
      </button>
      <button type="button" onClick={reply("no")}>
        {labels.no}
      </button>
    </span>
  );
}

/** The widths his words are tried in, the flattest first. */
const WIDTHS = [380, 312, 236, 200];

/** The box of words in each shape, drawn in close round its lines. */
function shapesOf(box: HTMLElement) {
  const text = box.querySelector("p")!;
  const spans = [...text.querySelectorAll("span")];
  return WIDTHS.map((width) => {
    box.style.maxWidth = width + "px";
    text.style.width = "";
    const right = Math.max(
      ...spans.map((it) => it.offsetLeft + it.offsetWidth),
    );
    const wide = right - text.offsetLeft + 1 + "px";
    text.style.width = wide;
    return { width: box.offsetWidth, height: box.offsetHeight, wide };
  });
}

/** The cloud by his head. It is measured once, then holds its size. */
function Cloud({ view, text, open, director }: SpeechProps) {
  const root = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Once it is closing it stays as it is.
    if (!open) return;
    const el = root.current!;
    const box = inside.current!;
    const svg = el.querySelector("svg")!;
    function place() {
      const sizes = shapesOf(box);
      const at = director.cloud(sizes);
      if (!at) return;
      const { left, top, shape, head } = at;
      const { width, height, wide } = sizes[shape];
      box.style.maxWidth = WIDTHS[shape] + "px";
      box.querySelector("p")!.style.width = wide;
      const above = head.y > top + height;
      const inset = above ? 34 : 0;
      const x = Math.max(inset, Math.min(width - inset, head.x - left));
      const y = above
        ? height + 6
        : Math.max(20, Math.min(height - 20, head.y - top));
      el.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      el.style.setProperty("--from-x", (head.x - left).toFixed(1) + "px");
      el.style.setProperty("--from-y", (head.y - top).toFixed(1) + "px");
      const path = outline(width, height);
      svg.querySelectorAll("path").forEach((it) => it.setAttribute("d", path));
      // Two small puffs lead back to him.
      const gap = head.x - left - x;
      svg.querySelectorAll("ellipse").forEach((puff, i) => {
        const far = [0.34, 0.6][i];
        const r = [6.5, 3.8][i];
        puff.setAttribute("cx", (x + gap * far).toFixed(1));
        puff.setAttribute("cy", (y + (head.y - top - y) * far).toFixed(1));
        puff.setAttribute("rx", String(r));
        puff.setAttribute("ry", String(r * 0.86));
      });
    }
    place();
    director.words([...box.querySelectorAll<HTMLElement>("p span")]);
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [director, open]);
  return (
    <div className="neel-cloud" ref={root} data-open={open || undefined}>
      <div className="neel-puff">
        <svg aria-hidden>
          <path className="shade" />
          <path className="lit" />
          <ellipse />
          <ellipse />
        </svg>
        <div className="neel-said" ref={inside}>
          <p aria-hidden>
            <Words text={text} />
          </p>
          {view.ask && open && <Answers director={director} />}
        </div>
      </div>
    </div>
  );
}

/** The same words on a phone: two lines in a bar, moving up as he speaks. */
function Caption({ view, text, open, director }: SpeechProps) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (open)
      director.words([
        ...root.current!.querySelectorAll<HTMLElement>("p span"),
      ]);
  }, [director, open]);
  return (
    <div className="neel-caption" ref={root}>
      <div className="neel-window" data-ask={view.ask || undefined}>
        <p aria-hidden data-lines>
          <Words text={text} />
        </p>
      </div>
      {view.ask && <Answers director={director} />}
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function Guide() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLButtonElement>(null);
  const [director, setDirector] = useState<Director | null>(null);
  const [lines, setLines] = useState<Lines | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [ready, setReady] = useState(false);
  /** Counts the times the browser has taken his picture away. */
  const [lost, setLost] = useState(0);
  const phone = useSyncExternalStore(
    onPhone,
    () => matchMedia(PHONE).matches,
    () => false,
  );

  // Nothing of him is asked for until the page has had its own first moments.
  useEffect(() => {
    let timer = 0;
    const idle = () => {
      timer = window.setTimeout(() => {
        if ("requestIdleCallback" in window)
          requestIdleCallback(() => setReady(true), { timeout: 2000 });
        else setReady(true);
      }, SETTLE);
    };
    if (document.readyState === "complete") idle();
    else addEventListener("load", idle, { once: true });
    return () => {
      clearTimeout(timer);
      removeEventListener("load", idle);
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let gone = false;
    let made: Director | null = null;
    // Phones do this to pages in the background. He starts again on a new canvas,
    // or he would go on talking unseen.
    const on = canvas.current!;
    const again = () => {
      setView(null);
      setDirector(null);
      setLost((times) => times + 1);
    };
    if (lost < 3) on.addEventListener("webglcontextlost", again);
    void (async () => {
      try {
        const [{ Director }, { lines }] = await Promise.all([
          import("./director"),
          import("../../content/guide"),
        ]);
        if (gone) return;
        made = await Director.start({
          root: root.current!,
          canvas: canvas.current!,
          body: body.current!,
        });
        // Without WebGL2 there is no guide, and the page is as it was.
        if (gone || !made) return made?.destroy();
        made.onView = setView;
        setLines(lines);
        setDirector(made);
      } catch (error) {
        console.warn("The page has no guide this time:", error);
      }
    })();
    return () => {
      gone = true;
      on.removeEventListener("webglcontextlost", again);
      made?.destroy();
    };
  }, [ready, lost]);

  const last = useLast(view);
  if (!ready) return null;
  const mode = view?.mode;
  const text = (id: LineId) => lines![id].text;
  const open = !!view?.line;
  const speech = director && last && (
    <SpeechFor
      key={last.turn}
      phone={phone}
      view={last}
      text={text(last.line!)}
      open={open && view!.turn === last.turn}
      director={director}
    />
  );
  const apart = mode === "hidden" || (mode === "waiting" && !open);
  return (
    <div
      className="neel"
      ref={root}
      role="region"
      aria-label={labels.name}
      data-mode={mode}
      data-out=""
    >
      <canvas key={lost} ref={canvas} aria-hidden />
      <button
        ref={body}
        type="button"
        className="neel-body"
        // The same as the button in the corner, for a pointer.
        tabIndex={-1}
        aria-hidden
        onClick={() => director?.tell("call")}
      />
      <p className="sr" aria-live="polite">
        {open && lines ? text(view!.line!) : ""}
      </p>
      {!phone && speech}
      {director && mode && (
        <div
          className="neel-dock"
          data-high={(phone && open && view!.high) || undefined}
          data-open={(phone && open) || undefined}
        >
          {phone && open && speech}
          {apart ? (
            <button
              type="button"
              className="neel-back"
              aria-label={mode === "hidden" ? labels.back : labels.call}
              title={mode === "hidden" ? labels.back : labels.call}
              onClick={(event) => {
                if (mode === "hidden") director.show();
                else director.tell("call");
                keepPlace(event, ".neel-skip");
              }}
            >
              <svg viewBox="0 0 28 28" aria-hidden>
                <path
                  className="hair"
                  d="M6 13.5C5 7 9 3.5 14.5 3.5c5.500 0 8.500 3.500 7.500 9.500l-2-3-2.500 1-2-2.500L11 12l-1.500-1.500z"
                />
                <path
                  className="face"
                  d="M8 11.500v3a6 6 0 0 0 12 0v-3.500l-2.500 1-2-2.500L11 12l-1.500-1.500z"
                />
                <path
                  className="scarf"
                  d="M6.500 20q7.500 4 15 0l1 4q-8.500 4-17 0z"
                />
              </svg>
            </button>
          ) : (
            <div className="neel-controls">
              <button
                type="button"
                aria-label={view!.muted ? labels.unmute : labels.mute}
                title={view!.muted ? labels.unmute : labels.mute}
                onClick={() => director.mute()}
              >
                <Icon
                  d={
                    view!.muted
                      ? "M2 8h3l4-4v12l-4-4H2zM13 8l4 4m0-4-4 4"
                      : "M2 8h3l4-4v12l-4-4H2zM12 7q3 3 0 6m3-9q6 6 0 12"
                  }
                />
              </button>
              <button
                type="button"
                className="neel-skip"
                aria-label={labels.skip}
                title={labels.skip}
                // Not disabled: that would drop the focus of whoever used it.
                aria-disabled={!open}
                onClick={() => open && director.tell("skip")}
              >
                <Icon d="M4 4.500 11.500 10 4 15.500zM15.500 4.500v11" />
              </button>
              <button
                type="button"
                aria-label={labels.hide}
                title={labels.hide}
                onClick={(event) => {
                  director.tell("hide");
                  keepPlace(event, ".neel-back");
                }}
              >
                <Icon d="M5 5l10 10M5 15 15 5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SpeechFor({ phone, ...props }: SpeechProps & { phone: boolean }) {
  return phone ? <Caption {...props} /> : <Cloud {...props} />;
}
