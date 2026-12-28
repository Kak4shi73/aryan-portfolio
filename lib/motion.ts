"use client";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// The page moves like its cat: jumps follow a real arc, arrivals settle without a
// bounce, and one orange mark lands last. The same values are in globals.css.
gsap.registerPlugin(useGSAP, ScrollTrigger);
export const settle = "expo.out";
export const rise = "power1.out";
export const fall = "power1.in";
export const calm = "(prefers-reduced-motion: reduce)";
export const lively = "(prefers-reduced-motion: no-preference)";
/** One hop: up and down in equal halves, like the cat in the game. */
export function hop(target: gsap.TweenTarget, height = 8, half = 0.14) {
  return gsap
    .timeline()
    .to(target, { y: -height, duration: half, ease: rise, overwrite: "auto" })
    .to(target, { y: 0, duration: half, ease: fall });
}
export const phone = "(max-width: 600px)";
/** Seconds. */
export const time = {
  press: 0.09, // a squash, a blink closing
  quick: 0.2, // a glyph, a small change of state
  move: 0.45, // one thing travelling to its place
  arrive: 0.9, // a heading
  draw: 1.2, // a rule
} as const;
export { gsap, useGSAP, ScrollTrigger };
