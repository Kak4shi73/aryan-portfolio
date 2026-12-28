import { demo } from "../../../content/scenes";
import {
  $,
  $$,
  at,
  back,
  blip,
  clamp,
  code,
  css,
  cursor,
  escape,
  flag,
  inOut,
  lerp,
  path,
  show,
  spell,
  typer,
  write,
  type Scene,
} from "./kit";

/* The error is underlined where it is, then put right. */
const typescript: Scene = {
  length: 8,
  still: 3.9,
  mount(root) {
    const c = demo.typescript;
    root.innerHTML = `<div class="s-split">
      <div class="s-pane s-grow">${code(c.code)}</div>
      <div class="ts-side">
        <div class="ts-shape"><b>Trail</b><span>name<em>string</em></span><span class="ts-km">km<em>number</em></span></div>
        <div class="ts-diag"><i></i><span></span></div>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const piece = t_.piece(6, c.wrong);
    const value = t_.lines[6].children[piece] as HTMLElement;
    value.classList.add("ts-value");
    const diag = $(root, ".ts-diag");
    const words = $(diag, "span");
    const km = $(root, ".ts-km");
    return (t) => {
      const fixed = t >= 4.6;
      t_.swap(6, piece, fixed ? c.right : c.wrong);
      t_.reveal(at(t, 0.2, 2.1, (x) => x) * t_.total);
      css(value, { "--w": fixed ? 1 - at(t, 4.6, 0.4) : at(t, 2.5, 0.5) });
      flag(value, "data-changed", t >= 4.6 && t < 5.4);
      write(words, fixed ? c.ok : c.error);
      flag(diag, "data-ok", fixed);
      // It leaves and comes back as the other message.
      const appear = at(t, 2.9, 0.4) - at(t, 4.35, 0.25) + at(t, 4.75, 0.4);
      show(diag, clamp(appear), 8);
      flag(km, "data-bad", t >= 2.9 && !fixed);
      flag(km, "data-ok", fixed);
    };
  },
};

/* A click goes round the event loop and comes out as a row. */
const javascript: Scene = {
  length: 8,
  still: 6.6,
  mount(root) {
    const c = demo.javascript;
    root.innerHTML = `<div class="s-split">
      <div class="s-pane">${code(c.code)}</div>
      <div class="js-run">
        <span class="js-btn">${escape(c.button)}</span>
        <div class="js-loop">
          <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24"/><circle class="js-dot" r="5"/></svg>
          <span class="s-label">${c.loop}</span>
        </div>
        <ul>${demo.trails
          .slice(0, 2)
          .map(([name]) => `<li>${name}</li>`)
          .join("")}</ul>
        ${cursor()}
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const run = $(root, ".js-run");
    const button = $(root, ".js-btn");
    const dot = $<SVGElement>(root, ".js-dot");
    const rows = $$(root, "li");
    const move = path($(root, ".s-cursor"), run, [
      [0, [0.85, 0.9]],
      [2.6, button],
      [4.2, [0.7, 0.55]],
      [5, button],
      [7, [0.85, 0.9]],
    ]);
    const clicks = [2.6, 5];
    return (t) => {
      t_.reveal(at(t, 0.2, 1.8, (x) => x) * t_.total);
      move(t);
      let press = 0;
      let turn = -1;
      let running = false;
      for (const click of clicks) {
        press += blip(t, click, 0.3);
        if (t > click + 0.1 && t < click + 0.9)
          turn = inOut((t - click - 0.1) / 0.8);
        if (t > click + 0.85 && t < click + 1.6) running = true;
      }
      css(button, { scale: (1 - 0.07 * press).toFixed(3) });
      const angle = Math.max(0, turn) * Math.PI * 2 - Math.PI / 2;
      dot.setAttribute("cx", (32 + 24 * Math.cos(angle)).toFixed(2));
      dot.setAttribute("cy", (32 + 24 * Math.sin(angle)).toFixed(2));
      css(dot, { opacity: turn < 0 ? 0 : 1 });
      t_.lines.forEach((line, i) =>
        flag(line, "data-run", running && (i === 2 || i === 3)),
      );
      rows.forEach((row, i) =>
        show(row, at(t, clicks[i] + 1.05, 0.45), 0, -12),
      );
    };
  },
};

/* Each line of markup puts its element on the page. */
const html5: Scene = {
  length: 8,
  still: 6,
  mount(root) {
    const c = demo.html5;
    root.innerHTML = `<div class="s-split">
      <div class="s-pane">${code(c.code)}</div>
      <div class="s-win s-grow">
        <div class="s-bar"><i></i><i></i><i></i><span>${c.address}</span></div>
        <div class="h-page">
          <b class="h-title">${c.title}</b>
          <span class="h-img"></span>
          <span class="h-text">${c.text}</span>
          <span class="h-button">${c.button}</span>
          <span class="h-box"><em></em></span>
        </div>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const parts = [".h-title", ".h-img", ".h-text", ".h-button"].map((name) =>
      $(root, name),
    );
    const tags = ["h1", "img", "p", "button"];
    const box = $(root, ".h-box");
    const label = $(box, "em");
    // When each line has been typed in full, in characters.
    let sum = 0;
    const ends = c.code.map((line) => (sum += line.length + 1) - 1);
    const rate = t_.total / 3.8;
    const when = [1, 2, 3, 4].map((line) => 0.2 + ends[line] / rate);
    return (t) => {
      t_.reveal((t - 0.2) * rate);
      parts.forEach((part, i) => show(part, at(t, when[i], 0.45), 10));
      let now = -1;
      when.forEach((time, i) => {
        if (t >= time) now = i;
      });
      show(box, now < 0 ? 0 : 1 - at(t, when[3] + 1.4, 0.4), 0);
      if (now < 0) return;
      const from = parts[Math.max(0, now - 1)];
      const to = parts[now];
      const p = at(t, when[now], 0.35, inOut);
      css(box, {
        left: `${lerp(from.offsetLeft, to.offsetLeft, p) - 3}px`,
        top: `${lerp(from.offsetTop, to.offsetTop, p) - 3}px`,
        width: `${lerp(from.offsetWidth, to.offsetWidth, p) + 6}px`,
        height: `${lerp(from.offsetHeight, to.offsetHeight, p) + 6}px`,
      });
      write(label, tags[now]);
    };
  },
};

/* Values scrub in the rule, and the shape follows them. */
const cssScene: Scene = {
  length: 8,
  still: 6.4,
  mount(root) {
    const c = demo.css;
    const rule = (name: string) =>
      `<div class="l">  <span class="f">${name}</span><span class="p">: </span><b></b><span class="p">;</span></div>`;
    root.innerHTML = `<div class="s-split">
      <div class="s-pane"><div class="s-code">
        <div class="l"><span class="t">${c.selector}</span></div>
        ${rule(c.turn)}${rule(c.radius)}${rule(c.fill)}${rule(c.glow)}
        <div class="l">${c.close}</div>
      </div></div>
      <div class="css-sky s-grow"><i class="css-sun"></i><span class="css-far"></span><span class="css-near"></span></div>
    </div>`;
    const lines = $$(root, ".l").slice(1, 5);
    const values = lines.map((line) => $(line, "b"));
    const sun = $(root, ".css-sun");
    const starts = [0.9, 2.3, 3.7, 5];
    return (t) => {
      // Set, held, and eased back for the next time round.
      const undo = 1 - at(t, 7.2, 0.7, inOut);
      const [turn, round, warm, glow] = starts.map(
        (start) => at(t, start, 0.9, inOut) * undo,
      );
      write(values[0], `${Math.round(45 * turn)}deg`);
      write(values[1], `${Math.round(8 + 42 * round)}%`);
      write(values[2], warm > 0.5 ? "gold" : "tomato");
      write(values[3], glow < 0.02 ? "none" : `0 0 ${Math.round(46 * glow)}px`);
      lines.forEach((line, i) =>
        flag(line, "data-run", t >= starts[i] && t < starts[i] + 1.1),
      );
      css(sun, {
        rotate: `${(45 * turn).toFixed(1)}deg`,
        "border-radius": `${(8 + 42 * round).toFixed(1)}%`,
        "background-color": `color-mix(in srgb, #ffc94a ${(warm * 100).toFixed(1)}%, #fa502a)`,
        "box-shadow": `0 0 ${(46 * glow).toFixed(1)}px ${(8 * glow).toFixed(1)}px #ffc94a80`,
        translate: `0 ${(-14 * glow).toFixed(1)}px`,
      });
    };
  },
};

/* One card's state changes, and only that card draws again. */
const react: Scene = {
  length: 8,
  still: 3.4,
  mount(root) {
    const c = demo.react;
    const node = (x: number, y: number, label: string, extra = "") =>
      `<g class="r-node ${extra}" transform="translate(${x} ${y})"><rect class="r-ring" x="-44" y="-13" width="88" height="26" rx="8"/><rect x="-44" y="-13" width="88" height="26" rx="8"/><text y="4">${label}</text></g>`;
    const xs = [62, 160, 258];
    root.innerHTML = `<div class="s-split">
      <div class="s-pane">${code(c.code)}</div>
      <svg class="r-tree s-grow" viewBox="0 0 320 184">
        <path d="M160 31V44H84V55M160 44H216V55M216 81V98H62V113M160 98V113M216 98H258V113"/>
        ${node(160, 18, c.app)}${node(84, 68, c.head)}${node(216, 68, c.list)}
        ${xs.map((x) => node(x, 126, c.card, "r-card")).join("")}
        ${xs.map((x) => `<path class="r-star" transform="translate(${x} 158)" d="m0-11 3.2 6.8 7.3.9-5.4 5 1.4 7.3L0 5.4-6.5 9l1.4-7.3-5.4-5 7.3-.9z"/>`).join("")}
        <text class="r-note" x="160" y="182">${c.note}</text>
        <path class="r-cursor" d="M0 0v15l4-3.6 2.6 6 3-1.3-2.6-5.9h5.5z"/>
      </svg>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const cards = $$<SVGElement>(root, ".r-card");
    const stars = $$<SVGElement>(root, ".r-star");
    const rings = cards.map((card) => $<SVGElement>(card, ".r-ring"));
    const pointer = $<SVGElement>(root, ".r-cursor");
    const note = $<SVGElement>(root, ".r-note");
    const clicks: [number, number][] = [
      [2.2, 1],
      [4.2, 2],
      [6.2, 1],
    ];
    return (t) => {
      t_.reveal(at(t, 0.2, 1.5, (x) => x) * t_.total);
      const saved = [false, false, false];
      let x = 300;
      let y = 178;
      let from = 1.2;
      cards.forEach((card) => flag(card, "data-on", false));
      for (const [when, i] of clicks) {
        const p = at(t, from, when - from - 0.05, inOut);
        x = lerp(x, xs[i] + 3, p);
        y = lerp(y, 160, p);
        from = when + 0.6;
        if (t >= when) saved[i] = !saved[i];
        const flash = clamp((t - when) / 0.8);
        if (t >= when && flash < 1) {
          flag(cards[i], "data-on", true);
          css(rings[i], {
            opacity: (1 - flash).toFixed(3),
            scale: (1 + 0.28 * flash).toFixed(3),
          });
        }
      }
      rings.forEach((ring, i) => {
        if (!cards[i].hasAttribute("data-on")) css(ring, { opacity: 0 });
      });
      stars.forEach((star, i) => flag(star, "data-saved", saved[i]));
      pointer.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${y.toFixed(1)})`,
      );
      css(note, { opacity: at(t, 2.6, 0.5) });
      t_.lines.forEach((line, i) =>
        flag(
          line,
          "data-run",
          (i === 1 || i === 2) &&
            clicks.some(([when]) => t >= when && t < when + 0.7),
        ),
      );
    };
  },
};

/* A file in the tree becomes a route, and the route streams in. */
const nextdotjs: Scene = {
  length: 8.5,
  still: 7,
  mount(root) {
    const c = demo.nextdotjs;
    root.innerHTML = `<div class="s-split nx">
      <ul class="s-pane nx-tree">${c.tree
        .map((name, i) => `<li style="--d:${[0, 1, 1, 2, 3][i]}">${name}</li>`)
        .join("")}</ul>
      <div class="s-win s-grow">
        <div class="s-bar"><i></i><i></i><i></i><span></span></div>
        <div class="nx-page">
          <div class="nx-head"><b>${c.brand}</b><i></i><i></i></div>
          <div class="nx-body">
            <div class="nx-bones"><i></i><i></i><i></i></div>
            <div class="nx-real">
              <b>${c.title}</b><span class="nx-img"></span>
              <p>${demo.trails
                .slice(0, 3)
                .map(([name, km]) => `<span>${name}<em>${km} km</em></span>`)
                .join("")}</p>
            </div>
          </div>
          <span class="nx-stamp">${c.server}</span>
        </div>
      </div>
    </div>`;
    const rows = $$(root, "li");
    const address = $(root, ".s-bar span");
    const head = $(root, ".nx-head");
    const bones = $(root, ".nx-bones");
    const real = $(root, ".nx-real");
    const blocks = [...real.children] as HTMLElement[];
    const stamp = $(root, ".nx-stamp");
    return (t) => {
      rows.forEach((row, i) => show(row, at(t, 0.1 + i * 0.09, 0.3), 0, -8));
      spell(address, c.path, (t - 0.9) * 20);
      flag(rows[3], "data-on", t > 2.1);
      flag(rows[1], "data-layout", t > 2.6);
      flag(rows[4], "data-page", t > 3.2);
      show(head, at(t, 2.6, 0.4), -8);
      flag(head, "data-layout", t > 2.6 && t < 4);
      show(bones, at(t, 1.2, 0.35) - at(t, 4.4, 0.3), 0);
      css(bones, { "--x": `${((t * 110) % 200) - 100}%` });
      blocks.forEach((block, i) => show(block, at(t, 4.4 + i * 0.35, 0.45), 8));
      flag(real, "data-page", t > 3.2 && t < 6);
      show(stamp, at(t, 5.6, 0.35, back), 8);
    };
  },
};

/* The card takes on one utility at a time, then meets a wider screen. */
const tailwindcss: Scene = {
  length: 9,
  still: 7.6,
  mount(root) {
    const c = demo.tailwindcss;
    root.innerHTML = `<div class="tw">
      <div class="tw-area">
        <div class="tw-card"><i class="tw-pad"></i><span class="tw-img"></span><b>${c.title}</b><em>${c.meta}</em></div>
        <span class="tw-width"><span></span></span>
      </div>
      <p class="tw-classes">${c.classes.map((name) => `<span>${escape(name)}</span>`).join("")}</p>
    </div>`;
    const area = $(root, ".tw-area");
    const card = $(root, ".tw-card");
    const [guide, image, title, meta] = [...card.children] as HTMLElement[];
    const chips = $$(root, ".tw-classes span");
    const width = $(root, ".tw-width");
    const label = $(width, "span");
    const when = [0.8, 1.7, 2.6, 3.5, 4.4, 5.6];
    return (t) => {
      // No rewind: the loop's own fade takes it back to the start.
      const [pad, round, fill, lift, gap, wide] = when.map((time) =>
        at(t, time, 0.55, inOut),
      );
      chips.forEach((chip, i) => flag(chip, "data-on", t >= when[i]));
      const p = 14 * pad;
      const g = 2 + 10 * gap;
      const w = lerp(112, 204, wide) + 2 * p;
      const imageW = lerp(112, 76, wide);
      const imageH = lerp(54, 56, wide);
      const tall = lerp(54 + 2 * g + 32, 56, wide);
      const h = tall + 2 * p;
      const left = (area.offsetWidth - w) / 2;
      css(card, {
        left: `${left.toFixed(1)}px`,
        top: `${((area.offsetHeight - 16 - h) / 2).toFixed(1)}px`,
        width: `${w.toFixed(1)}px`,
        height: `${h.toFixed(1)}px`,
        "border-radius": `${(16 * round).toFixed(1)}px`,
        "--fill": `${(100 * fill).toFixed(1)}%`,
        "box-shadow": `0 ${(14 * lift).toFixed(1)}px ${(28 * lift).toFixed(1)}px -6px rgb(0 0 0 / ${(0.75 * lift).toFixed(2)}), 0 0 ${(30 * lift).toFixed(1)}px rgb(56 189 248 / ${(0.35 * lift).toFixed(2)})`,
      });
      css(image, {
        left: `${p}px`,
        top: `${p}px`,
        width: `${imageW}px`,
        height: `${imageH}px`,
        "border-radius": `${8 * round}px`,
      });
      // The words cross from under the picture to beside it while out of sight,
      // so that they never slide over it.
      const beside = wide > 0.5;
      const tx = beside ? p + imageW + g : p;
      const ty = beside ? p + 10 : p + imageH + g;
      const ink = Math.max(0, Math.abs(wide - 0.5) * 4 - 1).toFixed(3);
      css(title, { left: `${tx}px`, top: `${ty}px`, opacity: ink });
      css(meta, {
        left: `${tx}px`,
        top: `${ty + 17 + 2 * gap}px`,
        opacity: (+ink * 0.7).toFixed(3),
      });
      css(guide, {
        inset: `${p}px`,
        opacity: (blip(t, when[0], 1.2) * 0.9).toFixed(3),
      });
      css(width, { width: `${w}px` });
      write(label, beside ? c.wide : c.narrow);
      show(width, at(t, 5, 0.4), 6);
    };
  },
};

/* A menu worked entirely from the keyboard, and what it tells a reader. */
const radixui: Scene = {
  length: 8,
  still: 3,
  mount(root) {
    const c = demo.radixui;
    root.innerHTML = `<div class="rx">
      <div class="rx-ui">
        <span class="rx-trigger">${c.trigger}<i></i></span>
        <div class="rx-menu"><span class="rx-focus"></span>${c.items.map((item) => `<span>${item}</span>`).join("")}</div>
        <span class="rx-toast">✓ ${c.done}</span>
        <kbd></kbd>
      </div>
      <dl class="rx-aria s-pane">${c.names.map((name) => `<div><dt>${name}</dt><dd></dd></div>`).join("")}</dl>
    </div>`;
    const trigger = $(root, ".rx-trigger");
    const menu = $(root, ".rx-menu");
    const ring = $(root, ".rx-focus");
    const items = $$(menu, "span:not(.rx-focus)");
    const values = $$(root, "dd");
    const toast = $(root, ".rx-toast");
    const key = $<HTMLElement>(root, "kbd");
    const presses = [1.1, 2.6, 4.1];
    return (t) => {
      const open = at(t, presses[0], 0.28) - at(t, presses[2] + 0.15, 0.2);
      css(menu, {
        opacity: open.toFixed(3),
        scale: (0.9 + 0.1 * open).toFixed(3),
      });
      const step = at(t, presses[1], 0.22);
      css(ring, {
        translate: `0 ${(step * items[0].offsetHeight).toFixed(1)}px`,
      });
      items.forEach((item, i) =>
        flag(item, "data-on", i === (step > 0.5 ? 1 : 0)),
      );
      const isOpen = t >= presses[0] && t < presses[2];
      flag(trigger, "data-focus", !isOpen);
      write(values[0], String(isOpen));
      write(values[1], isOpen ? "menu" : "button");
      write(
        values[2],
        isOpen ? c.items[t >= presses[1] ? 1 : 0].toLowerCase() : c.closed,
      );
      values.forEach((value, i) =>
        flag(
          value,
          "data-new",
          presses.some((p, j) => t >= p && t < p + 0.5 && (j !== 1 || i === 2)),
        ),
      );
      const last = presses.findLastIndex((p) => t >= p - 0.1);
      write(key, c.keys[Math.max(0, last)]);
      show(key, last < 0 ? 0 : 1 - at(t, presses[last] + 0.6, 0.3), 0);
      css(key, {
        scale: (1 - 0.12 * blip(t, presses[Math.max(0, last)], 0.25)).toFixed(
          3,
        ),
      });
      show(toast, at(t, 4.5, 0.4, back) - at(t, 7, 0.4), 10);
    };
  },
};

/* A component is copied in, then reshaped until it is one's own. */
const shadcnui: Scene = {
  length: 8.5,
  still: 7,
  mount(root) {
    const c = demo.shadcnui;
    root.innerHTML = `<div class="sh">
      <div class="sh-top"><div class="s-code"><div class="l"><span class="c">$ </span><span></span></div></div><span class="sh-file">${c.file}</span></div>
      <div class="sh-stage"><span class="sh-button"><b>${c.plain}</b><b>${c.mine}</b></span><em>${c.yours}</em></div>
      <div class="sh-knobs">${c.knobs.map((name) => `<div><span>${name}</span><i><b></b></i></div>`).join("")}</div>
    </div>`;
    const command = $$(root, ".l span")[1];
    const file = $(root, ".sh-file");
    const button = $(root, ".sh-button");
    const [plain, mine] = $$(button, "b");
    const fills = $$(root, ".sh-knobs i");
    const knobs = $$(root, ".sh-knobs > div");
    const yours = $(root, "em");
    const when = [2.6, 3.7, 4.8];
    return (t) => {
      spell(command, c.command, (t - 0.2) * 20);
      show(file, at(t, 1.5, 0.5, back), -26);
      show(button, at(t, 2, 0.4), 10);
      const [round, size, colour] = when.map((time) => at(t, time, 0.8, inOut));
      css(button, {
        "border-radius": `${(6 + 18 * round).toFixed(1)}px`,
        padding: `${(7 + 5 * size).toFixed(1)}px ${(14 + 16 * size).toFixed(1)}px`,
        "font-size": `${(13 + 2.5 * size).toFixed(2)}px`,
        "--mine": `${(colour * 100).toFixed(1)}%`,
      });
      css(plain, { opacity: 1 - at(t, 5, 0.3) });
      css(mine, { opacity: at(t, 5.2, 0.3) });
      [round, size, colour].forEach((value, i) => {
        css(fills[i], { "--p": (0.2 + 0.65 * value).toFixed(3) });
        flag(knobs[i], "data-on", t >= when[i] && t < when[i] + 0.9);
      });
      show(yours, at(t, 6, 0.5), 6);
    };
  },
};

export const interfaceScenes = {
  typescript,
  javascript,
  html5,
  css: cssScene,
  react,
  nextdotjs,
  tailwindcss,
  radixui,
  shadcnui,
};
