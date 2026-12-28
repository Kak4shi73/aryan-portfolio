"use client";
import {
  type CSSProperties,
  type PointerEvent,
  memo,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Cat, Sun } from "../trail/art";
import type { Day } from "../../lib/calendar";
import {
  dateRange,
  longDate,
  monthName,
  shortDate,
  weekday,
} from "../../lib/dates";
import { calm, gsap, lively, settle, time, useGSAP } from "../../lib/motion";
import { portfolio as p } from "../../content/portfolio";
import { Arrow } from "./arrow";
import {
  type Size,
  peak,
  ridge,
  share,
  sit,
  sizes,
  span as columns,
  survey,
} from "./range";
import "./calendar.css";

const figure = (n: number) => n.toLocaleString("en-US");
const unit = (n: number) => (n === 1 ? p.one : p.contributions);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const out = (x: number) => 1 - (1 - x) * (1 - x) * (1 - x);

/** One size of the range. Each week is a group of its own, the tallest drawn
    first so that every lower tip stands in front of it. */
const Range = memo(function Range({
  heights,
  snowed,
  snow,
  size,
  id,
}: {
  heights: number[];
  snowed: boolean[];
  snow: number;
  size: Size;
  id: string;
}) {
  const order = heights
    .map((_, week) => week)
    .sort((a, b) => heights[b] - heights[a] || a - b);
  return (
    <svg
      className={"range-rock " + size.name}
      viewBox={`0 ${-size.rows} ${columns(size, heights.length)} ${size.rows}`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
    >
      <g id={id}>
        {order.map((week) => (
          <g key={week} data-week={week}>
            {peak(
              week,
              heights[week],
              snowed[week] ? snow : null,
              size,
              heights.length,
            ).map((d, c) => d && <path key={c} className={"rk" + c} d={d} />)}
          </g>
        ))}
      </g>
    </svg>
  );
});

export function Calendar({ days, saved }: { days: Day[]; saved: boolean }) {
  // The chosen day, and whether it is the day itself or only its week.
  const [active, setActive] = useState<number | null>(null);
  const [exact, setExact] = useState(false);
  // The last week explored: its note keeps that figure while it fades away.
  const [explored, setExplored] = useState<number | null>(null);
  const id = "range" + useId().replace(/\W/g, "");
  const year = useMemo(() => survey(days), [days]);
  const { pad, slots, weeks, total, best, summit, heights } = year;
  const count = weeks.length;
  const selected = active ?? days.length - 1;
  const week = Math.floor((selected + pad) / 7);
  const { first, last, sum } = weeks[week];
  const span = dateRange(days[first].date, days[last].date);
  const day = days[selected];
  const single = active !== null && exact;
  const latest = week === count - 1;
  const snowed = useMemo(
    () => weeks.map((w) => w.sum >= year.snow),
    [weeks, year.snow],
  );

  const section = useRef<HTMLElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  // Where the cat stands, in weeks. It moves on its own, outside React.
  const cat = useRef({ at: count - 1 });
  const move = useRef<gsap.core.Tween | null>(null);
  const goal = useRef(week);
  const finish = useRef<(() => void) | null>(null);
  const played = useRef(false);
  const pointer = useRef("");
  // A finger may only be scrolling: it chooses a day by tapping or moving sideways.
  const touch = useRef<{
    x: number;
    y: number;
    aside: boolean;
    before: number | null;
    day: boolean;
  } | null>(null);

  // How far the cat steps aside from the flag.
  const aside = 15;

  /** Puts the cat on the ridge at its present place, over the ground as it stands. */
  function place(ground = heights) {
    const root = section.current;
    if (!root) return;
    const { at } = cat.current;
    const share = (at + 0.5) / count;
    root.querySelector<HTMLElement>(".range-x")!.style.transform =
      `translateX(${(share * 100).toFixed(3)}%)`;
    root.querySelector<HTMLElement>(".range-y")!.style.transform =
      `translateY(${(-ridge(ground, at) * 100).toFixed(3)}%)`;
    // At the summit it steps aside, to stand by the flag rather than in it.
    root.querySelector<HTMLElement>(".range-cat")!.style.translate =
      (clamp(1 - Math.abs(at - summit)) * aside).toFixed(1) + "px 0";
    root.querySelector<HTMLElement>(".range-chip")!.style.transform =
      `translateX(${(-share * 100).toFixed(2)}%)`;
  }
  function step(from: number) {
    const runner = section.current!.querySelector<HTMLElement>(".range-cat")!;
    const gone = cat.current.at - from;
    if (Math.abs(gone) > 0.001) runner.dataset.back = String(gone < 0);
    runner.dataset.stride = Math.floor(cat.current.at * 1.6) % 2 ? "out" : "in";
  }
  function rest() {
    const runner = section.current!.querySelector<HTMLElement>(".range-cat")!;
    delete runner.dataset.stride;
    // Back home at the latest week it looks ahead again.
    if (cat.current.at === count - 1) runner.dataset.back = "false";
  }

  /** Sends the cat along the ridge to a week, from wherever it is now. */
  function walk(to: number) {
    move.current?.kill();
    const gap = Math.abs(to - cat.current.at);
    if (!gap || window.matchMedia(calm).matches) {
      cat.current.at = to;
      place();
      return rest();
    }
    let from = cat.current.at;
    move.current = gsap.to(cat.current, {
      at: to,
      duration: Math.min(0.9, 0.35 + gap * 0.018),
      ease: "power3.out",
      onUpdate() {
        place();
        step(from);
        from = cat.current.at;
      },
      onComplete: rest,
    });
  }

  useLayoutEffect(() => {
    goal.current = week;
    walk(week);
    return () => {
      move.current?.kill();
    };
    // walk only reads refs and the data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);

  // The sunset colours the mountain being read.
  useLayoutEffect(() => {
    if (active === null) return;
    const lit = section.current!.querySelectorAll(
      `.range-rock g[data-week="${week}"]`,
    );
    lit.forEach((g) => g.setAttribute("data-on", ""));
    return () => lit.forEach((g) => g.removeAttribute("data-on"));
  }, [week, active]);

  // Weather moves only while the window is on screen.
  useLayoutEffect(() => {
    const el = scene.current!;
    const eye = new IntersectionObserver(([entry]) => {
      el.toggleAttribute("data-live", entry.isIntersecting);
    });
    eye.observe(el);
    return () => eye.disconnect();
  }, []);

  useGSAP(
    () => {
      gsap.matchMedia().add(lively, (_, safe) => {
        const root = section.current!;
        const view = scene.current!;
        // Never take apart something the visitor may already be looking at.
        if (
          played.current ||
          view.getBoundingClientRect().top < window.innerHeight
        )
          return;
        const groups = Array.from(
          root.querySelectorAll<SVGGElement>(".range-rock g[data-week]"),
        );
        const number = root.querySelector(".range-total")!.firstChild!;
        const sun = root.querySelector(".range-sun .sun")!;
        const flag = root.querySelector(".range-flag")!;
        const bars = root.querySelectorAll(".range-week i");
        // Time follows height, so the climb is watched rather than the flat
        // weeks before it, and it lasts as long whatever the year held.
        const effort = heights.map((h) => 1 + 20 * h * h);
        const whole = effort.reduce((a, b) => a + b, 0);
        let spent = 0;
        const arrive = effort.map((e) => {
          const at = (1.6 * spent) / whole;
          spent += e;
          return at;
        });
        const dur = heights.map((h) => 0.3 + 0.35 * h);
        const run = Math.max(...arrive.map((a, i) => a + dur[i]));
        /** How far a week has come at this moment. */
        const reached = (i: number) => clamp((clock.t - arrive[i]) / dur[i]);
        const clock = { t: 0 };
        const shown = new Map<SVGGElement, string>();

        let lifted = -1;
        function build() {
          for (const g of groups) {
            const grown = out(reached(Number(g.dataset.week)));
            const value = grown === 1 ? "" : `scaleY(${grown.toFixed(3)})`;
            if (shown.get(g) !== value) {
              shown.set(g, value);
              g.style.transform = value;
            }
          }
          // The running total counts the rock as it rises.
          number.nodeValue = figure(
            Math.round(weeks.reduce((n, w, i) => n + w.sum * reached(i), 0)),
          );
          // The cat follows just behind the rising ground.
          const behind = clock.t - 0.14;
          let i = 0;
          while (i < count - 1 && arrive[i + 1] <= behind) i++;
          const next =
            i < count - 1
              ? i + clamp((behind - arrive[i]) / (arrive[i + 1] - arrive[i]))
              : count - 1;
          // Its feet stay on the rock as far as that has risen, not on the
          // height the week will reach.
          const ground = heights.map((h, w) => h * out(reached(w)));
          const under = ridge(ground, next);
          const from = cat.current.at;
          if (next === from && under === lifted) return;
          cat.current.at = next;
          lifted = under;
          place(ground);
          if (next !== from) step(from);
          else if (next === count - 1) rest();
        }

        cat.current.at = 0;
        place(heights.map(() => 0));
        build();
        // It starts below the horizon, out of sight.
        gsap.set(sun, {
          y: () => root.querySelector<HTMLElement>(".range-sun")!.offsetHeight,
        });
        gsap.set(flag, { opacity: 0, y: -22 });
        gsap.set(bars, { scaleY: 0, transformOrigin: "50% 0%" });

        let timeline: gsap.core.Timeline | undefined;
        let patience = 0;
        // Everything above the screen counts as reached.
        const eye = new IntersectionObserver(
          ([entry]) => {
            clearTimeout(patience);
            if (entry.boundingClientRect.top < 0) {
              if (entry.isIntersecting) finish.current?.();
            } else if (entry.intersectionRatio >= 0.55) play();
            else if (entry.intersectionRatio >= 0.4)
              patience = window.setTimeout(play, 500);
          },
          { rootMargin: "1000000px 0px 0px", threshold: [0, 0.4, 0.55] },
        );
        eye.observe(view);
        function clear() {
          eye.disconnect();
          clearTimeout(patience);
          timeline?.kill();
          for (const g of groups) g.style.transform = "";
          number.nodeValue = figure(total);
          gsap.set([sun, flag], { clearProps: "all" });
          gsap.set(bars, { clearProps: "transform,transformOrigin" });
          finish.current = null;
        }
        const play = safe!(() => {
          if (timeline) return;
          eye.disconnect();
          clearTimeout(patience);
          played.current = true;
          timeline = gsap
            .timeline({
              onComplete() {
                cat.current.at = count - 1;
                place();
                rest();
                clear();
              },
            })
            .to(clock, { t: run, duration: run, ease: "none", onUpdate: build })
            .to(sun, { y: 0, duration: run, ease: "power2.out" }, 0)
            // The lake answers once the summit is nearly up.
            .to(
              bars,
              {
                scaleY: 1,
                duration: time.move,
                ease: settle,
                stagger: 0.045,
              },
              run - 0.55,
            )
            // The one orange mark lands last.
            .to(flag, { opacity: 1, duration: 0.12 }, run - 0.25)
            .to(flag, { y: 0, duration: 0.5, ease: "back.out(2.2)" }, "<");
        });
        finish.current = safe!(() => {
          played.current = true;
          // The terrain is whole at once; the cat runs on from where it was.
          clear();
          walk(goal.current);
        }) as () => void;
        // Paper gets the finished range, scrolled to or not, and the cat at
        // home rather than on its way there.
        const print = () => {
          finish.current?.();
          move.current?.kill();
          cat.current.at = goal.current;
          place();
          rest();
        };
        addEventListener("beforeprint", print);
        return () => {
          removeEventListener("beforeprint", print);
          if (!finish.current) return;
          clear();
          cat.current.at = goal.current;
          place();
          rest();
        };
      });
    },
    { scope: section, dependencies: [days], revertOnUpdate: true },
  );

  function select(next: number | null, day = false) {
    finish.current?.();
    setActive(next);
    setExact(day);
    if (next !== null) setExplored(Math.floor((next + pad) / 7));
  }
  /** Browsers also send moves when the page scrolls under a resting mouse. */
  function resting(e: PointerEvent) {
    const spot = e.clientX + " " + e.clientY;
    const same = !pointer.current || pointer.current === spot;
    pointer.current = spot;
    return same && !e.movementX && !e.movementY;
  }
  function inspect(e: PointerEvent) {
    const area = section
      .current!.querySelector(".range-plot")!
      .getBoundingClientRect();
    const share = (e.clientX - area.left) / area.width;
    const i = Math.max(
      0,
      Math.min(days.length - 1, Math.floor(share * slots) - pad),
    );
    // The sky reads weeks: a move within one changes nothing.
    if (active === null || exact || Math.floor((i + pad) / 7) !== week)
      select(i);
    else finish.current?.();
    if (e.pointerType === "mouse")
      scene.current!.style.setProperty("--look", (share - 0.5).toFixed(3));
  }
  function leave() {
    pointer.current = "";
    scene.current!.style.removeProperty("--look");
    if (active !== null) setActive(null);
  }

  const months = days.flatMap(({ date }, i) =>
    date.endsWith("-01") ? [{ date, at: (i + pad + 0.5) / slots }] : [],
  );
  const monthly = new Map<string, number>();
  for (const { date, count: n } of days) {
    const key = monthName(date) + " " + date.slice(0, 4);
    monthly.set(key, (monthly.get(key) ?? 0) + n);
  }
  const summitDates = dateRange(
    days[weeks[summit].first].date,
    days[weeks[summit].last].date,
  );
  const inset = (size: Size, side: "left" | "right") =>
    ((size[side] / columns(size, count)) * 100).toFixed(3) + "%";
  const line = (share(year.snow, year.top) * 100).toFixed(2) + "%";

  return (
    <section
      className="block activity"
      data-exploring={active !== null}
      // Beside a tall summit the flag already stands where the figure would.
      data-crowded={
        active !== null && Math.abs(week - summit) <= 4 && heights[week] > 0.6
      }
      ref={section}
      style={
        {
          "--left-wide": inset(sizes[0], "left"),
          "--right-wide": inset(sizes[0], "right"),
          "--left-narrow": inset(sizes[1], "left"),
          "--right-narrow": inset(sizes[1], "right"),
        } as CSSProperties
      }
    >
      <div className="row">
        <h2>{p.activity}</h2>
        <a href={"https://github.com/" + p.account}>
          @{p.account} <Arrow />
        </a>
      </div>
      <div
        className="range-window"
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") leave();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) leave();
        }}
      >
        <div
          className="range"
          ref={scene}
          role="slider"
          tabIndex={0}
          aria-label={p.calendar}
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={selected + 1}
          aria-valuetext={`${longDate(day.date)}: ${figure(day.count)} ${unit(day.count)}. ${p.week} ${span}: ${figure(sum)}`}
          aria-describedby="range-keys"
          onFocus={() => finish.current?.()}
          onBlur={(e) => delete e.currentTarget.dataset.touched}
          onKeyDown={(e) => {
            delete e.currentTarget.dataset.touched;
            const next: Record<string, number> = {
              ArrowLeft: selected - 7,
              ArrowRight: selected + 7,
              ArrowDown: selected - 1,
              ArrowUp: selected + 1,
              PageDown: selected - 28,
              PageUp: selected + 28,
              Home: 0,
              End: days.length - 1,
            };
            if (e.key in next) {
              e.preventDefault();
              select(Math.max(0, Math.min(days.length - 1, next[e.key])), true);
            }
            if (e.key === "Escape") select(null);
          }}
          onPointerDown={(e) => {
            if (e.pointerType === "touch") {
              touch.current = {
                x: e.clientX,
                y: e.clientY,
                aside: false,
                before: active,
                day: exact,
              };
              return;
            }
            inspect(e);
          }}
          onPointerUp={(e) => {
            if (!touch.current) return;
            touch.current = null;
            inspect(e);
            // Focused, so that tapping elsewhere puts it back. No ring for it.
            e.currentTarget.dataset.touched = "";
            e.currentTarget.focus({ preventScroll: true });
          }}
          onPointerCancel={() => {
            if (touch.current?.aside)
              select(touch.current.before, touch.current.day);
            touch.current = null;
          }}
          onPointerMove={(e) => {
            const finger = touch.current;
            if (finger && !finger.aside) {
              const x = Math.abs(e.clientX - finger.x);
              if (x < 8 || x < Math.abs(e.clientY - finger.y)) return;
              finger.aside = true;
            }
            if (e.pointerType === "touch" && !finger) return;
            if (resting(e) && finish.current) return;
            inspect(e);
          }}
        >
          <div className="range-clouds" aria-hidden>
            <i />
          </div>
          <div className="range-sun" aria-hidden>
            <Sun />
          </div>
          <div className="range-title">
            <strong className="range-total">{figure(total)}</strong>
            <span>
              {p.contributions} {p.range.year}
            </span>
          </div>
          <div className="range-plot" aria-hidden>
            {year.top >= year.snow && (
              <span className="range-line" style={{ bottom: line }}>
                <b>
                  {p.range.snow} {figure(year.snow)} {p.range.aWeek}
                </b>
              </span>
            )}
          </div>
          <div className="range-land" aria-hidden>
            {sizes.map((size) => (
              <Range
                key={size.name}
                heights={heights}
                snowed={snowed}
                snow={share(year.snow, year.top)}
                size={size}
                id={id + size.name}
              />
            ))}
          </div>
          <div className="range-plot range-life" aria-hidden>
            <div
              className="range-summit"
              style={{
                left: (((summit + 0.5) / count) * 100).toFixed(3) + "%",
                bottom: (heights[summit] * 100).toFixed(2) + "%",
              }}
            >
              <div className="range-flag">
                <svg viewBox="0 0 12 16" shapeRendering="crispEdges">
                  <path fill="#121821" d="M10 0h2v16h-2z" />
                  <path fill="#fa502a" d="M10 1H0v2h3v2H0v2h10z" />
                </svg>
                <span>
                  <b>
                    {p.range.summit} · {figure(weeks[summit].sum)}
                  </b>
                  <i>
                    {p.range.best} {figure(days[best].count)},{" "}
                    {shortDate(days[best].date)}
                  </i>
                </span>
              </div>
            </div>
            <div
              className="range-x"
              style={{
                transform: `translateX(${(((count - 0.5) / count) * 100).toFixed(3)}%)`,
              }}
            >
              <div
                className="range-y"
                style={{
                  transform: `translateY(${(-heights[count - 1] * 100).toFixed(3)}%)`,
                }}
              >
                <div
                  className="range-cat"
                  data-back="false"
                  // At the latest week it keeps clear of a summit flag.
                  style={
                    summit === count - 1
                      ? { translate: aside + "px 0" }
                      : undefined
                  }
                >
                  <Cat />
                  <svg
                    className="range-sit"
                    viewBox={`0 0 ${sit.width} ${sit.height}`}
                    shapeRendering="crispEdges"
                  >
                    {sit.paths.map(({ fill, d }) => (
                      <path key={fill} fill={fill} d={d} />
                    ))}
                  </svg>
                </div>
                <div
                  className="range-chip"
                  style={{
                    transform: `translateX(${(-((count - 0.5) / count) * 100).toFixed(2)}%)`,
                  }}
                >
                  <b>{figure(weeks[explored ?? week]?.sum ?? sum)}</b>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="range-lake">
          <div className="range-mirror" aria-hidden>
            {sizes.map((size) => (
              <svg
                key={size.name}
                className={"range-rock " + size.name}
                viewBox={`0 ${-size.rows} ${columns(size, count)} ${size.rows}`}
                preserveAspectRatio="none"
              >
                <use href={"#" + id + size.name} />
              </svg>
            ))}
          </div>
          <div className="range-months" aria-hidden>
            <div className="range-plot">
              {months.map(({ date, at }) => (
                <span key={date} style={{ left: (at * 100).toFixed(3) + "%" }}>
                  {monthName(date)}
                </span>
              ))}
            </div>
          </div>
          <div className="range-dock">
            <p className="range-read">
              <strong>{figure(single ? day.count : sum)}</strong>
              <span>
                {single
                  ? weekday(day.date) + ", " + longDate(day.date)
                  : latest
                    ? p.range.latest
                    : span}
              </span>
              <small>
                {single
                  ? `${figure(sum)} ${p.range.inWeek}`
                  : latest
                    ? span
                    : unit(sum)}
              </small>
            </p>
            <ol className="range-week" aria-hidden>
              {Array.from({ length: 7 }, (_, slot) => {
                const i = week * 7 - pad + slot;
                const d = days[i];
                return (
                  <li key={slot}>
                    {d && (
                      <button
                        type="button"
                        tabIndex={-1}
                        data-on={(single && i === active) || undefined}
                        data-best={i === best || undefined}
                        // Focus stays where it is: the list is for pointers.
                        onMouseDown={(e) => e.preventDefault()}
                        onPointerEnter={(e) => {
                          if (e.pointerType === "mouse") select(i, true);
                        }}
                        onClick={() => select(i, true)}
                      >
                        <i>
                          <u
                            style={{
                              transform: `scaleY(${(d.count ? Math.max(0.06, share(d.count, year.busiest)) : 0).toFixed(3)})`,
                            }}
                          />
                        </i>
                        <b>{figure(d.count)}</b>
                        <span>{weekday(d.date)}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
      <small className="range-note">
        <span>
          {saved ? p.snapshot : p.live}, {p.through}{" "}
          {longDate(days.at(-1)!.date)}
        </span>
        <span>
          {p.range.key} {p.range.scale}
        </span>
      </small>
      <p className="sr" id="range-keys">
        {p.range.keys}
      </p>
      <div className="sr">
        <table>
          <caption>
            {figure(total)} {unit(total)},{" "}
            {dateRange(days[0].date, days.at(-1)!.date)}. {p.range.summit}:{" "}
            {summitDates}, {figure(weeks[summit].sum)}. {p.range.best}:{" "}
            {longDate(days[best].date)}, {figure(days[best].count)}.
          </caption>
          <thead>
            <tr>
              <th scope="col">{p.range.month}</th>
              <th scope="col">{p.contributions}</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(monthly, ([month, n]) => (
              <tr key={month}>
                <th scope="row">{month}</th>
                <td>{figure(n)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
