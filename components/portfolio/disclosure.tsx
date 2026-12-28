"use client";
import { useRef, type MouseEvent } from "react";
import { portfolio as p } from "../../content/portfolio";
import { gsap, lively, settle, useGSAP } from "../../lib/motion";
import "./disclosure.css";
export function Disclosure() {
  const root = useRef<HTMLDetailsElement>(null);
  const press = useRef<((event: MouseEvent) => void) | null>(null);
  useGSAP(
    (_, contextSafe) => {
      const details = root.current!;
      const fold = details.querySelector<HTMLElement>(".fold")!;
      const text = fold.querySelector("p")!;
      let still = true;
      let motion: gsap.core.Timeline | null = null;
      // "open" stays on until closing ends, so data-state says what was asked for.
      const say = (open: boolean) => {
        details.dataset.state = open ? "open" : "closed";
      };
      const done = () => {
        motion?.kill();
        motion = null;
        details.open = details.dataset.state === "open";
        gsap.set([fold, text], { clearProps: "all" });
      };
      // The browser opens it by itself for find in page.
      const sync = () => {
        if (motion || details.open === (details.dataset.state === "open"))
          return;
        say(details.open);
      };
      say(details.open);
      details.addEventListener("toggle", sync);
      gsap.matchMedia().add(lively, () => {
        still = false;
        return () => {
          still = true;
          if (motion) done();
        };
      });
      press.current = contextSafe!((event: MouseEvent) => {
        event.preventDefault();
        const open = details.dataset.state !== "open";
        say(open);
        if (still) return done();
        const fresh = !motion && open;
        motion?.kill();
        details.open = true;
        if (fresh) {
          gsap.set(fold, { height: 0 });
          gsap.set(text, { y: -10, opacity: 0 });
        }
        fold.style.overflow = "hidden";
        motion = gsap
          .timeline({ onComplete: done })
          .to(
            fold,
            {
              height: open ? "auto" : 0,
              duration: open ? 0.6 : 0.45,
              ease: settle,
            },
            0,
          )
          .to(
            text,
            {
              y: open ? 0 : -10,
              duration: open ? 0.7 : 0.45,
              ease: settle,
            },
            0,
          )
          .to(
            text,
            {
              opacity: open ? 1 : 0,
              duration: open ? 0.35 : 0.16,
              ease: "power1.out",
            },
            0,
          );
      });
      return () => {
        press.current = null;
        motion?.kill();
        details.removeEventListener("toggle", sync);
      };
    },
    { scope: root },
  );
  return (
    <details ref={root}>
      <summary onClick={(event) => press.current?.(event)}>
        {p.off}
        <span className="plus" aria-hidden />
      </summary>
      <div className="fold">
        <p>{p.hobbies}</p>
      </div>
    </details>
  );
}
