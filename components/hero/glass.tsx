"use client";
import { useEffect, useRef } from "react";

// How far in from the edge the glass bends, and how far it reaches for what it
// shows. Only the narrow bevel is drawn with it, so it can reach a long way.
const BEVEL = 24;
const REACH = 22;

/**
 * A displacement map for a rounded pane: flat in the middle, and near the rim
 * each pixel looks further inwards, as through the curved edge of a thick lens.
 * Red carries the horizontal offset and green the vertical; 128 is none.
 */
function bend(width: number, height: number, radius: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(width, height);
  const data = image.data;
  const halfW = width / 2,
    halfH = height / 2,
    r = Math.min(radius, halfW, halfH);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const px = x + 0.5 - halfW,
        py = y + 0.5 - halfH;
      // Signed distance to the rounded rectangle, and the way out of it.
      const qx = Math.abs(px) - (halfW - r),
        qy = Math.abs(py) - (halfH - r);
      let nx = 0,
        ny = 0,
        inside: number;
      if (qx > 0 && qy > 0) {
        const length = Math.hypot(qx, qy);
        inside = r - length;
        nx = (qx / length) * Math.sign(px);
        ny = (qy / length) * Math.sign(py);
      } else if (qx > qy) {
        inside = r - qx;
        nx = Math.sign(px);
      } else {
        inside = r - qy;
        ny = Math.sign(py);
      }
      const t = Math.max(0, 1 - Math.max(0, inside) / BEVEL);
      const amount = t * t * 127;
      data[i] = 128 - nx * amount;
      data[i + 1] = 128 - ny * amount;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/**
 * The material of the hero's pane. Its blur and rim are css and need no script.
 * The script adds two things: refraction at the rim, where the browser can run
 * an svg filter on a backdrop, and a highlight that follows the pointer across
 * every glass surface in the window.
 */
export function Glass() {
  const lens = useRef<HTMLSpanElement>(null);
  const filter = useRef<SVGFilterElement>(null);

  useEffect(() => {
    const el = lens.current!;
    const pane = el.parentElement!;
    // Safari and Firefox accept url() here and then draw no blur at all, so ask
    // for the engine by name.
    const chromium = (
      navigator as { userAgentData?: { brands: { brand: string }[] } }
    ).userAgentData?.brands.some((b) => b.brand === "Chromium");
    if (!chromium) return;
    const svg = filter.current!;
    const map = svg.querySelector("feImage")!;
    let timer = 0,
      width = 0,
      height = 0;
    function cast() {
      const radius = parseFloat(getComputedStyle(pane).borderTopLeftRadius);
      map.setAttribute("href", bend(width, height, radius));
      el.dataset.refract = "";
    }
    const size = new ResizeObserver(() => {
      const first = !width;
      width = pane.offsetWidth;
      height = pane.offsetHeight;
      for (const node of [svg, map]) {
        node.setAttribute("width", String(width));
        node.setAttribute("height", String(height));
      }
      // While the pane is growing the old map is stretched; redraw when it rests.
      clearTimeout(timer);
      if (first) cast();
      else timer = window.setTimeout(cast, 120);
    });
    size.observe(pane);
    return () => {
      size.disconnect();
      clearTimeout(timer);
      delete el.dataset.refract;
    };
  }, []);

  useEffect(() => {
    const hero = lens.current!.closest<HTMLElement>(".hero")!;
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      x = 0,
      y = 0,
      toX = 0,
      toY = 0,
      lit = false;
    function paint(time: number) {
      const k = 1 - Math.exp(-Math.min(0.05, (time - last) / 1000) * 11);
      last = time;
      x += (toX - x) * k;
      y += (toY - y) * k;
      // Read every box before writing to any of them.
      const panes = Array.from(
        hero.querySelectorAll<HTMLElement>("[data-glass]"),
        (pane) => [pane, pane.getBoundingClientRect()] as const,
      );
      for (const [pane, box] of panes) {
        pane.style.setProperty("--mx", Math.round(x - box.left) + "px");
        pane.style.setProperty("--my", Math.round(y - box.top) + "px");
      }
      frame =
        Math.abs(toX - x) + Math.abs(toY - y) > 0.6
          ? requestAnimationFrame(paint)
          : 0;
    }
    function move(event: PointerEvent) {
      if (still.matches) return;
      toX = event.clientX;
      toY = event.clientY;
      if (!lit) {
        lit = true;
        x = toX;
        y = toY;
        hero.dataset.lit = "";
      }
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(paint);
      }
    }
    function leave() {
      lit = false;
      delete hero.dataset.lit;
    }
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
      leave();
    };
  }, []);

  return (
    <>
      <span className="pane-lens" ref={lens} aria-hidden="true" />
      <span className="pane-rim" aria-hidden="true" />
      <span className="pane-light" aria-hidden="true" />
      <svg className="pane-defs" aria-hidden="true" width="0" height="0">
        <filter
          id="hero-lens"
          ref={filter}
          x="0"
          y="0"
          filterUnits="userSpaceOnUse"
          primitiveUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feImage x="0" y="0" preserveAspectRatio="none" result="map" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            scale={REACH * 2}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
    </>
  );
}
