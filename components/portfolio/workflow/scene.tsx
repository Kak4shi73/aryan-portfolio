import { Fragment, memo } from "react";
import { portfolio } from "../../../content/portfolio";
import { iconPath, tools, type Tool } from "../../../content/tools";

// Everything inside .wf-stage, drawn as the finished page: live, headline
// rewritten, kite flown, thread lit. The film only ever takes things back.
const copy = portfolio.workflow;

/** Where the kite lives, in world units, on the wide and the phone page. */
export const FLIGHT = {
  wide: {
    home: { x: 582, y: 221, s: 1.65 },
    end: { x: 762, y: 76, s: 1.22 },
    // The right end of the button, once the browser bar has pushed it down.
    anchor: { x: 260, y: 333 },
    swing: 70,
    // How far the string hangs, so that it passes under the menu.
    sag: 128,
  },
  narrow: {
    home: { x: 250, y: 248, s: 0.88 },
    end: { x: 298, y: 154, s: 0.86 },
    anchor: { x: 150, y: 251 },
    swing: 30,
    sag: 60,
  },
};
const still = { x: 0, y: 0, r: 0 };

/** The kite and its string at f (0 on the page, 1 flown), plus a little wind. */
export function flight(phone: boolean, f: number, wind = still) {
  const { home, end, anchor, swing, sag } = phone ? FLIGHT.narrow : FLIGHT.wide;
  const arc = Math.sin(f * Math.PI);
  const n = (value: number) => Math.round(value * 100) / 100;
  const x = n(home.x + (end.x - home.x) * f - arc * swing + wind.x);
  const y = n(home.y + (end.y - home.y) * Math.sin((f * Math.PI) / 2) + wind.y);
  const turn = n(18 - arc * 34 + wind.r);
  const size = n(home.s + (end.s - home.s) * f);
  return {
    kite: `translate(${x} ${y}) rotate(${turn}) scale(${size})`,
    string: `M${x} ${y}Q${n((x + anchor.x) / 2 + 40)} ${n((y + anchor.y) / 2 + sag * f)} ${anchor.x} ${anchor.y}`,
    opacity: f,
  };
}

function Icon({ tool, title }: { tool: Tool; title?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={iconPath(tool)}
      alt=""
      title={title ? tools[tool][0] : undefined}
      draggable={false}
    />
  );
}
function Tick({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="-5 -5 30 30" fill="none">
      <path
        d="M4 10l4 4 8-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Diamond({ color }: { color: string }) {
  return (
    <>
      <path d="M0-50 40 0 0 62-40 0Z" fill={color} />
      <path d="M0-50 40 0H0Z" fill="#fff" opacity=".22" />
      <path
        d="M0-50V62M-40 0Q0-30 40 0"
        fill="none"
        stroke="#123561"
        strokeWidth="2.4"
      />
    </>
  );
}
function Kite() {
  return (
    <>
      <Diamond color="#fa502a" />
      <path
        d="M0 62c-8 16 14 22 4 40s10 26-2 42"
        fill="none"
        stroke="#123561"
        strokeWidth="1.8"
      />
      <path
        d="m-2 84-9-5v11zm0 0 9-5v11zM5 110l-9-5v11zm0 0 9-5v11zM3 136l-9-5v11zm0 0 9-5v11z"
        fill="#225ce2"
      />
    </>
  );
}
// Each letter is its own element: the film moves them, and never writes text.
function Letters({ text }: { text: string }) {
  return text.split(" ").map((word, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span className="wf-word">
        {Array.from(word, (letter, at) => (
          <span data-l="" key={at}>
            {letter}
          </span>
        ))}
      </span>
    </Fragment>
  ));
}

function Note() {
  return (
    <div className="wf-wire">
      <svg className="wf-pencil">
        <path
          className="wf-pencil-kite"
          pathLength="1"
          d="M488 72l66 84-66 100-66-100 66-84v184M422 156q66-48 132 0M488 256c-18 34 26 46 4 76s10 34-6 58"
        />
        <path
          className="wf-pencil-nav"
          pathLength="1"
          d="M358 40h40m26 0h40m26 0h40m26 0h40"
        />
      </svg>
      <div className="wf-note">{copy.note}</div>
      <div className="wf-plan">
        {copy.tasks.map(([name, hint]) => (
          <div className="wf-task" key={name}>
            <i className="wf-box">
              <Tick className="wf-box-tick" />
            </i>
            {name}
            <em>{hint}</em>
          </div>
        ))}
      </div>
      <div className="wf-approve">{copy.approve}</div>
      <div className="wf-stamp">{copy.approved}</div>
    </div>
  );
}
function Page() {
  return (
    <div className="wf-paint">
      <div className="wf-sky">
        <svg
          className="wf-town"
          viewBox="0 0 300 120"
          preserveAspectRatio="xMidYMax slice"
        >
          <path
            fill="#b9d0f8"
            d="M0 70h26V52h22v18h14V40q17-22 34 0v30h24V58h30v18h18V34h8V22h6v12h8v42h26V56h34v20h16V62h34v58H0Z"
          />
          <path
            fill="#a3c0f4"
            d="M0 96h38V82h10v14h44v-8h40v12h30V78h6v-8h16v8h6v22h34V90h42v8h34v22H0Z"
          />
        </svg>
        <svg className="wf-far" viewBox="0 0 200 200">
          <g transform="translate(46 66) rotate(-16) scale(.24)">
            <Diamond color="#225ce2" />
          </g>
          <g transform="translate(160 148) rotate(12) scale(.17)">
            <Diamond color="#ffc46b" />
          </g>
          <path
            d="M46 66q-8 46-46 76M160 148q-14 34-54 52"
            fill="none"
            stroke="#12356155"
            strokeWidth=".8"
          />
        </svg>
      </div>
      <div className="wf-nav">
        <strong>{copy.brand}</strong>
        {copy.menu.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
      <svg className="wf-hero-kite" viewBox="-60 -70 120 230">
        <g transform="rotate(18)">
          <Kite />
        </g>
      </svg>
      <div className="wf-headline">
        <span className="wf-final">
          <Letters text={copy.headline} />
        </span>
      </div>
      <div className="wf-draft">
        {copy.draft.map((line) => (
          <span className="wf-draft-line" key={line}>
            <Letters text={line} />
            <svg
              className="wf-strike"
              viewBox="0 0 100 20"
              preserveAspectRatio="none"
            >
              <path
                pathLength="1"
                d="M1 13C22 9 46 12.5 68 9.5S90 8.5 99 7"
                fill="none"
              />
            </svg>
          </span>
        ))}
      </div>
      <div className="wf-margin">{copy.margin}</div>
      <div className="wf-cta">{copy.cta}</div>
      <div className="wf-shelf">
        {copy.kites.map(([name, color]) => (
          <div className="wf-card" key={name}>
            <svg className="wf-ghost" viewBox="-42 -52 84 116">
              <path d="M0-50 40 0 0 62-40 0ZM0-50V62M-40 0Q0-30 40 0" />
            </svg>
            <div className="wf-card-fill">
              <svg viewBox="-42 -52 84 116">
                <Diamond color={color} />
              </svg>
              <b>{name}</b>
            </div>
          </div>
        ))}
      </div>
      <div className="wf-scan" />
    </div>
  );
}

const syntax =
  /\b(export|default|async|function|const|await|return)\b|("[^"]*")|(Page|getKites)|(Hero|Headline|Shelf)/g;
const kinds = ["", "wf-k", "wf-s", "wf-c", "wf-o"];
function Code({ line }: { line: string }) {
  const parts = [];
  let end = 0;
  for (const match of line.matchAll(syntax)) {
    parts.push(line.slice(end, match.index));
    const kind = [1, 2, 3, 4].find((group) => match[group])!;
    parts.push(
      <span className={kinds[kind]} key={match.index}>
        {match[0]}
      </span>,
    );
    end = match.index + match[0].length;
  }
  parts.push(line.slice(end));
  return <div className="wf-code-line">{parts}</div>;
}
function Kit({ items }: { items: Tool[] }) {
  return (
    <div className="wf-kit">
      {items.map((tool) => (
        <Icon tool={tool} title key={tool} />
      ))}
    </div>
  );
}

function World() {
  const flown = [
    ["wide", flight(false, 1)],
    ["narrow", flight(true, 1)],
  ] as const;
  return (
    <div className="wf-world">
      <div className="wf-shadow" />
      <div className="wf-object">
        <div className="wf-sheet wf-data">
          <div className="wf-table">{copy.table}</div>
          <Kit items={copy.dataKit} />
          {copy.kites.map(([name, color, shape]) => (
            <div className="wf-record" key={name}>
              <i style={{ background: color }} />
              {name}
              <span>{shape}</span>
              <Tick className="wf-record-ok" />
            </div>
          ))}
        </div>
        <div className="wf-sheet wf-editor">
          <div className="wf-code">
            {copy.code.map((line, index) => (
              <Code line={line} key={index} />
            ))}
          </div>
          <Kit items={copy.codeKit} />
        </div>
        <div className="wf-sheet wf-picture">
          <Note />
          <Page />
          <div className="wf-edge" />
          <div className="wf-deploy">{copy.deploy}</div>
          <div className="wf-bar">
            <i />
            <i />
            <i />
            <span className="wf-live">{copy.live}</span>
            <span className="wf-address">{copy.address}</span>
            <div className="wf-line-live" />
          </div>
        </div>
      </div>
      {copy.tags.map(([name, by, tool], index) => (
        <div className="wf-tag" data-t={index} key={name}>
          <Icon tool={tool} />
          {name}
          <span>{by}</span>
        </div>
      ))}
      {["me", "0", "1", "2"].map((who) => (
        <div
          className={who === "me" ? "wf-cursor me" : "wf-cursor"}
          data-a={who === "me" ? undefined : who}
          key={who}
        >
          <svg
            viewBox="-3 -3 30 34"
            fill="currentColor"
            stroke="#fff"
            strokeWidth="2"
            strokeLinejoin="round"
          >
            <path d="M0 0L6 26l5-10 12-3Z" />
          </svg>
          {who === "me" && <b>{copy.author}</b>}
        </div>
      ))}
      <div className="wf-chips">
        {copy.checks.map(([name, tool]) => (
          <span className="wf-chip" key={name}>
            <Icon tool={tool} />
            {name}
            <Tick className="wf-chip-tick" />
          </span>
        ))}
      </div>
      {flown.map(([size, pose]) => (
        <svg className={"wf-fly " + size} key={size}>
          <path
            className="wf-string"
            d={pose.string}
            fill="none"
            stroke="#123561"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <g className="wf-flyer" transform={pose.kite}>
            <Kite />
          </g>
        </svg>
      ))}
    </div>
  );
}

// One line is me; it parts into three for the agents and comes back.
const trunk = ["M0 20H195", "M530 20H1000"];
const strands = [
  [
    "design",
    "M195 20C217 20 218 8 240 8H330C360 8 360 32 390 32H480C505 32 505 20 530 20",
  ],
  [
    "data",
    "M195 20C217 20 218 32 240 32H330C360 32 360 8 390 8H480C505 8 505 20 530 20",
  ],
  ["code", "M195 20H530"],
];
function Threads({ lit }: { lit?: boolean }) {
  return (
    <svg
      className={lit ? "wf-thread-lit" : "wf-thread-rail"}
      viewBox="0 0 1000 40"
      preserveAspectRatio="none"
      aria-hidden
    >
      {strands.map(([name, d]) => (
        <path className={"wf-strand " + name} d={d} key={name} />
      ))}
      {trunk.map((d) => (
        <path className="wf-strand me" d={d} key={d} />
      ))}
    </svg>
  );
}
function History({ live }: { live: boolean }) {
  const Stop = live ? "button" : "span";
  return (
    <div className="wf-history">
      <div
        className="wf-thread"
        {...(live && {
          role: "slider",
          tabIndex: 0,
          "aria-label": copy.history,
          "aria-valuemin": 0,
          "aria-valuemax": 100,
        })}
      >
        <Threads />
        <Threads lit />
        <i className="wf-knot" />
        <i className="wf-knot" />
        <i className="wf-head" />
      </div>
      <div className="wf-stops">
        {copy.stops.map((name, index) => (
          <Stop
            key={name}
            data-stop={index}
            {...(live && { type: "button" as const })}
          >
            {name}
          </Stop>
        ))}
      </div>
    </div>
  );
}

export const Scene = memo(function Scene({ live }: { live: boolean }) {
  return (
    <div className="wf-stage">
      <div className="wf-bench" aria-hidden>
        <World />
      </div>
      <History live={live} />
      <ol className="wf-captions">
        {copy.captions.map(([text, items]) => (
          <li className="wf-phase" key={text}>
            <p>{text}</p>
            <span className="wf-icons">
              {items.map((tool) => (
                <Icon tool={tool} title key={tool} />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
});
