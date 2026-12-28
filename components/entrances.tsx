"use client";
import { useRef } from "react";
import {
  fall,
  gsap,
  lively,
  phone,
  rise,
  settle,
  time,
  useGSAP,
} from "../lib/motion";

type Part = { el: Element; play: () => void; finish: () => void };

function heading(el: Element): Part {
  const y = window.matchMedia(phone).matches ? 14 : 22;
  const clearProps = "transform,opacity";
  gsap.set(el, { y, opacity: 0 });
  return {
    el,
    play: () =>
      gsap.to(el, {
        y: 0,
        opacity: 1,
        duration: 0.9,
        ease: settle,
        clearProps,
      }),
    finish: () => {
      gsap.killTweensOf(el);
      gsap.set(el, { clearProps });
    },
  };
}
function divider(el: Element): Part {
  gsap.set(el, { "--drawn": 0 });
  return {
    el,
    play: () =>
      gsap.to(el, {
        "--drawn": 1,
        duration: 1.2,
        ease: settle,
        clearProps: "--drawn",
      }),
    finish: () => {
      gsap.killTweensOf(el);
      gsap.set(el, { clearProps: "--drawn" });
    },
  };
}
// The strokes are the header's own, in globals.css: this only holds and releases them.
function signature(el: Element): Part {
  el.setAttribute("data-ink", "wait");
  return {
    el,
    play: () => el.setAttribute("data-ink", "sign"),
    finish: () => el.removeAttribute("data-ink"),
  };
}
// The project's mark puts its letter together. The green tile never hides.
function mark(el: Element): Part {
  const [left, bar, right] = el.querySelectorAll("g path");
  const moved = [el, left, bar, right];
  // The hover transitions would chase every frame of the tween.
  gsap.set(moved, { transition: "none" });
  gsap.set(left, { y: -10, opacity: 0 });
  gsap.set(right, { y: 10, opacity: 0 });
  gsap.set(bar, { scaleX: 0, svgOrigin: "13.4 15.8" });
  const whole = { y: 0, opacity: 1, duration: 0.3, ease: fall };
  // Hand everything back, so that hover works afterwards.
  const clear = () => gsap.set(moved, { clearProps: "all" });
  const build = gsap
    .timeline({ paused: true, onComplete: clear })
    .to(left, whole, 0)
    .to(right, whole, 0.07)
    .to(bar, { scaleX: 1, duration: 0.36, ease: settle }, 0.28)
    .to(el, { scale: 0.94, duration: time.press, ease: rise }, 0.52)
    .to(el, { scale: 1, duration: 0.3, ease: settle });
  return {
    el,
    play: () => build.play(),
    finish: () => {
      build.kill();
      clear();
    },
  };
}
// The orange dot climbs the years, one ledge at a time, and draws the trail.
function climb(el: Element): Part {
  const rows = [...el.closest("ol")!.children] as HTMLElement[];
  const climber = rows[0].querySelector(".climber")!;
  const rings = rows.map((row) => row.querySelector(".waypoint")!);
  const height = (i: number) => rows[i].offsetTop - rows[0].offsetTop;
  let hops: gsap.core.Timeline | undefined;
  const clear = () => {
    gsap.set([climber, ...rings], { clearProps: "transform,transformOrigin" });
    gsap.set(rows, { clearProps: "--climbed" });
  };
  gsap.set(rows.slice(0, -1), { "--climbed": 0 });
  gsap.set(climber, {
    y: height(rows.length - 1),
    transformOrigin: "50% 100%",
  });
  return {
    el,
    play: () => {
      // Measured again: the rows may have rewrapped while they waited.
      gsap.set(climber, { y: height(rows.length - 1) });
      // A phone's years stand close beside the trail: a narrower arc clears them.
      const out = window.matchMedia(phone).matches ? -3 : -7;
      const up = 0.24;
      const down = 0.18;
      hops = gsap.timeline({ delay: time.quick, onComplete: clear });
      for (let i = rows.length - 2; i >= 0; i--) {
        const at = (rows.length - 2 - i) * (up + down + 0.1);
        const land = at + up + down;
        const to = height(i);
        const back = { duration: 0.2, ease: settle };
        hops
          .to(climber, { y: to - 12, duration: up, ease: rise }, at)
          .to(climber, { y: to, duration: down, ease: fall }, at + up)
          .to(climber, { x: out, duration: up, ease: rise }, at)
          .to(climber, { x: 0, duration: down, ease: fall }, at + up)
          .to(rows[i], { "--climbed": 1, duration: up + down, ease: rise }, at)
          .to(climber, { scaleY: 0.7, duration: time.press, ease: fall }, land)
          .to(climber, { scaleY: 1, ...back }, land + time.press)
          .to(rings[i], { scale: 1.5, duration: time.press, ease: fall }, land)
          .to(rings[i], { scale: 1, ...back }, land + time.press);
      }
    },
    finish: () => {
      hops?.kill();
      clear();
    },
  };
}
const kinds: [string, (el: Element) => Part][] = [
  [".portfolio h2", heading],
  [".education li + li", divider],
  [".education li:last-child .waypoint", climb],
  [".product-mark", mark],
  ["footer .signature", signature],
];

/** Headings, dividers and small drawings arrive once, on the way down. */
export function Entrances() {
  const seen = useRef(new Set<Element>());
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add(lively, () => {
      const waiting = new Map<Element, Part>();
      const playing = new Set<Part>();
      const [entry] = performance.getEntriesByType(
        "navigation",
      ) as PerformanceNavigationTiming[];
      // A reload puts the old scroll position back by itself, sometimes late.
      let restoring = !!entry && entry.type !== "navigate";
      const human = () => (restoring = false);

      const observe = (rootMargin: string) =>
        new IntersectionObserver(
          (entries) => {
            for (const {
              target,
              isIntersecting,
              boundingClientRect,
            } of entries) {
              const part = waiting.get(target);
              if (!part || !isIntersecting) continue;
              release(part);
              // Already high on the screen: the page jumped here, nobody scrolled.
              if (restoring || boundingClientRect.top < innerHeight * 0.4)
                part.finish();
              else {
                playing.add(part);
                part.play();
              }
            }
          },
          { rootMargin },
        );
      // Everything above the screen counts as reached.
      const observer = observe("1000000px 0px -12% 0px");
      // The last heading must not come in after the icons under it.
      const eager = observe("1000000px 0px 0px 0px");
      const watcher = (el: Element) =>
        el.matches("footer h2") ? eager : observer;
      function release(part: Part) {
        waiting.delete(part.el);
        seen.current.add(part.el);
        watcher(part.el).unobserve(part.el);
      }
      function finish(inside?: Element | null) {
        for (const part of [...waiting.values(), ...playing]) {
          if (inside && !inside.contains(part.el)) continue;
          release(part);
          playing.delete(part);
          part.finish();
        }
      }
      const all = () => finish();
      const focus = (event: FocusEvent) => {
        const area = (event.target as Element).closest("section, footer");
        if (area) finish(area);
      };

      for (const [selector, make] of kinds)
        for (const el of document.querySelectorAll(selector)) {
          if (seen.current.has(el)) continue;
          if (el.getBoundingClientRect().top < innerHeight) {
            seen.current.add(el);
            continue;
          }
          waiting.set(el, make(el));
          watcher(el).observe(el);
        }

      const inputs = ["wheel", "touchmove", "keydown", "pointerdown"];
      for (const name of inputs)
        addEventListener(name, human, { passive: true });
      addEventListener("beforeprint", all);
      addEventListener("hashchange", all);
      document.addEventListener("focusin", focus);
      return () => {
        observer.disconnect();
        eager.disconnect();
        for (const name of inputs) removeEventListener(name, human);
        removeEventListener("beforeprint", all);
        removeEventListener("hashchange", all);
        document.removeEventListener("focusin", focus);
        for (const part of [...waiting.values(), ...playing]) part.finish();
      };
    });
  });
  return null;
}
