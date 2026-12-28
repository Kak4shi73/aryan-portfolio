import fallback from "../data/calendar.json";
import { portfolio } from "../content/portfolio";
import { parseCalendar } from "./calendar";
export async function activity() {
  try {
    const response = await fetch(
      "https://github.com/users/" + portfolio.account + "/contributions",
      { next: { revalidate: 21600 }, signal: AbortSignal.timeout(4500) },
    );
    if (response.ok) {
      const days = parseCalendar(await response.text());
      if (days.at(-1)!.date >= fallback.at(-1)!.date)
        return { days, saved: false };
    }
  } catch {
    /* Keep the dated, verified calendar visible when GitHub is unavailable. */
  }
  return { days: fallback, saved: true };
}
