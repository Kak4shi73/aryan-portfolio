// Browsers and Node disagree on Intl's short months ("Sep" or "Sept") and on the
// spaces inside date ranges. Text that is rendered on both sides is spelled here.
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const parts = (date: string) => date.split("-").map(Number);
export function monthName(date: string) {
  return months[parts(date)[1] - 1];
}
export function longDate(date: string) {
  const [year, , day] = parts(date);
  return [day, monthName(date), year].join(" ");
}
export function dateRange(from: string, to: string) {
  if (from === to) return longDate(to);
  const a = longDate(from).split(" "),
    b = longDate(to).split(" ");
  while (a.length > 1 && a.at(-1) === b[a.length - 1]) a.pop();
  return a.join(" ") + " – " + b.join(" ");
}
export function shortDate(date: string) {
  return parts(date)[2] + " " + monthName(date);
}
export function weekday(date: string) {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
    new Date(date).getUTCDay()
  ];
}
