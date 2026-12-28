import type { LineId } from "../../content/guide";

/**
 * What Neel decides. Pure: something happens, and out comes a new state and a
 * list of things to do. It knows nothing of pixels, sound or time.
 */

export type Section =
  "hero" | "work" | "github" | "stack" | "workflow" | "education" | "contact";
export type Spot = {
  /** What he stands by: a key, a row, or the section itself. */
  id: string;
  section: Section;
  line: LineId;
  /** Tapped over and over in ordinary use, so it is explained only once. */
  once?: boolean;
  /** Explained from where he already is. */
  stay?: boolean;
};
type Purpose = "hello" | "explain" | "unsure" | "quiet";
export type Mind = {
  mode:
    | "hidden"
    | "asking"
    | "waiting"
    | "walking"
    | "explaining"
    | "unsure"
    | "resting";
  /** What the visitor said to being shown around. */
  answer: "yes" | "no" | null;
  /** The section that has settled on the screen. */
  section: Section | null;
  spot: Spot | null;
  purpose: Purpose;
  line: LineId | null;
  told: readonly Section[];
  heard: readonly LineId[];
  /** He has asked "this one?" since anything last was clear. */
  guessed: boolean;
  /** Sections that went by with his first question open. */
  passed: number;
};
export type Happening =
  | { type: "start"; answer: Mind["answer"]; hidden: boolean; section: Section }
  | { type: "yes" | "no" | "skip" | "hide" | "call" }
  | { type: "show"; section: Section }
  | { type: "section"; section: Section }
  /** His place has left the screen. */
  | { type: "away" }
  | { type: "tap"; spot: Spot; sure: boolean }
  /** The mountain game has begun. */
  | { type: "game" }
  | { type: "there" }
  /** The line has been said to its end. */
  | { type: "done" };
export type Act =
  | { do: "go"; spot: Spot }
  | { do: "say"; line: LineId; ask: boolean }
  | { do: "stop" }
  | { do: "leave" };

export const newMind = (): Mind => ({
  mode: "hidden",
  answer: null,
  section: null,
  spot: null,
  purpose: "quiet",
  line: null,
  told: [],
  heard: [],
  guessed: false,
  passed: 0,
});

const home = (section: Section, line: LineId = "hello"): Spot => ({
  id: "home",
  section,
  line,
});
const intro = (section: Section): Spot => ({
  id: section,
  section,
  line: section,
});
const add = <T>(list: readonly T[], item: T) =>
  list.includes(item) ? list : [...list, item];

type Turn = [Mind, Act[]];

function go(mind: Mind, spot: Spot, purpose: Purpose): Turn {
  const acts: Act[] = mind.line ? [{ do: "stop" }] : [];
  return [
    { ...mind, mode: "walking", spot, purpose, line: null },
    [...acts, { do: "go", spot }],
  ];
}
function say(mind: Mind, mode: Mind["mode"], line: LineId): Turn {
  const ask = mode === "asking" || mode === "unsure";
  return [
    { ...mind, mode, line, heard: add(mind.heard, line) },
    [{ do: "say", line, ask }],
  ];
}
function hush(mind: Mind, mode: Mind["mode"]): Turn {
  return [
    { ...mind, mode, line: null, purpose: "quiet" },
    mind.line ? [{ do: "stop" }] : [],
  ];
}
/** Nothing left to do here: on to the section, if it is still new. */
function next(mind: Mind): Turn {
  const { section, told } = mind;
  if (!section || told.includes(section)) return hush(mind, "resting");
  return go({ ...mind, told: add(told, section) }, intro(section), "explain");
}

export function think(mind: Mind, event: Happening): Turn {
  const { mode, spot, answer } = mind;
  const still: Turn = [mind, []];
  if (mode === "hidden" && event.type !== "start" && event.type !== "show")
    return still;
  switch (event.type) {
    case "start": {
      const fresh = { ...newMind(), answer: event.answer };
      if (event.hidden) return [fresh, []];
      const here = { ...fresh, section: event.section };
      if (event.answer === "yes") return next(here);
      if (event.answer === "no") {
        const edge = { ...home(event.section), id: "edge" };
        return [
          { ...here, mode: "waiting", spot: edge },
          [{ do: "go", spot: edge }],
        ];
      }
      return go(here, home(event.section), "hello");
    }
    case "yes":
      if (mode === "asking")
        return say({ ...mind, answer: "yes" }, "explaining", "yes");
      if (mode === "unsure" && spot)
        return say({ ...mind, guessed: false }, "explaining", spot.line);
      return still;
    case "no":
      if (mode === "asking")
        return say({ ...mind, answer: "no" }, "waiting", "no");
      if (mode === "unsure") return say(mind, "explaining", "sorry");
      return still;
    case "section": {
      const here = { ...mind, section: event.section };
      const open =
        mode === "asking" || (mode === "walking" && mind.purpose === "hello");
      if (open) {
        if (spot?.section === event.section) return [here, []];
        // He brings the question along once. After that, silence is a no.
        if (mind.passed) return hush({ ...here, answer: "no" }, "waiting");
        return go({ ...here, passed: 1 }, home(event.section), "hello");
      }
      if (mode === "waiting") return [here, []];
      if (mode !== "resting" && (spot?.section === event.section || !spot))
        return [here, []];
      if (here.told.includes(event.section)) return [here, []];
      return next(here);
    }
    case "away":
      if (mode === "waiting" && mind.line) return hush(mind, "waiting");
      if (mode === "walking" && mind.purpose === "hello") return still;
      if (mode === "asking" || mode === "waiting" || mode === "resting")
        return still;
      return hush({ ...mind, section: null, spot: null }, "resting");
    case "tap": {
      if (answer !== "yes") return still;
      const told = add(mind.told, event.spot.section);
      if (!event.sure) {
        if (mind.guessed) return still;
        return go({ ...mind, told, guessed: true }, event.spot, "unsure");
      }
      const clear = { ...mind, told, guessed: false };
      const busy =
        mode === "explaining" ||
        (mode === "walking" && mind.purpose === "explain");
      const same = spot?.id === event.spot.id && spot.line === event.spot.line;
      if (busy && same) return [clear, []];
      const known = event.spot.once && mind.heard.includes(event.spot.line);
      return go(clear, event.spot, known ? "quiet" : "explain");
    }
    case "game":
      if (answer !== "yes") return still;
      return hush({ ...mind, told: add(mind.told, "hero") }, "resting");
    case "there":
      if (mode !== "walking" || !spot) return still;
      if (mind.purpose === "hello") return say(mind, "asking", spot.line);
      if (mind.purpose === "unsure") return say(mind, "unsure", "unsure");
      if (mind.purpose === "quiet") return [{ ...mind, mode: "resting" }, []];
      return say(mind, "explaining", spot.line);
    case "done":
      if (mode === "waiting" && mind.line && spot) {
        const edge = { ...spot, id: "edge" };
        return [
          { ...mind, line: null, spot: edge },
          [{ do: "stop" }, { do: "go", spot: edge }],
        ];
      }
      return mode === "explaining" ? next(mind) : still;
    case "skip":
      if (mode === "asking") return hush({ ...mind, answer: "no" }, "waiting");
      if (mode === "waiting") return hush(mind, "waiting");
      if (mode === "explaining") return next(mind);
      if (mode === "unsure") return hush(mind, "resting");
      if (mode === "walking" && mind.purpose !== "hello")
        return [{ ...mind, purpose: "quiet" }, []];
      return still;
    case "call": {
      const section = mind.section ?? spot?.section;
      if (!section) return still;
      if (mode === "waiting")
        return go({ ...mind, passed: 0 }, home(section), "hello");
      if (mode === "resting")
        return go(
          { ...mind, told: add(mind.told, section) },
          intro(section),
          "explain",
        );
      return still;
    }
    case "hide":
      return [
        { ...mind, mode: "hidden", line: null, spot: null, purpose: "quiet" },
        [{ do: "stop" }, { do: "leave" }],
      ];
    case "show":
      if (mode !== "hidden") return still;
      return go(
        { ...mind, answer: "yes", section: event.section },
        home(event.section, "back"),
        "explain",
      );
  }
}
