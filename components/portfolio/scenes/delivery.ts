import { demo } from "../../../content/scenes";
import {
  $,
  $$,
  at,
  back,
  blip,
  code,
  css,
  cursor,
  escape,
  flag,
  inOut,
  path,
  show,
  spell,
  typer,
  write,
  type Scene,
} from "./kit";

/* Commands on one side of the glass, the graph they draw on the other. */
const git: Scene = {
  length: 9.5,
  still: 8,
  mount(root) {
    const c = demo.git;
    const dot = (x: number, y: number, name = "") =>
      `<g transform="translate(${x} ${y})"><circle class="gt-dot ${name}" r="7"/></g>`;
    root.innerHTML = `<div class="gt">
      <svg viewBox="0 0 340 96">
        <path class="gt-main" pathLength="1" d="M14 68H326"/>
        <path class="gt-branch" pathLength="1" d="M82 68C108 68 104 26 134 26H214"/>
        <path class="gt-merge" pathLength="1" d="M214 26C248 26 244 68 272 68"/>
        ${dot(30, 68)}${dot(82, 68)}${dot(150, 26, "gt-b")}${dot(214, 26, "gt-b")}${dot(272, 68)}
        <text x="30" y="91">${c.main}</text><text class="gt-name" x="252" y="22">${c.branch}</text>
        <g class="gt-head"><rect x="-22" y="-8" width="44" height="16" rx="8"/><text y="3.5">HEAD</text></g>
      </svg>
      <div class="s-pane gt-term"><div class="gt-window"><div>${code(c.commands.map((line) => `$ ${line}`))}</div></div></div>
    </div>`;
    const lines = $$(root, ".gt-term .l");
    const roll = $(root, ".gt-window > div");
    const window_ = $(root, ".gt-window");
    const full = c.commands.map((line) => `$ ${line}`);
    lines.forEach((line, i) => (line.textContent = full[i]));
    const branch = $<SVGPathElement>(root, ".gt-branch");
    const merge = $<SVGPathElement>(root, ".gt-merge");
    const main = $<SVGPathElement>(root, ".gt-main");
    const dots = $$<SVGElement>(root, ".gt-dot");
    const name = $<SVGElement>(root, ".gt-name");
    const head = $<SVGElement>(root, ".gt-head");
    const starts = [0.3, 1.9, 3.4, 4.9, 6.2];
    return (t) => {
      let shown = 0;
      lines.forEach((line, i) => {
        spell(line, full[i], (t - starts[i]) * 34);
        flag(line, "data-caret", t >= starts[i] && t < starts[i] + 1.3);
        shown += at(t, starts[i] - 0.1, 0.3);
      });
      // The newest command stays in view.
      const high = lines[0].offsetHeight;
      const room = window_.clientHeight;
      css(roll, {
        translate: `0 ${-Math.max(0, shown * high - room).toFixed(1)}px`,
      });
      const draw = (element: SVGPathElement, p: number) =>
        css(element, { "stroke-dashoffset": (1 - p).toFixed(3) });
      draw(main, at(t, 0.1, 0.8, inOut));
      draw(branch, at(t, 1.1, 0.7, inOut));
      draw(merge, at(t, 6.9, 0.7, inOut));
      const pops = [0.4, 0.6, 2.9, 4.4, 7.5];
      dots.forEach((element, i) =>
        css(element, { scale: at(t, pops[i], 0.35, back).toFixed(3) }),
      );
      css(name, { opacity: at(t, 1.5, 0.4) });
      // HEAD: on the tip of whichever branch is checked out.
      const moves: [number, number, number][] = [
        [0, 82, 68],
        [1.5, 108, 26],
        [2.9, 150, 26],
        [4.4, 214, 26],
        [5.6, 82, 68],
        [7.5, 272, 68],
      ];
      let [, x, y] = moves[0];
      for (const [when, toX, toY] of moves.slice(1)) {
        const p = at(t, when, 0.4, inOut);
        x += (toX - x) * p;
        y += (toY - y) * p;
      }
      head.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${(y - 19).toFixed(1)})`,
      );
      css(head, { opacity: at(t, 0.8, 0.3) });
    };
  },
};

/* A pull request: diff, checks in turn, and the merge. */
const github: Scene = {
  length: 8.5,
  still: 6.6,
  mount(root) {
    const c = demo.github;
    root.innerHTML = `<div class="gh">
      <p class="gh-top"><span class="gh-state"></span><b>${c.title}</b><em>${c.number}</em><code>${c.route}</code></p>
      <div class="gh-diff s-code">${c.diff.map((line) => `<div>${escape(line)}</div>`).join("")}</div>
      <div class="gh-foot">
        <ul>${c.checks.map((name) => `<li><i></i>${name}</li>`).join("")}</ul>
        <span class="gh-button"><span>${c.merge}</span><span>✓ ${c.done}</span></span>
      </div>
      ${cursor()}
    </div>`;
    const whole = $(root, ".gh");
    const state = $(root, ".gh-state");
    const diff = $$(root, ".gh-diff div");
    const checks = $$(root, "li");
    const button = $(root, ".gh-button");
    const [ask, done] = [...button.children] as HTMLElement[];
    const move = path($(root, ".s-cursor"), whole, [
      [0, [0.45, 0.9]],
      [4.9, button],
      [7, [0.6, 0.85]],
    ]);
    return (t) => {
      diff.forEach((line, i) => show(line, at(t, 0.4 + i * 0.35, 0.4), 0, -10));
      const ready = t > 3.7;
      checks.forEach((check, i) => {
        show(check, at(t, 1.2 + i * 0.12, 0.3), 6);
        const passed = t > 2.4 + i * 0.6;
        flag(check, "data-ok", passed);
        css($(check, "i"), {
          rotate: passed ? "0deg" : `${Math.round(t * 400) % 360}deg`,
        });
      });
      flag(button, "data-ready", ready);
      const merged = t > 5.2;
      flag(button, "data-merged", merged);
      flag(state, "data-merged", merged);
      write(state, merged ? c.merged : c.open);
      css(button, { scale: (1 - 0.07 * blip(t, 4.95, 0.3)).toFixed(3) });
      css(ask, { opacity: 1 - at(t, 5.1, 0.2) });
      show(done, at(t, 5.25, 0.35), 8);
      move(t);
    };
  },
};

/* The test drives the page, one line and one click at a time. */
const playwright: Scene = {
  length: 9,
  still: 7.4,
  mount(root) {
    const c = demo.playwright;
    root.innerHTML = `<div class="s-split pw">
      <div class="s-pane">${code(c.code)}</div>
      <div class="s-win s-grow">
        <div class="s-bar"><i></i><i></i><i></i><span></span></div>
        <div class="pw-page">
          <b>${c.card}</b>
          <span class="pw-note">${c.note}</span>
          <span class="pw-input"></span>
          <span class="pw-save">${c.button}</span>
          <span class="pw-toast">✓ ${c.toast}</span>
          <em>${c.passed}</em>
          ${cursor()}
        </div>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const page = $(root, ".pw-page");
    const address = $(root, ".s-bar span");
    const note = $(root, ".pw-note");
    const input = $(root, ".pw-input");
    const save = $(root, ".pw-save");
    const toast = $(root, ".pw-toast");
    const passed = $(root, "em");
    const parts = [...page.children].slice(0, 4) as HTMLElement[];
    const move = path($(root, ".s-cursor"), page, [
      [0, [0.9, 0.9]],
      [2.3, note],
      [3.4, input],
      [5, save],
      [6.8, [0.62, 0.7]],
    ]);
    // When each line runs.
    const runs = [1.1, 1.5, 2.4, 3.5, 5.1, 6];
    return (t) => {
      t_.reveal(at(t, 0.1, 1, (x) => x) * t_.total);
      spell(address, "localhost:3000", (t - 1.5) * 40);
      parts.forEach((part, i) => show(part, at(t, 1.7 + i * 0.07, 0.3), 6));
      let line = -1;
      runs.forEach((when, i) => {
        if (t >= when) line = i;
      });
      t_.lines.forEach((element, i) => {
        flag(element, "data-run", i === line && t < 6.8);
        flag(element, "data-ok", i > 0 && (i < line || t >= 6.8));
      });
      move(t);
      css(note, { scale: (1 - 0.08 * blip(t, 2.35, 0.3)).toFixed(3) });
      css(save, { scale: (1 - 0.08 * blip(t, 5.05, 0.3)).toFixed(3) });
      flag(input, "data-on", t > 2.4 && t < 4.9);
      spell(input, c.typed, (t - 3.6) * 9);
      show(toast, at(t, 5.3, 0.35, back), 12);
      flag(toast, "data-expect", t > 6 && t < 7.2);
      show(passed, at(t, 6.8, 0.35, back), 6);
    };
  },
};

/* A field of tests sweeps green, one stops it, the fix is saved, it reruns. */
const vitest: Scene = {
  length: 9.5,
  still: 4.9,
  mount(root) {
    const c = demo.vitest;
    const cells = 36;
    const bad = 22;
    root.innerHTML = `<div class="vt">
      <p class="vt-top"><b>${c.title}</b><code>${c.file}</code></p>
      <div class="vt-grid">${"<i></i>".repeat(cells)}</div>
      <p class="vt-fail">✕ ${escape(c.fail)}</p>
      <div class="vt-diff s-code">${c.diff.map((line) => `<div>${escape(line)}</div>`).join("")}</div>
      <p class="vt-sum"><b></b><span></span></p>
    </div>`;
    const dots = $$(root, ".vt-grid i");
    const fail = $(root, ".vt-fail");
    const diff = $(root, ".vt-diff");
    const added = diff.children[1] as HTMLElement;
    const [passed, other] = $$(root, ".vt-sum > *");
    return (t) => {
      const second = t >= 5.6;
      const front = second
        ? at(t, 5.6, 1.6, (x) => x) * cells
        : at(t, 0.3, 1.8, (x) => x) * cells;
      let green = 0;
      dots.forEach((dot, i) => {
        const ran = i < front;
        const red = !second && ran && i === bad;
        flag(dot, "data-ok", ran && !red);
        flag(dot, "data-bad", red);
        css(dot, {
          scale: (
            1 +
            0.45 *
              Math.max(0, 1 - Math.abs(front - 1 - i) / 2) *
              (front < cells ? 1 : 0)
          ).toFixed(3),
        });
        if (ran && !red) green++;
      });
      const failing = !second && front > bad;
      write(passed, `${green} ${c.passed}`);
      write(other, failing ? `1 ${c.failed}` : second ? c.rerun : "");
      flag(other, "data-bad", failing);
      show(fail, at(t, 2.4, 0.35) - at(t, 4.9, 0.3), 6);
      show(diff, at(t, 3.2, 0.4), 8);
      spell(added, c.diff[1], (t - 4) * 26);
      flag(diff, "data-saved", second);
    };
  },
};

/* The build log runs, then folds away to show what went live. */
const vercel: Scene = {
  length: 9.5,
  still: 8,
  mount(root) {
    const c = demo.vercel;
    root.innerHTML = `<div class="vc">
      <div class="vc-build">
        <div class="s-code"><div class="l"><span>${c.command}</span></div>${c.log.map((line) => `<div class="l"><span class="c">  ▸ </span><span>${line}</span></div>`).join("")}</div>
        <p><span>${c.building}</span><i><b></b></i></p>
      </div>
      <div class="vc-live">
        <span class="vc-rings"><i></i><i></i><i></i></span>
        <div class="vc-shot"><i class="rm-sun"></i><span class="rm-far"></span><span class="rm-near"></span><b>${c.preview}</b></div>
        <div class="vc-info"><p><i></i>${c.ready}</p><code>${c.url}</code></div>
      </div>
    </div>`;
    const build = $(root, ".vc-build");
    const lines = $$(build, ".l");
    const bar = $(build, "i b");
    const live = $(root, ".vc-live");
    const shot = $(root, ".vc-shot");
    const info = [...$(root, ".vc-info").children] as HTMLElement[];
    const rings = $$(root, ".vc-rings i");
    return (t) => {
      lines.forEach((line, i) => show(line, at(t, 0.3 + i * 0.6, 0.3), 6));
      lines.forEach((line, i) => flag(line, "data-ok", i === 4 && t > 3.3));
      css(bar, { scale: `${at(t, 0.4, 3.9, inOut).toFixed(3)} 1` });
      const fold = at(t, 4.5, 0.55, inOut);
      css(build, {
        opacity: (1 - fold).toFixed(3),
        translate: `0 ${(-30 * fold).toFixed(1)}px`,
        scale: (1 - 0.08 * fold).toFixed(3),
      });
      css(live, { visibility: t > 4.6 ? "visible" : "hidden" });
      const up = at(t, 4.8, 0.7, back);
      css(shot, {
        opacity: at(t, 4.8, 0.3).toFixed(3),
        scale: (0.55 + 0.45 * up).toFixed(3),
      });
      info.forEach((part, i) => show(part, at(t, 5.3 + i * 0.18, 0.4), 10));
      rings.forEach((ring, i) => {
        const p = t > 5.4 ? ((t - 5.4) / 2.4 + i / 3) % 1 : 0;
        css(ring, {
          scale: (0.5 + 1.3 * p).toFixed(3),
          opacity: p ? (0.5 * (1 - p)).toFixed(3) : 0,
        });
      });
    };
  },
};
export const deliveryScenes = { git, github, playwright, vitest, vercel };
