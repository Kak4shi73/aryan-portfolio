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
  escape,
  flag,
  icon,
  inOut,
  lerp,
  middle,
  show,
  spell,
  typer,
  write,
  type Scene,
} from "./kit";
import { claudeMark, mascot } from "./marks";

const spinner = ["·", "✢", "✳", "✶", "✻", "✽", "✻", "✶", "✳", "✢"];
const spin = (t: number) => spinner[Math.floor(t * 9) % spinner.length];

/* A terminal at work: a prompt, tools called, a diff. */
const opencode: Scene = {
  length: 9,
  still: 7,
  mount(root) {
    const c = demo.opencode;
    root.innerHTML = `<div class="oc s-code">
      <div class="oc-log">
        <p class="oc-asked">${c.prompt}</p>
        ${c.steps.map((step) => `<p class="oc-step"><i></i>${step}</p>`).join("")}
        <div class="oc-diff">${c.diff.map((line) => `<div>${escape(line)}</div>`).join("")}</div>
        <p class="oc-done">${escape(c.done)}</p>
      </div>
      <p class="oc-input"><b>&gt;</b><span></span><em>${c.name}</em></p>
    </div>`;
    const asked = $(root, ".oc-asked");
    const steps = $$(root, ".oc-step");
    const diff = $$(root, ".oc-diff div");
    const done = $(root, ".oc-done");
    const input = $(root, ".oc-input span");
    return (t) => {
      spell(input, t < 1.9 ? c.prompt : "", (t - 0.3) * 18);
      show(asked, at(t, 1.9, 0.4), 26);
      steps.forEach((step, i) => {
        const from = 2.5 + i * 0.9;
        show(step, at(t, from, 0.3), 8);
        const finished = t > from + 0.8;
        flag(step, "data-ok", finished);
        write($(step, "i"), finished ? "✓" : spin(t));
      });
      diff.forEach((line, i) => {
        css(line, { opacity: t > 4.4 + i * 0.6 ? 1 : 0 });
        spell(line, c.diff[i], (t - 4.4 - i * 0.6) * 55);
      });
      show(done, at(t, 6, 0.4), 6);
    };
  },
};

/* Two cursors in one file: mine writes, Codex checks. */
const codex: Scene = {
  length: 9.5,
  still: 5.6,
  mount(root) {
    const c = demo.codex;
    root.innerHTML = `<div class="cx">
      <div class="s-pane cx-editor">
        ${code(c.code)}
        <div class="cx-fix s-code">${escape(c.fix)}</div>
        <span class="cx-caret cx-me"><b>${c.me}</b></span>
        <span class="cx-caret cx-them"><b>${c.them}</b></span>
      </div>
      <div class="cx-note"><p>${icon("codex", "s-pic")}${escape(c.note)}</p><kbd>${c.accept}</kbd><code>${escape(c.test)} ✓</code></div>
    </div>`;
    const block = $(root, ".cx-editor .s-code");
    const t_ = typer(block);
    const fix = $(root, ".cx-fix");
    const mine = $(root, ".cx-me");
    const theirs = $(root, ".cx-them");
    const note = $(root, ".cx-note p");
    const accept = $(root, ".cx-note kbd");
    const test = $(root, ".cx-note code");
    const bad = t_.lines[1];
    const widthOf = (line: HTMLElement) =>
      [...line.children].reduce(
        (sum, span) => sum + (span as HTMLElement).offsetWidth,
        0,
      );
    const place = (caret: HTMLElement, x: number, y: number) =>
      css(caret, { translate: `${x.toFixed(1)}px ${y.toFixed(1)}px` });
    return (t) => {
      const typed = at(t, 0.3, 2.2, (x) => x);
      // Once taken, the line says what was suggested.
      const accepted = t > 6.2;
      t_.swap(1, 2, accepted ? " min " : " km ");
      t_.swap(1, 4, accepted ? " km" : " min");
      t_.reveal(typed * t_.total);
      flag(bad, "data-new", accepted && t < 7.4);
      flag(bad, "data-old", t > 4.3 && !accepted);
      // The suggestion sits under the file until it is taken.
      show(fix, at(t, 4.3, 0.4) - at(t, 6.2, 0.2), 8);
      let row = 0;
      for (let i = 0; i < t_.lines.length; i++)
        if (t_.lines[i].textContent) row = i;
      const line = t_.lines[row];
      // Lines are measured from the editor, which holds both cursors.
      place(mine, line.offsetLeft + 5 + widthOf(line), line.offsetTop);
      const go = at(t, 2.9, 0.7, inOut);
      place(
        theirs,
        lerp(block.offsetWidth * 0.8, bad.offsetLeft + 5 + widthOf(bad), go),
        lerp(block.offsetTop + 60, bad.offsetTop, go),
      );
      css(theirs, { opacity: at(t, 2.8, 0.3) });
      show(note, at(t, 3.5, 0.45, back), 10);
      show(accept, at(t, 4.8, 0.35) - at(t, 6.5, 0.3), 6);
      css(accept, { scale: (1 - 0.12 * blip(t, 6.05, 0.3)).toFixed(3) });
      show(test, at(t, 7, 0.45, back), 8);
    };
  },
};

/* It thinks out loud, folds the thought away, then writes. */
const openai: Scene = {
  length: 10.5,
  still: 9,
  mount(root) {
    const c = demo.openai;
    root.innerHTML = `<div class="ai">
      <p class="ai-ask">${c.ask}</p>
      <div class="ai-body">
        <div class="ai-think">
          <p class="ai-head">${icon("openai", "s-mark ai-knot")}<b></b></p>
          <ol>${c.steps.map((step) => `<li>${step}</li>`).join("")}</ol>
        </div>
        <div class="ai-code s-pane">${code(c.answer)}</div>
      </div>
    </div>`;
    const ask = $(root, ".ai-ask");
    const knot = $(root, ".ai-knot");
    const label = $(root, ".ai-head b");
    const think = $(root, ".ai-think");
    const list = $(root, "ol");
    const steps = $$(root, "li");
    const pane = $(root, ".ai-code");
    const t_ = typer(pane);
    return (t) => {
      show(ask, at(t, 0.2, 0.4), 10);
      const thinking = t < 4.6;
      write(label, thinking ? c.thinking : c.thought);
      flag(label, "data-on", thinking);
      css(label, { "--x": `${100 - ((t * 75) % 200)}%` });
      // The knot turns while it thinks, a sixth of a turn at a time.
      const beat = Math.max(0, Math.min(t, 4.6) - 0.6) / 0.66;
      const turn = (Math.floor(beat) + inOut(beat % 1)) * 60;
      css(knot, {
        rotate: `${(t < 4.6 ? turn : turn + (360 - (turn % 360)) * at(t, 4.6, 0.5)).toFixed(1)}deg`,
        scale: (1 + (thinking ? 0.07 * Math.sin(t * 5) : 0)).toFixed(3),
      });
      show(think, at(t, 0.7, 0.3), 6);
      steps.forEach((step, i) => show(step, at(t, 1.2 + i * 1, 0.45), 9));
      const fold = at(t, 4.5, 0.5, inOut);
      flag(root.firstElementChild!, "data-answer", t > 4.6);
      css(list, { "--fold": fold.toFixed(3) });
      show(pane, at(t, 4.65, 0.45), 14);
      t_.reveal(at(t, 4.9, 2.8, (x) => x) * t_.total);
    };
  },
};

/* The terminal agent: its little creature, its spinner, its diff. */
const claudecode: Scene = {
  length: 9,
  still: 7.4,
  mount(root) {
    const c = demo.claudecode;
    root.innerHTML = `<div class="s-split cc">
      <div class="s-code cc-term">
        <p class="cc-ask">${mascot}<b>&gt;</b> <span></span></p>
        <p class="cc-tool"><i>⏺</i> ${c.read}</p>
        <p class="cc-tool"><i>⏺</i> ${c.update}</p>
        <div class="cc-diff">${c.diff.map((line) => `<div>${escape(line)}</div>`).join("")}</div>
        <p class="cc-work"><i></i> <span></span></p>
      </div>
      <div class="s-win s-grow">
        <div class="cc-head"><b>${c.brand}</b><i></i><i></i></div>
        <div class="cc-rest"><i></i><i></i><i></i></div>
      </div>
    </div>`;
    const ask = $(root, ".cc-ask span");
    const eyes = $$<SVGElement>(root, ".cc-eye");
    const tools = $$(root, ".cc-tool");
    const diff = $$(root, ".cc-diff div");
    const work = $(root, ".cc-work");
    const [glyph, word] = $$(work, "i, span");
    const head = $(root, ".cc-head");
    const creature = $(root, ".cc-ask svg");
    return (t) => {
      spell(ask, c.prompt, (t - 0.2) * 18);
      const busy = t > 1.8 && t < 6.2;
      show(tools[0], at(t, 2.2, 0.3), 6);
      show(tools[1], at(t, 3.6, 0.3), 6);
      diff.forEach((line, i) => show(line, at(t, 4.2 + i * 0.5, 0.35), 0, -8));
      show(work, at(t, 1.8, 0.3), 4);
      flag(work, "data-done", !busy && t >= 6.2);
      write(glyph, busy ? spin(t) : "✓");
      write(
        word,
        busy ? `${c.working[Math.floor((t - 1.8) / 1.5) % 3]}…` : c.done,
      );
      // A blink now and then, and a bob while it works.
      const blink = t % 2.7 > 2.55;
      eyes.forEach((eye) => css(eye, { scale: blink ? "1 0.15" : "1 1" }));
      css(creature, {
        translate: `0 ${busy ? (-2 * Math.abs(Math.sin(t * 6))).toFixed(1) : 0}px`,
      });
      const lighter = at(t, 5, 0.7, inOut) * (1 - at(t, 8.4, 0.5, inOut));
      css(head, { padding: `${(28 - 14 * lighter).toFixed(1)}px 12px` });
      flag(head, "data-changed", t > 5 && t < 6.6);
    };
  },
};

/* The mark itself does the thinking, then steadies and answers. */
const claude: Scene = {
  length: 13,
  still: 5.2,
  mount(root, from) {
    const c = demo.claude;
    root.innerHTML = `<div class="cl">
      <div class="cl-mark"><span class="cl-orb">${claudeMark()}</span><span class="cl-state"></span></div>
      <div class="cl-talk">
        <p class="cl-model"><b></b><span></span></p>
        <p class="cl-ask"></p>
        <p class="cl-reply"></p>
      </div>
    </div>`;
    const orb = $(root, ".cl-orb");
    const rays = $$<SVGElement>(root, ".cl-ray");
    const state = $(root, ".cl-state");
    const [model, kind] = $$(root, ".cl-model > *");
    const chip = $(root, ".cl-model");
    const ask = $(root, ".cl-ask");
    const reply = $(root, ".cl-reply");
    const words = c.turns.map((turn) => turn.reply.split(" "));
    let spoken = -1;
    let first = true;
    let last = 0;
    return (t) => {
      // Two turns: a design question, then an everyday one.
      const i = t < 7.4 ? 0 : 1;
      const u = i ? t - 7.4 : t;
      const turn = c.turns[i];
      if (spoken !== i) {
        spoken = i;
        reply.innerHTML = words[i]
          .map((word) => `<span>${escape(word)}</span>`)
          .join(" ");
      }
      write(model, turn.model);
      write(kind, turn.kind);
      const leave = i ? 0 : at(t, 7, 0.4);
      show(chip, at(u, 0.3, 0.35) - leave, 8);
      show(ask, at(u, 0.6, 0.4) - leave, 10);
      write(ask, turn.ask);
      const answer = i ? 2.3 : 3.4;
      const thinking = u > 0.9 && u < answer;
      const writing =
        u >= answer && u < answer + (words[i].length * 0.11 + 0.3);
      [...reply.children].forEach((word, j) =>
        show(word as HTMLElement, at(u, answer + j * 0.11, 0.35) - leave, 7),
      );
      write(state, thinking ? c.thinking : writing ? c.writing : "");
      flag(state, "data-on", thinking);
      css(state, { "--x": `${100 - ((t * 75) % 200)}%` });
      // Thought is a wave going round the rays; the answer is a gentle pulse.
      const effort = at(u, 0.9, 0.5) - at(u, answer - 0.1, 0.6);
      const voice =
        at(u, answer, 0.3) - at(u, answer + words[i].length * 0.11, 0.5);
      rays.forEach((ray, j) => {
        const wave = Math.sin(t * 6.5 - (j / rays.length) * Math.PI * 6);
        const k =
          1 +
          effort * (0.2 * wave - 0.04) +
          voice * 0.07 * Math.sin(t * 13 - j * 1.7) +
          0.025 * Math.sin(t * 1.8 + j * 0.5);
        ray.setAttribute(
          "transform",
          `translate(12 12) scale(${k.toFixed(3)}) translate(-12 -12)`,
        );
      });
      // It turns as it thinks and comes to rest to speak.
      const thought = clamp((u - 0.9) / (answer - 0.9));
      const rotate = 150 * inOut(thought) + i * 150;
      // On arrival the mark flies down from where the key's mark was.
      if (t < last) first = false;
      last = t;
      const fly = first ? 1 - at(t, 0, 0.7, inOut) : 0;
      let x = 0;
      let y = 0;
      let scale = 1 + 0.05 * effort * Math.sin(t * 3.2);
      if (fly > 0) {
        const home = middle(orb, root);
        x = (from.x - home.x) * fly;
        y = (from.y - home.y) * fly;
        scale *= lerp(1, from.size / orb.offsetWidth, fly);
      }
      css(orb, {
        translate: `${x.toFixed(1)}px ${y.toFixed(1)}px`,
        scale: scale.toFixed(3),
        rotate: `${rotate.toFixed(1)}deg`,
        "--glow": effort.toFixed(3),
      });
    };
  },
};

/* Three threads run side by side, and the view moves between them. */
const t3: Scene = {
  length: 9.5,
  still: 6,
  mount(root) {
    const c = demo.t3;
    root.innerHTML = `<div class="t3">
      <ul><li class="t3-name">${c.name}</li>${c.threads
        .map(
          ([name]) =>
            `<li class="t3-thread"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><circle class="t3-ring" cx="8" cy="8" r="6" pathLength="1"/></svg>${name}</li>`,
        )
        .join("")}<li class="t3-pick"></li></ul>
      <div class="t3-main s-pane">${c.threads
        .map(
          ([name, steps]) =>
            `<div><p><b>${name}</b><em></em></p>${steps.map((step) => `<p class="t3-step"><i></i>${step}</p>`).join("")}<span class="t3-bar"><i></i></span></div>`,
        )
        .join("")}</div>
    </div>`;
    const threads = $$(root, ".t3-thread");
    const rings = $$<SVGElement>(root, ".t3-ring");
    const pick = $(root, ".t3-pick");
    const views = $$(root, ".t3-main > div");
    const speed = [5.6, 8.4, 7];
    return (t) => {
      const shown = t < 3 ? 0 : t < 6 ? 1 : 2;
      const slide = at(t, 3, 0.4, inOut) + at(t, 6, 0.4, inOut);
      css(pick, {
        translate: `0 ${(slide * threads[0].offsetHeight).toFixed(1)}px`,
      });
      c.threads.forEach((_, i) => {
        const p = clamp((t - 0.4 - i * 0.25) / speed[i]);
        css(rings[i], { "stroke-dashoffset": (1 - p).toFixed(3) });
        flag(threads[i], "data-on", i === shown);
        flag(threads[i], "data-done", p >= 1);
        const view = views[i];
        const since = [0, 3, 6][i];
        const until = [3, 6, 99][i];
        show(view, at(t, since, 0.35) - at(t, until, 0.2), 10);
        write($(view, "em"), p >= 1 ? c.done : c.running);
        flag($(view, "em"), "data-done", p >= 1);
        $$(view, ".t3-step").forEach((step, j) => {
          const done = p >= (j + 1) / 3;
          flag(step, "data-ok", done);
          flag(step, "data-run", !done && p >= j / 3);
          write($(step, "i"), done ? "✓" : p >= j / 3 ? spin(t) : "○");
        });
        css($(view, ".t3-bar i"), { scale: `${p.toFixed(3)} 1` });
      });
    };
  },
};

/* It searches a tree of ideas, drops the dead ends and keeps one path. */
const deepseek: Scene = {
  length: 9.5,
  still: 7.8,
  mount(root) {
    const c = demo.deepseek;
    const ys = [22, 66, 110];
    const node = (x: number, y: number, label: string, name = "", w = 98) =>
      `<g class="ds-node ${name}" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12"/><text y="4">${label}</text></g>`;
    root.innerHTML = `<div class="ds">
      <p class="ds-ask"><span>${c.ask}</span><em></em></p>
      <svg viewBox="0 0 320 132">
        ${ys.map((y) => `<path class="ds-edge" pathLength="1" d="M20 66C60 66 60 ${y} 87 ${y}"/>`).join("")}
        <path class="ds-edge ds-last" pathLength="1" d="M185 110C193 110 187 80 195 80"/>
        <circle cx="14" cy="66" r="7"/>
        ${ys.map((y, i) => node(136, y, c.nodes[i], i === 2 ? "ds-keep" : "ds-drop")).join("")}
        ${node(256, 80, c.keep, "ds-keep ds-goal", 123)}
      </svg>
      <code>${escape(c.code[0])}</code>
    </div>`;
    const edges = $$<SVGElement>(root, ".ds-edge");
    const nodes = $$<SVGElement>(root, ".ds-node");
    const state = $(root, ".ds-ask em");
    const answer = $(root, ".ds > code");
    return (t) => {
      const grow = [1, 1.6, 2.2, 5.2];
      edges.forEach((edge, i) => {
        css(edge, {
          "stroke-dashoffset": (1 - at(t, grow[i], 0.6, inOut)).toFixed(3),
        });
        flag(edge, "data-drop", i < 2 && t > 3.4 + i * 0.8);
        flag(edge, "data-keep", i > 1 && t > 5);
      });
      nodes.forEach((element, i) => {
        const from = grow[i] + 0.45;
        css(element, { opacity: at(t, from, 0.35).toFixed(3) });
        flag(element, "data-drop", i < 2 && t > 3.4 + i * 0.8);
        flag(element, "data-test", t > 3 + i * 0.8 && t < 3.6 + i * 0.8);
        flag(element, "data-keep", i > 1 && t > 5);
      });
      write(state, t < 6 ? c.thinking : c.found);
      flag(state, "data-on", t < 6);
      css(state, { "--x": `${100 - ((t * 75) % 200)}%` });
      show(answer, at(t, 6.2, 0.5, back), 12);
    };
  },
};

/* Four steps: choose a skill, plan, write, deploy. */
const hermesagent: Scene = {
  length: 14,
  still: 12.8,
  mount(root) {
    const c = demo.hermes;
    root.innerHTML = `<div class="hm">
      <ol class="hm-rail"><li class="hm-pill"></li>${c.steps.map((step) => `<li class="hm-step"><i></i>${step}</li>`).join("")}</ol>
      <div class="hm-panels">
        <div class="hm-skills">
          <p>${c.skills.map((skill) => `<span><i></i><b>${skill}</b><small>SKILL.md</small></span>`).join("")}</p>
          <em>${c.using}</em>
        </div>
        <ul class="hm-plan">${"<li><i></i><span></span></li>".repeat(c.plan.length)}</ul>
        <div class="hm-code s-pane"><small>${c.file}</small>${code(c.code)}</div>
        <div class="hm-deploy s-code">
          <p></p>
          ${c.log.map((line) => `<p class="hm-log"><i></i>${line}</p>`).join("")}
          <p class="hm-ready"><b>✓ ${c.ready}</b> ${c.url}</p>
        </div>
      </div>
    </div>`;
    const steps = $$(root, ".hm-step");
    const pill = $(root, ".hm-pill");
    const panels = [...$(root, ".hm-panels").children] as HTMLElement[];
    const skills = $$(root, ".hm-skills span");
    const using = $(root, ".hm-skills em");
    const plan = $$(root, ".hm-plan li");
    const t_ = typer($(root, ".hm-code"));
    const command = $(root, ".hm-deploy p");
    const logs = $$(root, ".hm-log");
    const ready = $(root, ".hm-ready");
    const from = [0, 3.4, 6.2, 9.4];
    return (t) => {
      let now = 0;
      from.forEach((start, i) => {
        if (t >= start) now = i;
      });
      // The marker glides to the step in hand.
      const a = steps[Math.max(0, now - 1)];
      const b = steps[now];
      const p = now ? at(t, from[now], 0.45, inOut) : 1;
      css(pill, {
        left: `${lerp(a.offsetLeft, b.offsetLeft, p).toFixed(1)}px`,
        width: `${lerp(a.offsetWidth, b.offsetWidth, p).toFixed(1)}px`,
      });
      steps.forEach((step, i) => {
        flag(step, "data-on", i === now);
        flag(step, "data-ok", i < now || t > 12);
      });
      panels.forEach((panel, i) => {
        // The next is already on its way as this one goes.
        const enter = i ? at(t, from[i] - 0.06, 0.4) : 1;
        const leave = i < 3 ? at(t, from[i + 1] - 0.14, 0.22) : 0;
        const a = enter * (1 - leave);
        css(panel, {
          opacity: clamp(a).toFixed(3),
          translate: `${(24 * (1 - enter) - 24 * leave).toFixed(1)}px 0`,
          visibility: a > 0 ? "visible" : "hidden",
        });
      });
      // It looks along the shelf and takes one down.
      const look = t < 0.9 ? 0 : t < 1.5 ? 1 : t < 2 ? 2 : 1;
      skills.forEach((skill, i) => {
        show(skill, at(t, 0.2 + i * 0.12, 0.4), 14);
        flag(skill, "data-look", i === look && t > 0.6 && t < 2.2);
        flag(skill, "data-pick", i === 1 && t >= 2.2);
        flag(skill, "data-not", i !== 1 && t >= 2.2);
      });
      show(using, at(t, 2.4, 0.4), 6);
      plan.forEach((item, i) => {
        const start = 3.6 + i * 0.6;
        // The whole plan is laid out at once, then written and ticked in turn.
        show(item, at(t, 3.34 + i * 0.07, 0.3), 6);
        spell($(item, "span"), c.plan[i], (t - start) * 45);
        flag(item, "data-ok", t > start + 0.55);
        write($(item, "i"), t > start + 0.55 ? "✓" : String(i + 1));
      });
      t_.reveal(clamp((t - 6.25) / 2.5) * t_.total);
      spell(command, c.command, (t - 9.35) * 34);
      logs.forEach((line, i) => {
        const start = 10.4 + i * 0.5;
        show(line, at(t, start, 0.25), 6);
        const done = t > start + 0.55;
        flag(line, "data-ok", done);
        write($(line, "i"), done ? "✓" : spin(t));
      });
      show(ready, at(t, 12.2, 0.45, back), 10);
    };
  },
};

export const agentScenes = {
  opencode,
  codex,
  openai,
  claudecode,
  claude,
  t3,
  deepseek,
  hermesagent,
};
