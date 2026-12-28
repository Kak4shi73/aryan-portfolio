"use client";
import { useEffect, useRef } from "react";
import { portfolio } from "../../content/portfolio";
import "./dusk.css";

function Butterfly() {
  return (
    <svg className="butterfly" aria-hidden viewBox="-16 -14 32 28">
      <defs>
        <radialGradient id="wing-light" cx=".1" cy=".62" r="1">
          <stop stopColor="#fff8cd" />
          <stop offset=".6" stopColor="#ffac51" />
          <stop offset="1" stopColor="#ff5b19" />
        </radialGradient>
        <g id="wing-shape" strokeLinejoin="round">
          <path
            d="M0 1Q2-7 12-10C16-10 14-4 11-1L7 2C13 4 8 11 5 10Q0 9 0 1Z"
            fill="url(#wing-light)"
            stroke="#763431"
            strokeWidth="1.25"
          />
          <path
            d="M1 2L11-7M1 2L7 2M1 2L6 8"
            stroke="#ad4729"
            opacity=".65"
            strokeWidth=".8"
          />
          <circle cx="11" cy="-6" r="1.4" fill="white" />
        </g>
      </defs>
      <g className="wings">
        <use href="#wing-shape" />
        <use href="#wing-shape" transform="scale(-1 1)" />
      </g>
      <path
        d="M0 6V-2M-2-5L0-2 2-5"
        fill="none"
        stroke="#481d22"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Dusk() {
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = frame.current!;
    const footer = el.closest("footer")!;
    const butterfly = footer.querySelector<SVGSVGElement>(".butterfly")!;
    const wings = butterfly.querySelector<SVGGElement>(".wings")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    let retries = 0,
      timer = 0;
    function start() {
      const canvas = document.createElement("canvas");
      const life = new AbortController();
      const { signal } = life;
      let scene:
        Awaited<ReturnType<typeof import("./renderer").createDusk>> | undefined;
      let seen = false,
        last = 0,
        id = 0,
        width = 0,
        height = 0;
      function place(event: { clientX: number; clientY: number }) {
        const box = el.getBoundingClientRect();
        return {
          x: (event.clientX - box.left - box.width / 2) / box.height,
          y: 1 - (event.clientY - box.top) / box.height,
        };
      }
      function center(target: Element) {
        const box = target.getBoundingClientRect();
        return place({
          clientX: box.left + box.width / 2,
          clientY: box.top + box.height / 2,
        });
      }
      function measure() {
        width = el.clientWidth;
        height = el.clientHeight;
        const dot = footer.querySelector(".signed .dot");
        if (dot && height) scene?.source(center(dot));
        if (seen) scene?.draw();
      }
      function tick(now: number) {
        if (!scene) return;
        const fly = scene.frame(last ? (now - last) / 1000 : 0);
        last = now;
        const { act } = scene.state();
        if (el.dataset.act !== act) el.dataset.act = act;
        butterfly.style.opacity = String(fly.opacity);
        if (fly.opacity > 0) {
          butterfly.style.transform =
            "translate3d(" +
            (width / 2 + fly.x * height) +
            "px," +
            (1 - fly.y) * height +
            "px,0) translate(-50%,-50%) rotate(" +
            fly.bank +
            "rad)";
          wings.style.transform = "scaleX(" + fly.beat + ")";
        }
        id = requestAnimationFrame(tick);
      }
      function run() {
        cancelAnimationFrame(id);
        last = 0;
        if (scene && seen && !document.hidden) id = requestAnimationFrame(tick);
      }
      async function load() {
        try {
          const { createDusk } = await import("./renderer");
          signal.throwIfAborted();
          el.append(canvas);
          const made = await createDusk(canvas, signal);
          if (signal.aborted) return made.end();
          scene = made;
          measure();
          el.dataset.live = "";
          run();
        } catch (error) {
          canvas.remove();
          if (!signal.aborted) console.warn("The still scene stays:", error);
        }
      }
      const near = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            near.disconnect();
            void load();
          }
        },
        { rootMargin: "650px" },
      );
      const visibility = new IntersectionObserver(([entry]) => {
        seen = entry.isIntersecting;
        run();
      });
      const size = new ResizeObserver(measure);
      near.observe(el);
      visibility.observe(el);
      size.observe(footer);
      size.observe(el);
      // A mouse leads by hovering; a finger leads while it stays down.
      let drag: { x: number; y: number; moved: boolean } | null = null;
      el.addEventListener(
        "pointermove",
        (event) => {
          if (event.pointerType === "mouse") {
            if (event.movementX || event.movementY) scene?.look(place(event));
          } else if (drag) {
            drag.moved ||=
              Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8;
            if (drag.moved) scene?.look(place(event));
          }
        },
        { signal },
      );
      el.addEventListener(
        "pointerdown",
        (event) => {
          drag =
            event.pointerType === "mouse"
              ? null
              : { x: event.clientX, y: event.clientY, moved: false };
        },
        { signal },
      );
      el.addEventListener(
        "pointerleave",
        (event) => {
          if (event.pointerType === "mouse") scene?.leave();
        },
        { signal },
      );
      el.addEventListener(
        "click",
        (event) => {
          // A key press on a button also arrives as a click, with no place.
          if (!drag?.moved && event.detail) scene?.touch(place(event));
          drag = null;
        },
        { signal },
      );
      el.addEventListener(
        "keydown",
        (event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          if (event.key === "ArrowLeft") scene?.send(-1);
          else if (event.key === "ArrowRight") scene?.send(1);
          else if (event.key === " " || event.key === "Enter") scene?.jump();
          else return;
          event.preventDefault();
        },
        { signal },
      );
      for (const link of footer.querySelectorAll<HTMLElement>(
        "[data-glance]",
      )) {
        const glance = () => scene?.glance(center(link));
        const reset = () => scene?.glance(null);
        link.addEventListener("pointerenter", glance, { signal });
        link.addEventListener("pointerleave", reset, { signal });
        link.addEventListener("focus", glance, { signal });
        link.addEventListener("blur", reset, { signal });
      }
      document.addEventListener("visibilitychange", run, { signal });
      canvas.addEventListener(
        "webglcontextlost",
        () => {
          stop();
          if (retries++ < 2) timer = window.setTimeout(start, 1000);
        },
        { signal },
      );
      stop = () => {
        life.abort();
        cancelAnimationFrame(id);
        near.disconnect();
        visibility.disconnect();
        size.disconnect();
        delete el.dataset.live;
        delete el.dataset.act;
        butterfly.style.opacity = "0";
        canvas.remove();
        scene?.end();
        scene = undefined;
        stop = () => {};
      };
    }
    function motion() {
      clearTimeout(timer);
      stop();
      if (!reduce.matches) start();
    }
    motion();
    reduce.addEventListener("change", motion);
    return () => {
      clearTimeout(timer);
      reduce.removeEventListener("change", motion);
      stop();
    };
  }, []);
  return (
    <div className="lake">
      <div
        className="dusk"
        ref={frame}
        role="application"
        tabIndex={0}
        aria-label={portfolio.dusk.scene}
        aria-describedby="dusk-keys"
      />
      <p id="dusk-keys" className="dusk-keys">
        {portfolio.dusk.keys}
      </p>
      <Butterfly />
    </div>
  );
}
