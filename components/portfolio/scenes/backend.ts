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
  show,
  spell,
  typer,
  write,
  type Scene,
} from "./kit";

/* Requests cross a wire to the server, and answers come back. */
const nodedotjs: Scene = {
  length: 8,
  still: 6.6,
  mount(root) {
    const c = demo.nodedotjs;
    root.innerHTML = `<div class="nd">
      <div class="nd-wire">
        <span class="nd-end">${c.client}</span>
        <div class="nd-lanes"><i></i><i></i><b class="nd-req"></b><b class="nd-res"></b></div>
        <span class="nd-end nd-server">${icon("nodedotjs")}${c.server}</span>
      </div>
      <div class="s-pane s-code">
        <div class="l"><span class="p">${c.start}</span></div>
        <div class="l"><span class="s">${c.listen}</span></div>
        ${c.calls.map(([call, status]) => `<div class="l"><span>${call}</span> <span class="n">${status}</span></div>`).join("")}
      </div>
    </div>`;
    const lanes = $(root, ".nd-lanes");
    const request = $(root, ".nd-req");
    const response = $(root, ".nd-res");
    const server = $(root, ".nd-server");
    const lines = $$(root, ".l");
    const when = [1.3, 4.2];
    const fly = (packet: HTMLElement, p: number, reverse: boolean) => {
      const room = lanes.offsetWidth - packet.offsetWidth;
      css(packet, {
        translate: `${(room * (reverse ? 1 - p : p)).toFixed(1)}px 0`,
        opacity: (p <= 0 || p >= 1
          ? 0
          : Math.min(1, p * 6, (1 - p) * 6)
        ).toFixed(3),
      });
    };
    return (t) => {
      show(lines[0], at(t, 0.2, 0.3), 4);
      show(lines[1], at(t, 0.7, 0.3), 4);
      const i = t < when[1] ? 0 : 1;
      write(request, c.calls[i][0]);
      write(response, `${c.calls[i][1]} ${c.calls[i][2]}`);
      fly(request, at(t, when[i], 1, inOut), false);
      fly(response, at(t, when[i] + 1.3, 1, inOut), true);
      let busy = 0;
      when.forEach((time, j) => {
        show(lines[2 + j], at(t, time + 1.15, 0.35), 6);
        busy += blip(t, time + 0.9, 0.55);
      });
      css(server, {
        "--busy": busy.toFixed(3),
        scale: (1 + 0.05 * busy).toFixed(3),
      });
    };
  },
};

/* A debugger steps the loop while its numbers stack up as bars. */
const python: Scene = {
  length: 9,
  still: 7.6,
  mount(root) {
    const c = demo.python;
    root.innerHTML = `<div class="s-split">
      <div class="s-pane">${code(c.code)}</div>
      <div class="py s-grow">
        <div class="py-bars">${c.walks.map((km) => `<div><i></i><span>${km}</span></div>`).join("")}</div>
        <p class="py-watch"><span>${c.km} <b></b></span><span>${c.total} <b></b></span></p>
        <p class="py-out">&gt; <b></b></p>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const bars = $$(root, ".py-bars i");
    const labels = $$(root, ".py-bars span");
    const [km, total] = $$(root, ".py-watch b");
    const output = $(root, ".py-out");
    const result = $(output, "b");
    const most = Math.max(...c.walks);
    const first = 2.4;
    const pass = 1.3;
    return (t) => {
      t_.reveal(at(t, 0.2, 1.5, (x) => x) * t_.total);
      const i = Math.floor((t - first) / pass);
      const into = t - first - i * pass;
      let line = -1;
      if (t >= 1.8 && t < 2.1) line = 0;
      else if (t >= 2.1 && t < first) line = 1;
      else if (i >= 0 && i < 3) line = into < 0.5 ? 2 : 3;
      else if (t >= first + 3 * pass && t < 8) line = 4;
      t_.lines.forEach((element, j) => flag(element, "data-run", j === line));
      let sum = 0;
      c.walks.forEach((walk, j) => {
        const p = at(t, first + j * pass + 0.5, 0.55, back);
        sum += walk * at(t, first + j * pass + 0.5, 0.5);
        css(bars[j], { scale: `1 ${((walk / most) * p).toFixed(3)}` });
        css(labels[j], { opacity: clamp(p) });
        flag(bars[j], "data-on", i === j);
      });
      write(km, i < 0 ? "–" : String(c.walks[Math.min(2, i)]));
      write(total, sum.toFixed(1));
      write(result, `${sum.toFixed(1)} ${c.unit}`);
      show(output, at(t, first + 3 * pass + 0.2, 0.4), 6);
    };
  },
};

/* The query runs clause by clause, and the rows answer each one. */
const postgresql: Scene = {
  length: 8.5,
  still: 7,
  mount(root) {
    const c = demo.postgresql;
    root.innerHTML = `<div class="s-split pg">
      <div class="s-pane">${code(c.code)}</div>
      <div class="pg-table s-grow">
        <div class="pg-head">${c.head.map((name) => `<span>${name}</span>`).join("")}</div>
        <div class="pg-rows">${demo.trails.map(([name, km]) => `<div><span>${name}</span><span>${km}</span></div>`).join("")}</div>
        <p></p>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const rows = $$(root, ".pg-rows > div");
    const body = $(root, ".pg-rows");
    const count = $(root, ".pg-table p");
    const head = $(root, ".pg-head");
    const km = demo.trails.map(([, value]) => Number(value));
    const keeps = km.map((value) => value < 10);
    const sorted = km
      .map((value, i) => [value, i])
      .filter(([value]) => value < 10)
      .sort((a, b) => b[0] - a[0])
      .map(([, i]) => i);
    // Characters typed by the end of each clause.
    let sum = 0;
    const ends = c.code.map((line) => (sum += line.length + 1) - 1);
    const beats: [number, number, number][] = [
      [0.2, 1.2, ends[1]],
      [2.2, 0.8, ends[2]],
      [4.2, 1, ends[3]],
    ];
    return (t) => {
      let typed = 0;
      for (const [from, length, end] of beats)
        typed = lerp(typed, end, clamp((t - from) / length));
      t_.reveal(typed);
      const where = at(t, 3.1, 0.6, inOut);
      // The rows left close up, then change places.
      const close = at(t, 3.4, 0.6, inOut);
      const order = at(t, 5.3, 0.8, inOut);
      const high = body.offsetHeight / 5;
      let kept = 0;
      rows.forEach((row, i) => {
        const appear = at(t, 0.1 + i * 0.07, 0.35);
        const closed = keeps[i] ? kept++ : i;
        let y = keeps[i] ? lerp(i, closed, close) : i;
        if (keeps[i]) y = lerp(y, sorted.indexOf(i), order);
        css(row, {
          translate: `${keeps[i] ? 0 : (-22 * where).toFixed(1)}px ${(y * high).toFixed(1)}px`,
          opacity: (appear * (keeps[i] ? 1 : 1 - where)).toFixed(3),
        });
        flag(row, "data-match", keeps[i] && t > 3 && t < 4.2);
        flag(row, "data-miss", !keeps[i] && t > 3);
        flag(
          row,
          "data-lift",
          keeps[i] && sorted.indexOf(i) < closed && order > 0 && order < 1,
        );
      });
      flag(head, "data-sorted", t > 5.3);
      write(count, `(${t > 3.3 ? sorted.length : km.length} ${c.rows})`);
      css(count, { opacity: at(t, 0.5, 0.4) });
    };
  },
};

/* One insert, and both open screens get the row at once. */
const supabase: Scene = {
  length: 8,
  still: 6,
  mount(root) {
    const c = demo.supabase;
    root.innerHTML = `<div class="s-split sb">
      <div class="s-pane">${code(c.code)}</div>
      <div class="sb-live s-grow">
        <div class="sb-db"><i></i><i></i><i></i></div>
        <div class="sb-wire"><i></i><b></b></div>
        ${c.screens
          .map(
            (name) =>
              `<div class="sb-screen"><em>${name}</em>${demo.trails
                .slice(0, 2)
                .map(([trail]) => `<span>${trail}</span>`)
                .join("")}<span class="sb-new">${c.row}</span></div>`,
          )
          .join("")}
        <p><i></i>${c.live} · ${c.event}</p>
      </div>
    </div>`;
    const t_ = typer($(root, ".s-code"));
    const db = $(root, ".sb-db");
    const wire = $(root, ".sb-wire");
    const dot = $(wire, "b");
    const rows = $$(root, ".sb-new");
    const note = $(root, ".sb-live p");
    return (t) => {
      t_.reveal(at(t, 0.2, 2, (x) => x) * t_.total);
      t_.lines.forEach((line) => flag(line, "data-run", t > 2.3 && t < 2.8));
      css(db, {
        "--on": (blip(t, 2.6, 1) + 0.6 * blip(t, 3.5, 0.8)).toFixed(3),
      });
      const p = at(t, 3.1, 0.7, inOut);
      css(dot, {
        translate: `${(p * wire.offsetWidth).toFixed(1)}px 0`,
        opacity: p > 0 && p < 1 ? 1 : 0,
      });
      css(wire, { "--lit": (p * (1 - at(t, 4.2, 0.6))).toFixed(3) });
      rows.forEach((row) => {
        show(row, at(t, 3.75, 0.45, back), 0, -14);
        flag(row, "data-flash", t > 3.75 && t < 5);
      });
      show(note, at(t, 4, 0.4), 6);
    };
  },
};

/* The card signs someone in, and the locked route opens. */
const clerk: Scene = {
  length: 8,
  still: 6,
  mount(root) {
    const c = demo.clerk;
    root.innerHTML = `<div class="ck">
      <div class="ck-card">
        <div class="ck-form">
          <b>${c.title}</b><span class="ck-input"></span><span class="ck-input"></span>
          <span class="ck-button"><span>${c.button}</span><i></i></span>
        </div>
        <div class="ck-in">
          <span class="ck-avatar"><svg viewBox="0 0 40 40"><circle cx="20" cy="15" r="6.5"/><path d="M8 33c2-7 7-10 12-10s10 3 12 10"/></svg></span>
          <b>${c.done}</b><span class="ck-session">${c.session}</span>
        </div>
      </div>
      <div class="ck-route">
        <svg viewBox="0 0 24 28"><path class="ck-shackle" d="M7 12V8a5 5 0 0 1 10 0v4"/><rect x="3" y="12" width="18" height="14" rx="3"/></svg>
        <code>${c.route}</code><em></em>
      </div>
    </div>`;
    const form = $(root, ".ck-form");
    const [email, password] = $$(root, ".ck-input");
    const button = $(root, ".ck-button");
    const spin = $(button, "i");
    const inside = $(root, ".ck-in");
    const parts = [...inside.children] as HTMLElement[];
    const route = $(root, ".ck-route");
    const state = $(route, "em");
    return (t) => {
      spell(email, c.email, (t - 0.5) * 14);
      spell(password, c.password, (t - 2) * 13);
      flag(email, "data-on", t > 0.4 && t < 1.9);
      flag(password, "data-on", t >= 1.9 && t < 3);
      css(button, { scale: (1 - 0.06 * blip(t, 3.1, 0.3)).toFixed(3) });
      flag(button, "data-busy", t > 3.2 && t < 4.2);
      css(spin, { rotate: `${Math.round(t * 420) % 360}deg` });
      show(form, 1 - at(t, 4.1, 0.35), -12);
      parts.forEach((part, i) =>
        show(part, at(t, 4.35 + i * 0.16, 0.45, back), 14),
      );
      const open = t > 4.9;
      flag(route, "data-open", open);
      write(state, open ? c.open : c.locked);
    };
  },
};

/* Card, pay, and a receipt comes out of the slot. */
const dodopayments: Scene = {
  length: 8,
  still: 6.4,
  mount(root) {
    const c = demo.dodopayments;
    root.innerHTML = `<div class="dd">
      <div class="dd-pay">
        <p><span>${c.item}</span><b>${c.price}</b></p>
        <span class="dd-input"></span>
        <span class="dd-button"><i></i><b>${escape(c.button)}</b></span>
      </div>
      <div class="dd-out">
        <i class="dd-slot"></i>
        <div class="dd-clip"><div class="dd-receipt">
          <b>✓ ${c.paid} ${c.price}</b><span>${c.item}</span><em>${c.mode}</em>
        </div></div>
        <code>${c.hook}</code>
      </div>
    </div>`;
    const input = $(root, ".dd-input");
    const button = $(root, ".dd-button");
    const fill = $(button, "i");
    const label = $(button, "b");
    const receipt = $(root, ".dd-receipt");
    const hook = $(root, ".dd-out code");
    return (t) => {
      spell(input, c.card, (t - 0.4) * 14);
      flag(input, "data-on", t > 0.3 && t < 1.9);
      css(button, { scale: (1 - 0.05 * blip(t, 2.2, 0.3)).toFixed(3) });
      css(fill, { scale: `${at(t, 2.3, 1.1, inOut).toFixed(3)} 1` });
      write(label, t > 3.45 ? `✓ ${c.paid}` : c.button);
      // Fed out in three pushes, like a printer.
      const feed = (at(t, 3.5, 0.3) + at(t, 3.95, 0.3) + at(t, 4.4, 0.35)) / 3;
      css(receipt, { translate: `0 ${((feed - 1) * 102).toFixed(2)}%` });
      show(hook, at(t, 5.2, 0.4), 6);
    };
  },
};

export const backendScenes = {
  nodedotjs,
  python,
  postgresql,
  supabase,
  clerk,
  dodopayments,
};
