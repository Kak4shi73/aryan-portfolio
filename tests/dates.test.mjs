import test from "node:test";
import assert from "node:assert/strict";
import { monthName, longDate, dateRange } from "../lib/dates.ts";
test("dates read the same in every browser", () => {
  assert.equal(monthName("2026-09-01"), "Sep");
  assert.equal(longDate("2026-12-06"), "6 Dec 2026");
  assert.equal(dateRange("2026-12-20", "2026-12-26"), "20 – 26 Dec 2026");
  assert.equal(dateRange("2026-08-30", "2026-09-05"), "30 Aug – 5 Sep 2026");
  assert.equal(
    dateRange("2025-12-28", "2026-01-03"),
    "28 Dec 2025 – 3 Jan 2026",
  );
  assert.equal(dateRange("2026-12-27", "2026-12-27"), "27 Dec 2026");
});
