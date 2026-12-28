export type Day = { date: string; count: number; level: number };
export function parseCalendar(html: string): Day[] {
  const tips = new Map<string, number>();
  for (const [, id, value] of html.matchAll(
    /<tool-tip\b[^>]*?\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on /gi,
  )) {
    tips.set(
      id,
      value.toLowerCase() === "no" ? 0 : Number(value.replaceAll(",", "")),
    );
  }
  const days: Day[] = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/gi)) {
    const date = tag.match(/data-date="(\d{4}-\d\d-\d\d)"/)?.[1];
    const level = Number(tag.match(/data-level="([0-4])"/)?.[1]);
    const count = tips.get(tag.match(/\bid="([^"]+)"/)?.[1] ?? "");
    if (
      !date ||
      !Number.isInteger(level) ||
      count === undefined ||
      !Number.isSafeInteger(count)
    )
      throw Error("Incomplete calendar cell");
    days.push({ date, count, level });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  // The total in GitHub's heading is not checked against the cells: the heading
  // counts a slightly longer window than the grid draws (on a Sunday the grid
  // drops a week that the heading still includes). Every cell has its own count,
  // so completeness is checked cell by cell instead.
  if (
    days.length < 365 ||
    days.length > 371 ||
    days.some(
      (day, i) =>
        Date.parse(day.date) !== Date.parse(days[0].date) + 86400000 * i ||
        (day.count === 0) !== (day.level === 0),
    )
  )
    throw Error("Incomplete GitHub calendar");
  return days;
}
