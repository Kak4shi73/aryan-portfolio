"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { portfolio as p } from "../../content/portfolio";
import {
  fall,
  gsap,
  lively,
  rise,
  settle,
  time as seconds,
  useGSAP,
} from "../../lib/motion";
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: p.zone,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});
type Visit = { total: number; first: boolean };
let visit: Promise<Visit> | undefined;
async function count(): Promise<Visit> {
  const key = "aryan-visited";
  let first = false;
  try {
    first = !localStorage.getItem(key);
  } catch {}
  const res = await fetch("/api/visitors", {
    method: first ? "POST" : "GET",
    headers: { "x-portfolio": "visit" },
    cache: "no-store",
  });
  if (!res.ok || res.status === 204) throw Error("Counter unavailable");
  if (first)
    try {
      localStorage.setItem(key, "1");
    } catch {}
  return { total: (await res.json()).total, first };
}
export function Details() {
  const [time, setTime] = useState("");
  const [visitor, setVisitor] = useState<Visit>();
  // A first visit is counted in front of the visitor: one short until the blink.
  const [counted, setCounted] = useState(false);
  const meta = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLElement>(null);
  const eye = useRef<SVGGElement>(null);
  const blinked = useRef(false);
  const total = visitor && visitor.total - (visitor.first && !counted ? 1 : 0);
  useEffect(() => {
    let id = 0;
    // Timed to the change of the second, so none is skipped or shown twice.
    function tick() {
      const now = Date.now();
      setTime(clock.format(now));
      id = window.setTimeout(tick, 1005 - (now % 1000));
    }
    tick();
    visit ??= count();
    visit
      .then((found) => {
        // Without motion there is no blink to wait for.
        if (!matchMedia(lively).matches) setCounted(true);
        setVisitor(found);
      })
      .catch(() => {
        visit = undefined;
      });
    return () => clearTimeout(id);
  }, []);
  useGSAP(
    () => {
      if (!visitor || blinked.current) return;
      const media = gsap.matchMedia();
      media.add(lively, () => {
        const count = () => flushSync(() => setCounted(true));
        const shut = 0.25 + seconds.press;
        const blink = gsap
          .timeline({ paused: true })
          .to(
            eye.current,
            {
              scaleY: 0.08,
              svgOrigin: "18 18",
              duration: seconds.press,
              ease: fall,
            },
            0.25,
          )
          .to(eye.current, { scaleY: 1, duration: 0.16, ease: rise }, shut);
        if (visitor.first)
          blink.call(count, [], shut).fromTo(
            number.current,
            { y: 8, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: seconds.move,
              ease: settle,
              immediateRender: false,
              clearProps: "transform,opacity",
            },
            shut,
          );
        const sight = new IntersectionObserver(
          ([entry]) => {
            if (entry.intersectionRatio < 0.99) return;
            sight.disconnect();
            blinked.current = true;
            blink.play();
          },
          { threshold: 0.99 },
        );
        sight.observe(meta.current!);
        addEventListener("beforeprint", count);
        return () => {
          sight.disconnect();
          removeEventListener("beforeprint", count);
          count();
        };
      });
    },
    { dependencies: [visitor] },
  );
  const [hour, minute, second] = time.split(":").map(Number);
  return (
    <div className="footer-meta" ref={meta}>
      <span>
        <svg
          viewBox="0 0 36 36"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          aria-hidden
        >
          <circle cx="18" cy="18" r="15.5" strokeWidth="1.6" />
          {[0, 90, 180, 270].map((angle) => (
            <path
              key={angle}
              transform={"rotate(" + angle + " 18 18)"}
              d="M18 5v2"
            />
          ))}
          {time && (
            <>
              <path
                d="M18 18V11"
                strokeWidth="2.2"
                transform={"rotate(" + (hour * 30 + minute / 2) + " 18 18)"}
              />
              <path
                d="M18 18V8.5"
                strokeWidth="1.6"
                transform={"rotate(" + minute * 6 + " 18 18)"}
              />
              <path
                stroke="var(--accent)"
                d="M18 21V6"
                strokeWidth="1.4"
                transform={"rotate(" + second * 6 + " 18 18)"}
              />
            </>
          )}
          <circle cx="18" cy="18" r="1.8" stroke="none" fill="var(--accent)" />
        </svg>
        <span>
          <strong>{p.city}</strong>
          {time && (
            <time className="micro" dateTime={time + "+05:30"}>
              {time} {p.timezone}
            </time>
          )}
        </span>
      </span>
      <a href="#top" className="back" aria-label={p.top}>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
          aria-hidden
        >
          <path d="M10 17V3M3.5 9.5 10 3l6.5 6.5" />
        </svg>
      </a>
      {total !== undefined && (
        <span className="visits" title={p.countNote}>
          <span>
            <strong ref={number}>{total.toLocaleString("en-US")}</strong>{" "}
            <span className="micro">
              {total === 1 ? p.visitor : p.visitors}
            </span>
          </span>
          <svg
            viewBox="0 0 36 36"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <g ref={eye}>
              <path d="M2 18Q18-3 34 18Q18 39 2 18Z" />
              <circle cx="18" cy="18" r="6.1" />
              <circle
                cx="18"
                cy="18"
                r="3"
                stroke="none"
                fill="var(--accent)"
              />
            </g>
          </svg>
        </span>
      )}
    </div>
  );
}
