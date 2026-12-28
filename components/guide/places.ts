import { keyLine, type LineId } from "../../content/guide";
import type { Section, Spot } from "./mind";
import { layOut, nearest, standOn, type Board, type Point } from "./route";

/**
 * Where things are. Everything is read from the live page when he sets off, in
 * page pixels, so that he scrolls with what he stands on.
 */

export type Box = { left: number; top: number; right: number; bottom: number };
type Point2 = { x: number; y: number };
export type Place = Point & {
  board: Board | null;
  /** How far the ground is tilted away from the viewer. */
  pitch: number;
  /** What the staff points at, read again while it moves. */
  aim: () => [number, number] | null;
  /** The staff taps the ground by his feet, or reaches for something. */
  reach: "down" | "side";
  /** What his cloud must leave in sight. */
  keep: Box[];
  /** What is printed on the keys: better seen than covered. */
  marks: Box[];
};

const roots: [Section, string][] = [
  ["hero", ".hero"],
  ["work", ".work"],
  ["github", ".activity"],
  ["stack", ".tools"],
  ["workflow", ".workflow"],
  ["education", ".education"],
  ["contact", "#contact"],
];
const schools: LineId[] = [
  "education-mba",
  "education-bsc",
  "education-school",
];
/** Which line each phase of the workflow film belongs to. */
const phases: LineId[] = [
  "workflow-plan",
  "workflow-agents",
  "workflow-edit",
  "workflow-ship",
];
const steps = [".wf-plan", ".wf-editor", ".wf-headline", ".wf-deploy"];

const $ = (selector: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(selector);
const rootOf = (section: Section) =>
  $(roots.find(([name]) => name === section)![1]);
export const small = () => matchMedia("(max-width: 600px)").matches;

export function boxOf(el: Element): Box {
  const box = el.getBoundingClientRect();
  return {
    left: box.left + scrollX,
    right: box.right + scrollX,
    top: box.top + scrollY,
    bottom: box.bottom + scrollY,
  };
}
const middle = (box: Box): [number, number] => [
  (box.left + box.right) / 2,
  (box.top + box.bottom) / 2,
];
export function overlap(a: Box, b: Box) {
  const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return x > 0 && y > 0 ? x * y : 0;
}

/** The section at the middle of the window. */
export function settled(): Section | null {
  const line = innerHeight * 0.5;
  for (const [name, selector] of roots) {
    const box = $(selector)?.getBoundingClientRect();
    if (box && box.top <= line && box.bottom > line) return name;
  }
  return null;
}

/** Everything in a section that has to stay readable or usable. */
export function words(root: Element): Box[] {
  const found: Box[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent!.trim()) continue;
    const parent = node.parentElement!;
    if (parent.closest(".sr, .toolbox, .wf-stage, .dusk-keys, .status"))
      continue;
    range.selectNodeContents(node);
    for (const box of range.getClientRects())
      if (box.width > 2)
        found.push({
          left: box.left + scrollX,
          right: box.right + scrollX,
          top: box.top + scrollY,
          bottom: box.bottom + scrollY,
        });
  }
  for (const el of root.querySelectorAll(
    ".contacts a, .product-mark, .signature, .families button, .pane, nav > *, .row button, .range-week button",
  ))
    found.push(boxOf(el));
  return found;
}

/** The keycaps as they are on the screen now, leaned back and all. */
export function readBoard(): Board | null {
  const plate = $(".toolbox .plate");
  const keys = [...document.querySelectorAll<HTMLElement>(".toolbox .key")];
  if (!plate || !keys.length || !plate.offsetWidth) return null;
  const columns = Number(getComputedStyle(plate).getPropertyValue("--cols"));
  const unit = plate.getBoundingClientRect().width / columns;
  // Read the resting surfaces in one layout. The browser projects each top
  // through the case's perspective, including its row and horizontal position.
  const parts = keys.map((key) => ({
    id: key.dataset.tool!,
    cap: $(".cap", key)!,
    top: $(".top", key)!,
    mark: $(".mark, .picture", key)!,
  }));
  const pressed = parts.flatMap(({ cap }) => {
    const transform = cap.style.transform;
    if (!transform) return [];
    cap.style.transform = "";
    return [{ cap, transform }];
  });
  const caps = parts.map(({ id, top, mark }) => ({
    id,
    ...boxOf(top),
    mark: mark.getBoundingClientRect().width / 2,
  }));
  for (const { cap, transform } of pressed) cap.style.transform = transform;
  return layOut(caps, unit, unit * (small() ? 1.5 : 1.36));
}
export const keyOf = (id: string) =>
  $(`.toolbox .key[data-tool="${CSS.escape(id)}"]`);

/** Which part of the workflow film is on. */
function phase() {
  const shown = [...document.querySelectorAll(".wf-phase")].findIndex(
    (el) => Number(getComputedStyle(el).opacity) > 0.5,
  );
  return Math.min(3, Math.max(0, shown));
}

/** What a click was meant for, or null when he has nothing to add. */
export function spotAt(
  target: Element,
  x: number,
  y: number,
  told: (id: LineId) => boolean,
): { spot: Spot; sure: boolean } | null {
  const found = roots.find(([, selector]) => target.closest(selector));
  if (!found) return null;
  const [section] = found;
  const spot = (id: string, line: LineId, more?: Partial<Spot>): Spot => ({
    id,
    section,
    line,
    ...more,
  });
  const sure = (it: Spot) => ({ spot: it, sure: true });
  const guess = (it: Spot) => ({ spot: it, sure: false });
  const at = (selector: string) => target.closest<HTMLElement>(selector);
  const px = x + scrollX,
    py = y + scrollY;

  if (section === "hero") {
    // Everything but the words is the game: he leaves that alone.
    if (at("summary")) return null;
    if (!at(".pane, h1")) return null;
    return sure(
      told("hero") ? spot("hero-game", "hero-game") : spot("hero", "hero"),
    );
  }
  if (section === "work")
    return sure(
      at(".project") ? spot("work-link", "work-link") : spot("work", "work"),
    );
  if (section === "github") {
    if (at(".range, .range-week button"))
      return sure(spot("week", "github-week", { once: true }));
    return sure(spot("github", "github"));
  }
  if (section === "stack") {
    // Not simply its name: GitHub is also a section, with another line.
    const keySpot = (id: string) =>
      spot(id, keyLine(id as Parameters<typeof keyLine>[0]));
    const key = at(".key");
    if (key) return sure(keySpot(key.dataset.tool!));
    const chip = at(".families button");
    if (chip) {
      const name = chip.dataset.family!;
      return sure(
        spot("family-" + name, ("family-" + name) as LineId, { stay: true }),
      );
    }
    if (at(".dial")) {
      const name = $(".toolbox .screen")!.dataset.family ?? "interface";
      return sure(
        spot("family-" + name, ("family-" + name) as LineId, { stay: true }),
      );
    }
    if (at(".mute")) return null;
    const pressed = $('.toolbox .key[aria-pressed="true"]')?.dataset.tool;
    const board = readBoard();
    const id =
      at(".screen") && pressed ? pressed : board && nearest(board, px, py).id;
    return id ? guess(keySpot(id)) : null;
  }
  if (section === "workflow") {
    if (at("button")) return null;
    const line = phases[phase()];
    return at(".wf-stage") ? sure(spot(line, line)) : guess(spot(line, line));
  }
  if (section === "education") {
    const rows = [...document.querySelectorAll(".education li")];
    const inside = at("li");
    const index = inside
      ? rows.indexOf(inside)
      : rows.reduce((best, row, i) => {
          const far = (el: Element) => Math.abs(middle(boxOf(el))[1] - py);
          return far(row) < far(rows[best]) ? i : best;
        }, 0);
    const it = spot("school-" + index, schools[index]);
    return inside ? sure(it) : guess(it);
  }
  const mail = spot("mail", "contact-mail");
  const cat = spot("cat", "contact-cat", { once: true });
  if (at(".dusk")) return sure(cat);
  if (at(".contacts a")) return sure(mail);
  if (at("a, button")) return null;
  if (at("h2")) return sure(spot("contact", "contact"));
  const lake = $(".dusk")!;
  const links = $(".contacts")!;
  const far = (el: Element) => {
    const [cx, cy] = middle(boxOf(el));
    return Math.hypot(cx - px, cy - py);
  };
  return guess(far(links) < far(lake) ? mail : cat);
}

/** Where he stands for a spot, coming from x. */
export function placeFor(
  spot: Spot,
  from: { x: number; cap: string | null },
  clickX: number | null,
): Place | null {
  const root = rootOf(spot.section);
  if (!root) return null;
  const phone = small();
  const size = phone ? 88 : 132;
  const width = document.documentElement.clientWidth;
  /** A little inside the window, so that he is whole. */
  const inside = (x: number) =>
    Math.max(size * 0.24, Math.min(width - size * 0.24, x));
  const aimAt = (el: Element | null) => () => (el ? middle(boxOf(el)) : null);
  const stand = (x: number, y: number, more?: Partial<Place>): Place => ({
    x: inside(x),
    y,
    size,
    cap: null,
    board: null,
    pitch: 0.25,
    aim: () => null,
    reach: "side",
    keep: [],
    marks: [],
    ...more,
  });
  /** The first of several places where he stands on nobody's words. */
  const clear = (options: [number, number][], more?: Partial<Place>) => {
    const text = words(root);
    const covered = ([x, y]: [number, number]) => {
      const at = inside(x);
      const body = {
        left: at - size * 0.2,
        right: at + size * 0.2,
        top: y - size * 0.98,
        bottom: y,
      };
      return text.reduce((sum, box) => sum + overlap(body, box), 0);
    };
    const best = options.reduce((a, b) => (covered(b) < covered(a) ? b : a));
    return stand(...best, more);
  };
  const quiet = spot.id === "home" || spot.id === "edge";

  if (spot.section === "stack" && quiet) {
    // His question must not lie over the keys. He asks from the far edge of the
    // case, beside the heading, or if that is off the screen, from the strip
    // between the knob and the keys.
    const box = boxOf($(".toolbox .case", root)!);
    const plate = boxOf($(".toolbox .plate", root)!);
    if (box.top - size > scrollY)
      return stand(box.right - size * 0.75, box.top + 3, { keep: [box] });
    return stand(plate.right - size * 0.45, plate.top - 6, {
      size: size * (phone ? 0.9 : 0.8),
      pitch: 0.42,
      keep: [plate],
    });
  }
  if (spot.section === "stack") {
    const board = readBoard();
    if (!board) return null;
    const screen = boxOf($(".toolbox .screen")!);
    let id = keyOf(spot.id) ? spot.id : null;
    // The whole keyboard: from the long key at its front.
    if (!id) id = spot.stay && from.cap ? from.cap : "claudecode";
    const own = keyOf(spot.id);
    const point =
      spot.stay && from.cap === id
        ? { ...standOn(board, id, from.x), x: from.x }
        : standOn(board, id, own ? (clickX ?? from.x) : from.x);
    const cap = board.rows.flat().find((it) => it.id === id)!;
    return {
      ...point,
      board,
      pitch: 0.42,
      reach: spot.stay ? "side" : "down",
      aim: () =>
        spot.stay
          ? [(screen.left + screen.right) / 2, screen.bottom - 40]
          : [
              (point.x + (cap.left + cap.right) / 2) / 2,
              cap.top + (cap.bottom - cap.top) * 0.8,
            ],
      keep: [screen, boxOf($(".toolbox .dial")!), ...(own ? [boxOf(own)] : [])],
      marks: board.rows.flat().map((it) => {
        const [cx, cy] = middle(it);
        return {
          left: cx - it.mark,
          right: cx + it.mark,
          top: cy - board.unit * 0.2,
          bottom: cy + board.unit * 0.2,
        };
      }),
    };
  }

  if (spot.section === "hero") {
    const box = boxOf(root);
    const pane = $(".pane", root);
    const across = spot.id === "edge" ? 0.95 : phone ? 0.86 : 0.85;
    return stand(
      box.left + (box.right - box.left) * across,
      box.bottom - (phone ? 7 : 12),
      {
        pitch: 0,
        aim: quiet
          ? () => null
          : aimAt(spot.id === "hero-game" ? $(".cat", root) : pane),
      },
    );
  }
  if (spot.section === "work") {
    const row = $(".project", root)!;
    const box = boxOf(row);
    return clear(
      quiet
        ? [
            [width - 56, box.bottom],
            [width - 24, box.bottom],
          ]
        : [
            [box.right + size * 0.55, box.bottom - 1],
            [box.right + size * 0.35, box.bottom - 1],
            [width - 30, box.bottom - 1],
          ],
      { aim: quiet ? () => null : aimAt($(".product-mark", row)) },
    );
  }
  if (spot.section === "github") {
    const box = boxOf($(".range", root)!);
    const flag = boxOf($(".range-summit", root)!);
    /** The mountain he talks about. */
    const peak = (x: number, half: number, top: number): Box => ({
      left: x - half,
      right: x + half,
      top,
      bottom: box.bottom,
    });
    if (spot.id === "week") {
      const plot = boxOf($(".range-life", root)!);
      const x = Math.max(plot.left, Math.min(plot.right, clickX ?? flag.left));
      const side = x > (plot.left + plot.right) / 2 ? -1 : 1;
      const drawn = `.range-land .${phone ? "narrow" : "wide"} g[data-on]`;
      const lit = () => $(drawn, root);
      const mountain = lit();
      return stand(x + side * size * 0.42, box.bottom + 8, {
        pitch: 0,
        keep: [peak(x, 40, mountain ? boxOf(mountain).top : box.top)],
        aim: () => {
          const now = lit();
          return [x, now ? boxOf(now).top + 6 : box.bottom - 40];
        },
      });
    }
    const side = flag.left > (box.left + box.right) / 2 ? -1 : 1;
    return stand(
      quiet ? box.right - size * 0.3 : flag.left + side * size * 1.05,
      box.bottom + 4,
      {
        pitch: 0,
        keep: [peak(flag.left, (box.right - box.left) * 0.12, flag.top - 40)],
        aim: quiet ? () => null : aimAt($(".range-flag svg", root)),
      },
    );
  }
  if (spot.section === "workflow") {
    const box = boxOf($(".wf-stage", root)!);
    const beside = width - box.right > size * 0.6;
    return stand(
      beside ? box.right + size * 0.34 : box.right - size * 0.4,
      beside ? box.bottom : box.bottom + size * 0.62,
      {
        keep: [box],
        aim: quiet ? () => null : () => aimAt($(steps[phase()], root))(),
      },
    );
  }
  if (spot.section === "education") {
    const rows = [...root.querySelectorAll("li")];
    const list = boxOf($("ol", root)!);
    const index = spot.id.startsWith("school-") ? Number(spot.id.slice(7)) : 0;
    const row = boxOf(rows[index]);
    const right = list.right - size * 0.3;
    return clear(
      [
        [right, row.bottom - 8],
        [list.right + size * 0.3, row.bottom - 8],
        // No room beside a long line: from the short first one, or above.
        [right, boxOf(rows[0]).bottom - 8],
        [right, list.top + 4],
      ],
      { aim: quiet ? () => null : aimAt($("strong", rows[index])) },
    );
  }
  const lake = boxOf($(".dusk", root)!);
  const wide = lake.right - lake.left;
  const links = $(".contacts", root);
  return stand(
    lake.left + wide * (quiet ? 0.92 : phone ? 0.13 : 0.12),
    lake.bottom - (lake.bottom - lake.top) * 0.05,
    {
      pitch: 0,
      // The cat goes where she likes, but she is mostly in the middle.
      keep: [
        {
          left: lake.left + wide * 0.36,
          right: lake.right - wide * 0.36,
          top: lake.bottom - 150,
          bottom: lake.bottom,
        },
      ],
      aim: quiet
        ? () => null
        : spot.id === "cat"
          ? () => [lake.left + wide / 2, lake.bottom - 60]
          : aimAt(links),
    },
  );
}

type Size = { width: number; height: number };
/** Its puffs stand out this far past the box of words. */
const BULGE = 11;
/** What each shape costs, widest first: he prefers to speak in three lines. */
const shapes = [300, 0, 900, 2200];

/** Where the cloud goes, and in which shape: by his head, over as little as he can. */
export function cloudAt(place: Place, sizes: Size[], view: Box) {
  const { x, y, size } = place;
  const face = { x, y: y - size * 0.9 };
  const crown = { x, y: y - size * 1.04 };
  const near = size * 0.3 + 14;
  const text = roots.flatMap(([, selector]) => {
    const root = $(selector);
    return root && overlap(boxOf(root), view) ? words(root) : [];
  });
  const own = {
    left: x - size * 0.2,
    right: x + size * 0.2,
    top: y - size,
    bottom: y,
  };
  let best = { left: 0, top: 0, shape: 0, head: face };
  let least = Infinity;
  sizes.forEach(({ width, height }, shape) => {
    const area = width * height;
    const weigh = (left: number, top: number, head: Point2, extra: number) => {
      // Past the window's edge is worse than closer to him.
      left = Math.max(view.left, Math.min(view.right - width, left));
      const box = { left, top, right: left + width, bottom: top + height };
      const all = {
        left: left - BULGE,
        top: top - BULGE,
        right: box.right + BULGE,
        bottom: box.bottom + BULGE,
      };
      const over = (boxes: Box[]) =>
        boxes.reduce((sum, it) => sum + overlap(all, it), 0);
      const cost =
        (area - overlap(box, view)) * 40 +
        over(place.keep) * 6 +
        over(place.marks) * 4 +
        over(text) * 14 +
        over([own]) * 10 +
        shapes[shape] +
        extra;
      if (cost < least) [least, best] = [cost, { left, top, shape, head }];
    };
    for (const side of [1, -1])
      for (const drop of [0.85, 0.6, 1.1, 0.35, 1.4, 0.1, 1.8, -0.15])
        weigh(
          side > 0 ? x + near : x - near - width,
          face.y - height * drop,
          face,
          // All else being equal, a little above his eyes.
          Math.abs(drop - 0.85) * area * 0.04,
        );
    for (const share of [0.5, 0.2, 0.8])
      weigh(x - width * share, crown.y - 40 - height, crown, 700);
  });
  return best;
}
