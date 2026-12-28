import test from "node:test";
import assert from "node:assert/strict";
import { parseCalendar } from "../lib/calendar.ts";

function page(total, days = 365) {
  let cells = "";
  for (let i = 0; i < days; i++) {
    const date = new Date(Date.UTC(2025, 11, 28) + i * 86400000)
      .toISOString()
      .slice(0, 10);
    const n = i % 2;
    cells += `<td data-date="${date}" id="d${i}" data-level="${n}"></td><tool-tip for="d${i}">${n || "No"} contributions on a day.</tool-tip>`;
  }
  return `<h2 id="js-contribution-activity-description">${total} contributions</h2>${cells}`;
}
test("a heading that counts a longer window does not lose the live days", () => {
  // On a Sunday GitHub's heading still includes days the grid has dropped.
  const days = parseCalendar(page(185));
  assert.equal(days.length, 365);
  assert.equal(
    days.reduce((n, d) => n + d.count, 0),
    182,
  );
});
test("a calendar with missing days or counts is refused", () => {
  assert.throws(() => parseCalendar(page(1, 200)));
  assert.throws(() =>
    parseCalendar(page(182).replace('for="d7"', 'for="nowhere"')),
  );
});
