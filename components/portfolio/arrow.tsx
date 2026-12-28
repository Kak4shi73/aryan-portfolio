import "./arrow.css";
/** Two arrows in one window: the first leaves the way it points, the second follows. */
export function Arrow({ up = false }) {
  const d = up
    ? "M8 14V2.500M3 7.500l5-5 5 5"
    : "M3.5 12.500l9-9M5 3.500h7.500V11";
  return (
    <svg className={up ? "arrow up" : "arrow"} viewBox="0 0 16 16" aria-hidden>
      <path d={d} />
      <path d={d} />
    </svg>
  );
}
