export function Monogram() {
  return (
    <svg
      className="signature"
      width="53"
      height="43"
      viewBox="0 0 58 49"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="ink"
        pathLength="1"
        strokeWidth="2.9"
        d="M4 40C12 28 34 4 38 5C40 6 22 43 32 40Q37 39 41 34"
      />
      <path
        className="ink"
        pathLength="1"
        strokeWidth="2.9"
        d="M3 30Q26 22 54 20"
      />
      <path
        className="ink"
        pathLength="1"
        strokeWidth="1.8"
        d="M12 45Q31 39 51 38"
      />
      <g data-dot="">
        <circle
          className="dot"
          cx="48"
          cy="32"
          r="2.4"
          stroke="none"
          fill="var(--accent)"
        />
      </g>
    </svg>
  );
}
export function Pad() {
  return (
    <svg
      viewBox="0 0 22 16"
      width="19"
      height="15"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M3 1h5v2h6V1h5v2h2v5h1v6h-2v1h-3v-2h-2v-2H7v2H5v2H2v-1H0V8h1V3h2zm2 3v2H3v2h2v2h2V8h2V6H7V4zm9 3v2h2V7zm3-3v2h2V4z"
      />
    </svg>
  );
}
export function Cat() {
  return (
    <svg
      className="cat"
      viewBox="0 0 29 19"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g fill="#101b2d" stroke="#101b2d" strokeWidth="2" strokeLinejoin="miter">
        <path
          data-tail=""
          fill="none"
          strokeWidth="4"
          d="M10 13H5V11H3V7H2V5"
        />
        <path data-tail="" fill="none" stroke="white" d="M10 13H5V11H3V7H2V5" />
        <path
          data-feet=""
          fill="none"
          strokeWidth="4"
          d="M10 14H8v2H5v1h4v-1h3v-2m6 0v2h2v1h4v-1h-2v-2"
        />
        <path
          data-feet=""
          d="M10 14H8v2H5v1h4v-1h3v-2m6 0v2h2v1h4v-1h-2v-2"
          strokeWidth="2"
          stroke="white"
        />
        <g data-stand="" fill="none">
          <path strokeWidth="4" d="M10 14v5M20 14v5" />
          <path stroke="white" d="M10 14v4M20 14v4" />
        </g>
        <path
          fill="white"
          d="M7 15v-4h2V9h9V3h1V2h1v1h1v2h3V4h1V3h1v4h1v5h-2v2h-6v1z"
        />
      </g>
      <path
        fill="#101b2d"
        d="M21 7h1v2h-1zm4 0h1v2h-1zm-2 3h2v1h-2zM8 14h3v1H8z"
      />
      <path fill="#ffc1b3" d="M19 4h1v2h-1zm0 6h2v1h-2z" />
      <path fill="#f44524" d="M16 9h2v3h2v2h-4z" />
      <path data-scarf="" fill="#ff4a27" d="M18 10h-5V8H9V7H5V5h5v1h4v2h4z" />
    </svg>
  );
}
export function Mushroom() {
  return (
    <svg
      className="cap"
      viewBox="0 0 16 14"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill="#101b2d" d="M4 1h8v2h2v2h2v5h-5v4H5v-4H0V5h2V3h2z" />
      <path fill="#ff4b29" d="M5 2h6v2h2v2h2v3H1V6h2V4h2z" />
      <path fill="#fff7e5" d="M5 3h3v2H5zM2 6h2v2H2zm8-1h2v2h-2zm-4 5h4v3H6z" />
    </svg>
  );
}
export function Birds() {
  return (
    <svg
      className="birds"
      viewBox="0 0 52 18"
      fill="none"
      stroke="#183456"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {[
        [1, 10],
        [15, 3],
        [29, 12],
        [40, 6],
      ].map(([x, y]) => (
        <path key={x} d={`M${x} ${y}h2v1h1v1h2v-1h1v-1h2`} />
      ))}
    </svg>
  );
}

// The sun of the pixel art, on its own so that it can set behind the glass.
const disc = Array.from({ length: 38 }, (_, y) => {
  const half = Math.round(Math.sqrt(19 * 19 - (y - 18.5) ** 2));
  return `M${22 - half} ${y}h${half * 2}v1h${-half * 2}z`;
}).join("");

export function Sun() {
  return (
    <svg
      className="sun"
      viewBox="0 0 44 38"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <path fill="#ff633e" d={disc} />
      <path
        fill="#ffb399"
        d="M0 25h44v1H0zM0 30h44v1H0zM0 32h44v1H0zM0 35h44v1H0z"
      />
    </svg>
  );
}
