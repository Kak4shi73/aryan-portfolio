"use client";
import { useRef } from "react";
import { siGithub, siX } from "simple-icons";
import localFont from "next/font/local";
import { portfolio as copy } from "../../content/portfolio";
import { site } from "../../content/site";
import { gsap, lively, phone, ScrollTrigger, useGSAP } from "../../lib/motion";
import { Dusk } from "../dusk/dusk";
import { Details } from "./details";
import "./contact.css";

const greeting = localFont({
  src: [
    {
      path: "../../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-standard-normal.woff2",
      weight: "400 900",
      style: "normal",
    },
    {
      path: "../../node_modules/@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-standard-italic.woff2",
      weight: "400 900",
      style: "italic",
    },
  ],
  preload: false,
  adjustFontFallback: "Times New Roman",
});

function SignOff() {
  return (
    <svg
      className="signature signed"
      role="img"
      aria-label={site.name}
      viewBox="0 0 246 111"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="ink"
        pathLength="1"
        d="M7 77C21 61 75 6 82 10C87 13 44 91 64 78L79 66"
      />
      <path className="ink" pathLength="1" d="M5 61Q49 48 102 42" />
      <path
        className="ink"
        pathLength="1"
        d="M65 77Q84 60 89 51L78 73Q99 42 105 50Q103 62 116 51C84 98 133 46 134 45C125 68 111 100 96 101C79 102 125 68 149 54C166 41 165 37 151 43C137 49 130 83 166 40C145 82 182 43 184 39L172 62C220 9 161 84 227 43"
      />
      <path
        className="ink flourish"
        pathLength="1"
        d="M30 93Q121 71 236 66Q194 68 165 76"
      />
      <circle
        className="dot"
        cx="231"
        cy="45"
        r="3.7"
        fill="var(--accent)"
        stroke="none"
      />
    </svg>
  );
}

/** The lake's window opens as the page reaches its end, and closes on the way up. */
function useOpening() {
  const footer = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add({ lively, small: phone }, (context) => {
        if (!context.conditions!.lively) return;
        const lake = footer.current!.querySelector<HTMLElement>(".lake")!;
        const sides = context.conditions!.small ? 3 : 7;
        const top = (el: Element) => el.getBoundingClientRect().top + scrollY;
        gsap.fromTo(
          lake.querySelector(".dusk"),
          { clipPath: `inset(6% ${sides}% 0% ${sides}% round 40px)` },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: {
              trigger: lake,
              start: "clamp(top bottom)",
              // Fully open 60% up the screen, and in any case where a jump to
              // the footer lands or where the page stops.
              end: () =>
                Math.min(
                  top(lake) - innerHeight * 0.4,
                  top(footer.current!) -
                    parseFloat(
                      getComputedStyle(footer.current!).scrollMarginTop,
                    ),
                  ScrollTrigger.maxScroll(window),
                ) - 2,
              scrub: true,
            },
          },
        );
        // Anything above that changes height moves the end of the page.
        let height = document.body.offsetHeight;
        const later = gsap
          .delayedCall(0.2, () => ScrollTrigger.refresh())
          .pause();
        const size = new ResizeObserver(() => {
          if (document.body.offsetHeight === height) return;
          height = document.body.offsetHeight;
          later.restart(true);
        });
        size.observe(document.body);
        return () => size.disconnect();
      });
    },
    { scope: footer },
  );
  return footer;
}

export function Contact() {
  const footer = useOpening();
  return (
    <footer id="contact" className="block" ref={footer}>
      <div className="farewell">
        <div>
          <h2 className={greeting.className}>
            {copy.say} <i>{copy.hello}</i>
            <span>.</span>
          </h2>
          <div className="contacts">
            <a
              href={"mailto:" + copy.email}
              aria-label={copy.mail}
              data-glance=""
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <rect x="1.5" y="4" width="21" height="16" rx="3.5" />
                <path
                  d="m3.5 6.7 7.2 5.5q1.3 1 2.6 0l7.2-5.5"
                  fill="none"
                  stroke="white"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
            </a>
            {[
              [
                siGithub.path,
                "https://github.com/" + copy.account,
                copy.github,
              ],
              [siX.path, "https://x.com/" + copy.x, copy.network],
            ].map(([path, url, name]) => (
              <a href={url} key={name} aria-label={name} data-glance="">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={path} />
                </svg>
              </a>
            ))}
          </div>
        </div>
        <SignOff />
      </div>
      <Dusk />
      <Details />
    </footer>
  );
}
