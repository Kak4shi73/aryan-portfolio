/**
 * What every scene is made of. A scene is markup plus one function of time: it
 * is given seconds into its loop and draws that moment, so the player can run
 * it, freeze it or show one composed still of it.
 */
export type Origin = { x: number; y: number; size: number };
export type Frame = (t: number) => void;
export type Scene = {
  /** Seconds in one loop. */
  length: number;
  /** The moment shown when motion is reduced. */
  still?: number;
  /** Its motion already joins up, so the loop needs no fade. */
  endless?: boolean;
  /** Builds into an attached, sized element. */
  mount(root: HTMLElement, from: Origin): Frame;
};

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const out = (x: number) => 1 - (1 - x) ** 3;
export const inOut = (x: number) =>
  x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
export const back = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
export const linear = (x: number) => x;
/** How far through [from, from + length] the time t is, eased. */
export const at = (t: number, from: number, length = 0.4, ease = out) =>
  ease(clamp((t - from) / length));
/** Up from 0 and back to 0 around a moment, for a press or a flash. */
export const blip = (t: number, when: number, length = 0.3) => {
  const x = (t - when) / length;
  return x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0;
};

export const $ = <T extends Element = HTMLElement>(
  root: Element,
  selector: string,
) => root.querySelector(selector) as unknown as T;
export const $$ = <T extends Element = HTMLElement>(
  root: Element,
  selector: string,
) => [...root.querySelectorAll(selector)] as unknown as T[];

export const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function write(element: Element, text: string) {
  if (element.textContent !== text) element.textContent = text;
}
export const flag = (element: Element, name: string, on: boolean) => {
  element.toggleAttribute(name, on);
};
export function css(
  element: HTMLElement | SVGElement,
  styles: Record<string, string | number>,
) {
  for (const [name, value] of Object.entries(styles))
    element.style.setProperty(name, String(value));
}
/** Fades something in while it travels the last few pixels of its way. */
export function show(
  element: HTMLElement | SVGElement,
  p: number,
  y = 6,
  x = 0,
) {
  element.style.opacity = p >= 1 ? "1" : p.toFixed(3);
  element.style.translate =
    p >= 1 ? "" : `${((1 - p) * x).toFixed(1)}px ${((1 - p) * y).toFixed(1)}px`;
}

const tokens =
  /(\/\/.*|# .*)|("[^"]*"|'[^']*')|(<\/?[A-Za-z][\w.]*|\/?>)|\b(const|let|function|return|await|async|export|default|type|for|in|def|print|void|float|new|true|false|SELECT|FROM|WHERE|ORDER BY|DESC|create table|primary key|text|int)\b|(\b\d+(?:\.\d+)?(?:px|deg)?\b)|([A-Za-z_$][\w$]*(?=\())|([{}()[\];,.:=+\-*<>!|&?/]+)/g;
const kinds = ["c", "s", "t", "k", "n", "f", "p"];

/** One line of code as coloured pieces. */
export function paint(line: string) {
  let html = "";
  let last = 0;
  const plain = (text: string) => (text ? `<span>${escape(text)}</span>` : "");
  for (const match of line.matchAll(tokens)) {
    const kind =
      kinds[match.slice(1).findIndex((group) => group !== undefined)];
    html += plain(line.slice(last, match.index));
    html += `<span class="${kind}">${escape(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return html + plain(line.slice(last));
}

export const code = (lines: readonly string[], name = "") =>
  `<div class="s-code ${name}">${lines
    .map((line) => `<div class="l">${paint(line)}</div>`)
    .join("")}</div>`;

/**
 * Reveals code already in the page one character at a time, so that nothing is
 * laid out again as it types. `total` counts a character for each line break.
 */
export function typer(block: Element) {
  const lines = $$(block, ".l").map((element) => ({
    element,
    pieces: $$(element, "span").map((span) => ({
      span,
      full: span.textContent ?? "",
    })),
  }));
  const size = (line: (typeof lines)[number]) =>
    line.pieces.reduce((sum, piece) => sum + piece.full.length, 0) + 1;
  let tip: Element | null = null;
  return {
    total: lines.reduce((sum, line) => sum + size(line), 0),
    lines: lines.map((line) => line.element),
    reveal(count: number) {
      let left = Math.max(0, Math.floor(count));
      let caret = false;
      let next: Element | null = null;
      for (const line of lines) {
        const whole = size(line);
        const here = !caret && left < whole && count > 0;
        if (left < whole) caret = true;
        if (here) next = line.pieces[0]?.span ?? null;
        for (const piece of line.pieces) {
          const take = Math.min(left, piece.full.length);
          write(piece.span, piece.full.slice(0, take));
          if (here && take) next = piece.span;
          left -= take;
        }
        left = Math.max(0, left - 1);
      }
      if (next !== tip) {
        tip?.removeAttribute("data-tip");
        next?.setAttribute("data-tip", "");
        tip = next;
      }
    },
    /** Changes what one piece says, for an edit after it was typed. */
    swap(line: number, piece: number, text: string) {
      lines[line].pieces[piece].full = text;
    },
    piece(line: number, text: string) {
      return lines[line].pieces.findIndex((piece) => piece.full === text);
    },
  };
}

/** Types plain text into an element. */
export function spell(element: Element, text: string, count: number) {
  write(element, text.slice(0, Math.max(0, Math.floor(count))));
}

export const icon = (tool: string, name = "s-mark") =>
  `<i class="${name}" style="--icon:url(/tools/${tool}.svg)"></i>`;

/** A pointer whose tip is its own top left corner. */
export const cursor = (label = "") =>
  `<span class="s-cursor"><svg viewBox="0 0 14 18"><path d="M1 1v13.2l3.5-3.1 2.3 5.3 2.6-1.1-2.3-5.2h4.8z"/></svg>${
    label ? `<b>${escape(label)}</b>` : ""
  }</span>`;

/** Where the middle of an element sits inside an ancestor, before transforms. */
export function middle(element: HTMLElement, within: HTMLElement) {
  let x = element.offsetWidth / 2;
  let y = element.offsetHeight / 2;
  for (
    let node: HTMLElement | null = element;
    node && node !== within;
    node = node.offsetParent as HTMLElement | null
  ) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

/** A cursor that travels between elements. Stops are [time, element]. */
export function path(
  pointer: HTMLElement,
  within: HTMLElement,
  stops: [number, HTMLElement | [number, number]][],
) {
  return (t: number) => {
    const spot = (target: HTMLElement | [number, number]) =>
      Array.isArray(target)
        ? {
            x: target[0] * within.offsetWidth,
            y: target[1] * within.offsetHeight,
          }
        : middle(target, within);
    let next = stops.findIndex(([time]) => time > t);
    if (next < 0) next = stops.length - 1;
    const [endTime, end] = stops[next];
    const [, start] = stops[Math.max(0, next - 1)];
    // Each move takes up to 0.6s and arrives on its own time.
    const p = at(t, endTime - 0.6, 0.6, inOut);
    const a = spot(start);
    const b = spot(end);
    pointer.style.transform = `translate(${lerp(a.x, b.x, p).toFixed(1)}px, ${lerp(a.y, b.y, p).toFixed(1)}px)`;
  };
}
