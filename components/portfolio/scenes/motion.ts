import { demo } from "../../../content/scenes";
import {
  $,
  $$,
  at,
  blip,
  clamp,
  code,
  css,
  cursor,
  escape,
  flag,
  inOut,
  lerp,
  paint,
  path,
  show,
  typer,
  write,
  type Scene,
} from "./kit";
import { terrain } from "./terrain";

const expo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const backOut = (x: number) => 1 + 3 * (x - 1) ** 3 + 2 * (x - 1) ** 2;

/* The same move under two eases: the curve bends, the card obeys. */
const gsap: Scene = {
  length: 8,
  still: 2.9,
  mount(root) {
    const c = demo.gsap;
    const lines = [...c.head, c.eases[0], c.tail];
    root.innerHTML = `<div class="s-split gs">
      <div class="s-pane">${code(lines)}</div>
      <div class="gs-play s-grow">
        <svg viewBox="0 0 200 92" preserveAspectRatio="none">
          <path class="gs-axis" d="M6 6V80H196"/>
          <path class="gs-goal" d="M6 26H196"/>
          <path class="gs-curve"/>
          <path class="gs-head"/>
        </svg>
        <div class="gs-track">${"<i></i>".repeat(11)}<b></b></div>
      </div>
    </div>`;
    const block = $(root, ".s-code");
    const rows = $$(block, ".l");
    const curve = $<SVGPathElement>(root, ".gs-curve");
    const head = $<SVGPathElement>(root, ".gs-head");
    const ghosts = $$(root, ".gs-track i");
    const card = $(root, ".gs-track b");
    const track = $(root, ".gs-track");
    const runs = [1, 4.6];
    const long = 1.7;
    const point = (x: number, v: number) =>
      `${(6 + 190 * x).toFixed(1)} ${(80 - 54 * v).toFixed(1)}`;
    let shown = -1;
    return (t) => {
      const second = t >= 3.7;
      const which = second ? 1 : 0;
      if (which !== shown) {
        shown = which;
        rows[3].innerHTML = paint(c.eases[which]);
      }
      flag(rows[3], "data-run", t > 3.7 && t < 4.5);
      show(block, at(t, 0.1, 0.4), 8);
      const morph = at(t, 3.7, 0.7, inOut) * (1 - at(t, 7.4, 0.5, inOut));
      const ease = (x: number) => lerp(expo(x), backOut(x), morph);
      let d = "";
      for (let i = 0; i <= 40; i++)
        d += `${i ? "L" : "M"}${point(i / 40, ease(i / 40))}`;
      curve.setAttribute("d", d);
      const p = clamp((t - runs[which]) / long);
      const x = (v: number) =>
        v * (track.offsetWidth - card.offsetWidth) * 0.84;
      css(card, { translate: `${x(ease(p)).toFixed(1)}px 0` });
      // Equal steps of time, so the gaps between them are the ease itself.
      ghosts.forEach((ghost, i) => {
        const step = i / 10;
        css(ghost, {
          translate: `${x(ease(step)).toFixed(1)}px 0`,
          opacity: p >= step && p > 0 ? (0.14 + 0.3 * step).toFixed(2) : 0,
        });
      });
      head.setAttribute(
        "d",
        p > 0 && p < 1 ? `M${point(p, ease(p))}h.01` : "M-9 -9h.01",
      );
    };
  },
};

/* Dragged by hand, let go, and a spring brings it home. */
const motion: Scene = {
  length: 8,
  still: 3.1,
  mount(root) {
    const c = demo.motion;
    root.innerHTML = `<div class="s-split mo">
      <div class="s-pane">${code(c.code)}</div>
      <div class="mo-arena s-grow">
        <span class="mo-home"></span>
        <span class="mo-card">${c.card}</span>
        <svg viewBox="0 0 200 60" preserveAspectRatio="none"><path class="gs-goal" d="M0 30H200"/><path class="gs-curve"/></svg>
        <span class="s-label">${c.trace}</span>
        ${cursor()}
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const arena = $(root, ".mo-arena");
    const card = $(root, ".mo-card");
    const trace = $<SVGPathElement>(root, ".gs-curve");
    const pointer = $(root, ".s-cursor");
    // [grabbed, released, pulled to]
    const drags = [
      [1.5, 2.8, 1],
      [4.6, 5.9, -1],
    ];
    const at_ = (t: number) => {
      for (let i = drags.length - 1; i >= 0; i--) {
        const [grab, free, way] = drags[i];
        if (t < grab) continue;
        if (t < free) return way * at(t, grab, free - grab - 0.15, inOut);
        const s = t - free;
        return way * Math.exp(-4.2 * s) * Math.cos(13 * s);
      }
      return 0;
    };
    const rest = path(pointer, arena, [
      [0, [0.9, 0.95]],
      [1.4, card],
      [3.7, [0.8, 0.8]],
      [4.5, card],
      [7.2, [0.9, 0.95]],
    ]);
    return (t) => {
      t_.reveal(at(t, 0.2, 1.3, (x) => x) * t_.total);
      const reach = Math.max(0, (arena.offsetWidth - card.offsetWidth) / 2 - 4);
      const x = at_(t) * reach;
      const held = drags.find(([grab, free]) => t >= grab && t < free);
      let press = 0;
      for (const [grab, free] of drags)
        press += at(t, grab, 0.15) - at(t, free, 0.15);
      css(card, {
        translate: `${x.toFixed(1)}px 0`,
        scale: (1 - 0.07 * press).toFixed(3),
        rotate: `${(x * 0.06).toFixed(2)}deg`,
      });
      flag(card, "data-held", !!held);
      if (held)
        pointer.style.transform = `translate(${(card.offsetLeft + card.offsetWidth / 2 + x).toFixed(1)}px, ${(card.offsetTop + card.offsetHeight / 2).toFixed(1)}px)`;
      else rest(t);
      let d = "";
      const end = clamp(t / 7.6) * 200;
      for (let px = 0; px <= end; px += 2)
        d += `${px ? "L" : "M"}${px} ${(30 - at_((px / 200) * 7.6) * 24).toFixed(1)}`;
      trace.setAttribute("d", d || "M0 30");
    };
  },
};

/* A film made of code: the playhead runs, the frame follows, it renders. */
const remotion: Scene = {
  length: 8.5,
  still: 4.6,
  mount(root) {
    const c = demo.remotion;
    root.innerHTML = `<div class="rm">
      <div class="rm-top">
        <div class="rm-view"><i class="rm-sun"></i><span class="rm-far"></span><span class="rm-near"></span><b>${c.title
          .split(" ")
          .map((word) => `<span>${escape(word)}</span>`)
          .join(" ")}</b></div>
        <div class="rm-side">${code(c.code)}<p>${c.frame} <b></b> / 150</p><p class="rm-out"><span></span><i><b></b></i></p></div>
      </div>
      <div class="rm-time">${c.tracks.map((name, i) => `<div><span>${name}</span><i><b style="--from:${[0, 0.12, 0.36][i]};--to:${[1, 0.92, 0.8][i]}"></b></i></div>`).join("")}<em></em></div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const sun = $(root, ".rm-sun");
    const far = $(root, ".rm-far");
    const near = $(root, ".rm-near");
    const words = $$(root, ".rm-view b span");
    const count = $(root, ".rm-side p b");
    const out = $(root, ".rm-out span");
    const bar = $(root, ".rm-out i");
    const done = $(bar, "b");
    const head = $(root, ".rm-time em");
    const track = $(root, ".rm-time i");
    return (t) => {
      t_.reveal(at(t, 0.1, 0.7, (x) => x) * t_.total);
      const p = clamp((t - 0.8) / 4.6);
      const frame = Math.round(p * 150);
      write(count, String(frame).padStart(3, "0"));
      css(head, {
        translate: `${(track.offsetLeft + p * track.offsetWidth).toFixed(1)}px 0`,
      });
      css(sun, { translate: `0 ${((1 - inOut(p)) * 34).toFixed(1)}px` });
      css(far, { translate: `${(-12 * p).toFixed(1)}px 0` });
      css(near, { translate: `${(14 * p - 8).toFixed(1)}px 0` });
      words.forEach((word, i) => show(word, at(p, 0.4 + i * 0.1, 0.16), 12));
      const render = clamp((t - 5.8) / 1.4);
      write(out, render >= 1 ? `✓ ${c.file}` : c.render);
      css(done, { scale: `${render.toFixed(3)} 1` });
      show(out.parentElement!, at(t, 5.6, 0.3), 5);
    };
  },
};

/* Real WebGL: a little island lit by a sun that goes round it. */
const webgl: Scene = {
  length: 14,
  still: 3,
  endless: true,
  mount(root) {
    const c = demo.webgl;
    root.innerHTML = `<div class="s-split gl">
      <div class="s-pane">${code(c.code)}</div>
      <div class="gl-view s-grow"><span class="s-label">${c.note}</span></div>
    </div>`;
    const view = $(root, ".gl-view");
    const island = terrain();
    if (island) view.prepend(island.canvas);
    const t_ = typer($(root, ".s-code"));
    return (t) => {
      t_.reveal(at(t, 0.2, 2.4, (x) => x) * t_.total);
      // The line that does the lighting glows as the sun comes round.
      const lit = blip(t % 3.5, 1.4, 1.4);
      t_.lines.forEach((line, i) =>
        flag(line, "data-run", t > 2.8 && lit > 0.2 && (i === 1 || i === 2)),
      );
      island?.draw((t / 14) * Math.PI * 2);
    };
  },
};

export const motionScenes = { gsap, motion, remotion, webgl };
