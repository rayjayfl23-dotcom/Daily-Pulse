/** Today's date in Daily Pulse's home time zone (US Eastern), as YYYY-MM-DD. The daily quiz and poll roll over at local midnight. */
export function newsDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}