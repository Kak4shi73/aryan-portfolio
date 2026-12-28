import { gsap, settle } from "../../../lib/motion";
import { flight } from "./scene";

// The film: one paused timeline over the server's finished page. Every value is
// written as an explicit from and to, so any time looks the same however it was
// reached. It knows nothing about playing; the player moves the playhead.

export const END = 20,
  HOLD = 3.2;
export const BEATS = [
  { at: 0, still: 3.8 },
  { at: 3.9, still: 8.6 },
  { at: 10.6, still: 14.1 },
  { at: 14.4, still: 20 },
] as const;
export type Film = {
  seek(t: number): void;
  breathe(t: number, now: number): void;
  revert(): void;
};

type Point = { x: number; y: number };

export function sequence(stage: HTMLElement, phone: boolean): Film {
  const pick = <T extends Element = HTMLElement>(query: string) =>
    stage.querySelector<T>(query)!;
  const all = <T extends Element = HTMLElement>(query: string) =>
    Array.from(stage.querySelectorAll<T>(query));

  const world = pick(".wf-world");
  const object = pick(".wf-object");
  const picture = pick(".wf-picture");
  const editor = pick(".wf-editor");
  const data = pick(".wf-data");

  // What revert has to put back: GSAP can leave traces of its own.
  const styled = [world, ...world.querySelectorAll<Element>("*")].map(
    (element) => [element, element.getAttribute("style")] as const,
  );
  const flyers = all<SVGElement>(".wf-fly").map((svg) => ({
    size: svg.classList.contains("narrow"),
    kite: svg.querySelector(".wf-flyer")!,
    string: svg.querySelector(".wf-string")!,
  }));

  // World units throughout: offsets ignore the CSS scale and every transform.
  const W = phone ? 320 : 640,
    H = 400;
  const cx = object.offsetLeft,
    cy = object.offsetTop;
  const within = (element: HTMLElement, sheet: HTMLElement) => {
    let x = 0,
      y = 0;
    for (
      let node: HTMLElement | null = element;
      node && node !== sheet;
      node = node.offsetParent as HTMLElement | null
    ) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return { x, y };
  };
  /** A point of the flat page, as fractions of an element's box. */
  const on = (element: HTMLElement, u = 0.5, v = 0.5): Point => {
    const { x, y } = within(element, picture);
    return {
      x: cx - W / 2 + x + element.offsetWidth * u,
      y: cy - H / 2 + y + element.offsetHeight * v,
    };
  };

  // The three sheets come apart into an inverted T: design, code, data.
  const apart = phone
    ? [
        { x: 0, y: -108, scale: 0.54, rotationX: 10, rotationY: 0 },
        { x: -84, y: 126, scale: 0.5, rotationX: 4, rotationY: 14 },
        { x: 84, y: 126, scale: 0.5, rotationX: 4, rotationY: -14 },
      ]
    : [
        { x: 0, y: -110, scale: 0.59, rotationX: 12, rotationY: 0 },
        { x: -205, y: 141, scale: 0.53, rotationX: 4, rotationY: 16 },
        { x: 205, y: 141, scale: 0.53, rotationX: 4, rotationY: -16 },
      ];
  /** A point of a sheet while it is apart (flat is close enough for a hand). */
  const at = (i: number, u: number, v: number): Point => ({
    x: cx + apart[i].x + (u - 0.5) * W * apart[i].scale,
    y: cy + apart[i].y + (v - 0.5) * H * apart[i].scale,
  });

  const air = { f: 0 };
  let tl!: gsap.core.Timeline;

  const context = gsap.context(() => {
    tl = gsap.timeline({
      paused: true,
      defaults: { ease: "power3.inOut" },
    });
    // The first tween of a property sets the opening picture; later ones must
    // not, or they would overwrite it.
    const seen = new Map<object, Set<string>>();
    const tween = (
      targets: gsap.TweenTarget,
      from: gsap.TweenVars,
      to: gsap.TweenVars,
      time: number,
      duration: number,
      ease = "power3.inOut",
    ) => {
      const first = gsap.utils.toArray<object>(targets)[0] ?? targets!;
      const keys = seen.get(first) ?? new Set<string>();
      seen.set(first as object, keys);
      const later = Object.keys(from).some((key) => keys.has(key));
      Object.keys(from).forEach((key) => keys.add(key));
      tl.fromTo(
        targets,
        from,
        { ...to, duration, ease, immediateRender: !later },
        time,
      );
    };
    const fade = (
      targets: gsap.TweenTarget,
      a: number,
      b: number,
      time: number,
      duration = 0.25,
    ) => tween(targets, { opacity: a }, { opacity: b }, time, duration, "none");
    const press = (targets: HTMLElement[], time: number) =>
      targets.forEach((target) => {
        tween(target, { scale: 1 }, { scale: 0.93 }, time, 0.12, "power2.out");
        tween(
          target,
          { scale: 0.93 },
          { scale: 1 },
          time + 0.12,
          0.3,
          "power2.out",
        );
      });
    // A hand remembers where it was left.
    const hand = (element: HTMLElement) => {
      let here: Point = { x: 0, y: 0 };
      return {
        element,
        place(point: Point) {
          here = point;
        },
        move(to: Point, time: number, duration: number, ease?: string) {
          tween(element, { ...here }, { ...to }, time, duration, ease);
          here = to;
        },
      };
    };
    const me = hand(pick(".wf-cursor.me"));
    const agents = [0, 1, 2].map((i) =>
      hand(pick(`.wf-cursor[data-a="${i}"]`)),
    );

    // ---- Plan: a rough note, then a plan, then my stamp
    const pencil = all<SVGPathElement>(".wf-pencil path");
    pencil.forEach((path, i) =>
      tween(
        path,
        { strokeDasharray: "1 1.1", strokeDashoffset: 1.05 },
        { strokeDasharray: "1 1.1", strokeDashoffset: 0 },
        i * 0.2,
        0.9,
        "power2.out",
      ),
    );
    tween(
      object,
      { scale: phone ? 0.72 : 0.52, rotation: -5, y: 6 },
      { scale: 1, rotation: 0, y: 0 },
      0.7,
      1.3,
    );
    // The shadow starts close under the small note and spreads as it grows.
    tween(
      pick(".wf-shadow"),
      { scaleX: 0.5, y: phone ? -28 : -46 },
      { scaleX: 1, y: 0 },
      0.7,
      1.3,
    );
    all(".wf-task").forEach((task, i) =>
      tween(
        task,
        { opacity: 0, x: -14 },
        { opacity: 1, x: 0 },
        1.35 + i * 0.18,
        0.5,
        settle,
      ),
    );
    const approve = pick(".wf-approve");
    tween(
      approve,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0 },
      1.95,
      0.5,
      settle,
    );
    me.place({ x: cx + W * 0.28, y: cy + 190 });
    fade(me.element, 0, 1, 2.1, 0.2);
    const approval = on(approve, 0.68, 0.6);
    me.move(approval, 2.1, 0.8);
    press([approve, me.element], 2.95);
    const stamp = pick(".wf-stamp");
    tween(
      stamp,
      { opacity: 0, scale: 1.9, rotation: -16 },
      { opacity: 1, scale: 1, rotation: -7 },
      3.05,
      0.28,
      "power4.in",
    );
    fade(approve, 1, 0, 3.15, 0.15);
    tween(object, { scale: 1 }, { scale: 0.975 }, 3.33, 0.08, "power1.out");
    tween(object, { scale: 0.975 }, { scale: 1 }, 3.41, 0.5, settle);
    all(".wf-box").forEach((box, i) => {
      tween(
        box,
        { backgroundColor: "rgba(20,155,99,0)", borderColor: "#9ab1d8" },
        { backgroundColor: "rgba(20,155,99,1)", borderColor: "#149b63" },
        3.35 + i * 0.08,
        0.2,
        "power1.out",
      );
      fade(box.querySelector(".wf-box-tick"), 0, 1, 3.35 + i * 0.08, 0.2);
    });
    fade(me.element, 1, 0, 3.55);

    // ---- Three agents at once
    const flat = { x: 0, y: 0, scale: 1, rotationX: 0, rotationY: 0 };
    const sheets = [picture, editor, data];
    const transformPerspective = phone ? 1100 : 1600;
    sheets.forEach((sheet, i) =>
      tween(
        sheet,
        { ...flat, transformPerspective },
        { ...apart[i], transformPerspective },
        3.9 + i * 0.07,
        1.35,
        "expo.inOut",
      ),
    );
    fade([editor, data], 0, 1, 3.95);
    const shadow = pick(".wf-shadow");
    fade(shadow, 1, 0, 3.9, 0.6);
    all(".wf-tag").forEach((tag, i) => {
      const { x } = at(i, 0.5, 0);
      // Never so high that the design tag climbs into the heading.
      const y = Math.max(10, at(i, 0.5, 0).y - (phone ? 13 : 17));
      gsap.set(tag, { x, xPercent: -50, yPercent: -50 });
      tween(
        tag,
        { opacity: 0, y: y + 14 },
        { opacity: 1, y },
        4.85 + i * 0.08,
        0.5,
        settle,
      );
      fade(tag, 1, 0, 8.85);
    });
    agents.forEach((agent, i) => {
      fade(agent.element, 0, 1, 5 + i * 0.1, 0.2);
      fade(agent.element, 1, 0, 8.7);
    });

    // Design: the page paints itself, and its hand rides the wet edge.
    const [designer, coder, keeper] = agents;
    designer.place(at(0, 0.3, 1));
    designer.move(at(0, 0, 0.55), 4.95, 0.35, "power2.out");
    designer.move(at(0, 1, 0.66), 5.3, 3.2, "power1.inOut");
    tween(
      pick(".wf-paint"),
      { clipPath: "inset(0% 100% 0% 0%)" },
      { clipPath: "inset(0% 0% 0% 0%)" },
      5.3,
      3.2,
      "power1.inOut",
    );
    const edge = pick(".wf-edge");
    fade(edge, 0, 1, 5.3, 0.15);
    tween(edge, { x: 0 }, { x: W }, 5.3, 3.2, "power1.inOut");
    fade(edge, 1, 0, 8.35, 0.15);

    // Code: a line at a time, the hand hopping to the end of each.
    const lines = all(".wf-code-line");
    const size = parseFloat(getComputedStyle(lines[0]).fontSize);
    coder.place(at(1, 0.5, 1.02));
    lines.forEach((line, i) => {
      const time = 5.2 + i * 0.36;
      const spot = within(line, editor);
      const end = spot.x + line.textContent!.length * size * 0.57;
      coder.move(
        at(1, Math.min(0.92, end / W), (spot.y + line.offsetHeight * 0.7) / H),
        time,
        0.36,
        "power2.out",
      );
      tween(
        line,
        { clipPath: "inset(0% 100% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)" },
        time,
        0.5,
        "steps(20)",
      );
    });

    // Data: the hand arrives, the row follows, then its tick.
    keeper.place(at(2, 0.5, 1.02));
    all(".wf-record").forEach((record, i) => {
      const spot = within(record, data);
      keeper.move(
        at(2, 0.74, (spot.y + record.offsetHeight * 0.62) / H),
        5.2 + i,
        0.55,
        settle,
      );
      tween(
        record,
        { opacity: 0, x: 30 },
        { opacity: 1, x: 0 },
        5.35 + i,
        0.6,
        settle,
      );
      tween(
        record.querySelector(".wf-record-ok"),
        { scale: 0 },
        { scale: 1 },
        5.95 + i,
        0.35,
        "back.out(2)",
      );
    });
    [editor, data].forEach((sheet) =>
      sheet
        .querySelectorAll(".wf-kit img")
        .forEach((icon, i) =>
          tween(
            icon,
            { opacity: 0, y: 6 },
            { opacity: 1, y: 0 },
            6 + i * 0.08,
            0.4,
            settle,
          ),
        ),
    );

    // Back into one, carrying what the others made.
    sheets.forEach((sheet, i) =>
      tween(
        sheet,
        { ...apart[i] },
        { ...flat },
        9 + (2 - i) * 0.08,
        1.15,
        "expo.inOut",
      ),
    );
    fade(shadow, 0, 1, 9.7, 0.5);
    tween(object, { scale: 1 }, { scale: 0.97 }, 10.12, 0.09, "power1.in");
    tween(object, { scale: 0.97 }, { scale: 1 }, 10.21, 0.55, settle);
    all(".wf-card-fill").forEach((card, i) =>
      tween(
        card,
        { opacity: 0, y: -26, scale: 1.25 },
        { opacity: 1, y: 0, scale: 1 },
        10.15 + i * 0.12,
        0.55,
        settle,
      ),
    );
    fade([editor, data], 1, 0, 10.2, 0.15);

    // ---- My edit: strike it out, let it fall, write my own
    const headline = pick(".wf-headline");
    const drafts = all(".wf-draft-line");
    const strikes = all<SVGPathElement>(".wf-strike path");
    const fontSize = parseFloat(getComputedStyle(headline).fontSize);
    const ends = drafts.map((line) => {
      const corner = on(line, 0, 0);
      const y = corner.y + fontSize * 0.5 + 10;
      return [
        { x: corner.x - 6, y },
        { x: corner.x + line.offsetWidth + 6, y: y - 4 },
      ];
    });
    me.place(on(headline, 0.8, 2.6));
    fade(me.element, 0, 1, 10.6, 0.2);
    me.move(ends[0][0], 10.6, 0.55);
    // While the hand works, its name is tucked away: it would cover the words.
    const name = me.element.querySelector("b");
    fade(name, 1, 0, 10.85, 0.2);
    fade(name, 0, 1, 12.36, 0.2);
    [
      [11.2, 0.3],
      [11.62, 0.28],
    ].forEach(([time, duration], i) => {
      fade(strikes[i], 0, 1, time, 0.001);
      tween(
        strikes[i],
        { strokeDasharray: "1 1.1", strokeDashoffset: 1 },
        { strokeDasharray: "1 1.1", strokeDashoffset: 0 },
        time,
        duration,
        "power2.inOut",
      );
      me.move(ends[i][1], time, duration, "power2.inOut");
      if (i === 0) me.move(ends[1][0], 11.5, 0.12, "power2.inOut");
    });
    all(".wf-draft [data-l]").forEach((letter, i, letters) => {
      tween(
        letter,
        { opacity: 1, y: 0, rotation: 0 },
        {
          opacity: 0,
          y: 36 + ((i * 37) % 35),
          rotation: (i % 2 ? 1 : -1) * (10 + ((i * 13) % 15)),
        },
        12 + (0.1 * i) / (letters.length - 1),
        0.36,
        "power2.in",
      );
    });
    // The strokes go down with the words they struck.
    tween(all(".wf-strike"), { y: 0 }, { y: 40 }, 12, 0.34, "power2.in");
    fade(strikes, 1, 0, 12.04, 0.28);
    const typed = all(".wf-final [data-l]");
    typed.forEach((letter, i) =>
      tween(
        letter,
        { opacity: 0, y: -18 },
        { opacity: 1, y: 0 },
        12.36 + i * 0.09,
        0.42,
        settle,
      ),
    );
    me.move(on(headline, 0.04, 0.98), 12, 0.36, "power2.inOut");
    me.move(on(headline, 1, 0.98), 12.36, typed.length * 0.09, "none");
    const margin = pick(".wf-margin");
    tween(
      margin,
      { opacity: 0, x: -6 },
      { opacity: 1, x: 0 },
      13.5,
      0.3,
      "power2.out",
    );
    tween(headline, { scale: 1 }, { scale: 1.04 }, 13.55, 0.22, "power2.out");
    tween(headline, { scale: 1.04 }, { scale: 1 }, 13.77, 0.5, settle);
    fade(me.element, 1, 0, 13.78);
    fade(margin, 1, 0, 14.2, 0.2);

    // ---- Check, then ship
    const scan = pick(".wf-scan");
    fade(scan, 0, 1, 14.4, 0.15);
    tween(scan, { y: 0 }, { y: H + 90 }, 14.4, 1.5, "power1.inOut");
    fade(scan, 1, 0, 15.75, 0.2);
    const chips = all(".wf-chip");
    chips.forEach((chip, i) =>
      tween(
        chip,
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0 },
        14.65 + i * 0.28,
        0.5,
        settle,
      ),
    );
    const deploy = pick(".wf-deploy");
    tween(deploy, { opacity: 0, y: 14 }, { opacity: 1, y: 0 }, 16, 0.5, settle);
    me.place({ x: cx + W * 0.1, y: cy + 210 });
    fade(me.element, 0, 1, 16, 0.2);
    // On the phone the button sits by the edge, so the name stays on the page.
    me.move(on(deploy, phone ? 0.3 : 0.76, 0.8), 16, 0.75);
    press([deploy, me.element], 16.8);

    tween(
      pick(".wf-bar"),
      { yPercent: -101 },
      { yPercent: 0 },
      17,
      0.55,
      settle,
    );
    const drop = parseFloat(getComputedStyle(world).getPropertyValue("--drop"));
    [pick(".wf-nav"), headline, pick(".wf-cta")].forEach((part) =>
      tween(part, { y: 0 }, { y: drop }, 17, 0.55, settle),
    );
    fade([me.element, deploy], 1, 0, 17.15);
    chips.forEach((chip) => fade(chip, 1, 0, 17.15));
    const line = pick(".wf-line-live");
    tween(line, { scaleX: 0 }, { scaleX: 1 }, 17.15, 0.9, "power2.inOut");
    fade(pick(".wf-live"), 0, 1, 18.05);
    fade(line, 1, 0, 18.1);

    // The kite leaves the page: swapped for its twin in the same pose.
    fade(pick(".wf-hero-kite"), 1, 0, 18.1, 0.001);
    fade(all<SVGElement>(".wf-fly"), 0, 1, 18.1, 0.001);
    tween(air, { f: 0 }, { f: 1 }, 18.1, 1.7);
    tl.to({}, { duration: END - 19.8 }, 19.8);

    // Set every tween up once, in order, so none of them learns its start from
    // wherever the playhead happened to jump from.
    tl.progress(1).progress(0);
  }, stage);

  const draw = (wind?: { x: number; y: number; r: number }) =>
    flyers.forEach(({ size, kite, string }) => {
      const pose = flight(size, air.f, wind);
      kite.setAttribute("transform", pose.kite);
      string.setAttribute("d", pose.string);
      string.setAttribute("opacity", String(pose.opacity));
    });
  draw();

  return {
    seek(t) {
      tl.seek(t);
      draw();
    },
    breathe(t, now) {
      // No wind until the kite is off the page.
      const f = t > 18.1 ? air.f : 0;
      if (!f) return;
      draw({
        x: Math.sin(now / 900) * 5 * f,
        y: Math.sin(now / 640) * 6 * f,
        r: Math.sin(now / 760) * 5 * f,
      });
    },
    revert() {
      context.revert();
      styled.forEach(([element, style]) => {
        if (style === null) element.removeAttribute("style");
        else element.setAttribute("style", style);
      });
      air.f = 1;
      draw();
      flyers.forEach(({ string }) => string.removeAttribute("opacity"));
    },
  };
}
