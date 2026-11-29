import type { Treasury } from "../endpoints/markets_GET.schema";

type YieldDay = { date: string; value: number };

/** "11/27/2026" → "2026-11-27" */
const isoFromUs = (mdy: string) => {
  const [m, d, y] = mdy.split("/");
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
};

async function loadYear(year: number): Promise<YieldDay[]> {
  const response = await fetch(
    `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${year}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${year}&page&_format=csv`,
    { headers: { Accept: "text/csv" }, signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`Treasury ${year} answered ${response.status}`);
  const lines = (await response.text()).trim().split(/\r?\n/);
  const header = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
  const col = header.indexOf("10 Yr");
  if (col < 0) throw new Error("Treasury CSV has no 10 Yr column");
  const days: YieldDay[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const value = Number(cells[col]);
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(cells[0]) && cells[col] !== "" && Number.isFinite(value)) {
      days.push({ date: isoFromUs(cells[0]), value });
    }
  }
  return days;
}

/**
 * Server-side: the 10-year Treasury par yield from the U.S. Treasury's daily yield curve (public domain), with the
 * change versus the previous trading day. Published once a day after the market closes.
 */
export async function fetchTreasury10y(): Promise<Treasury> {
  const year = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(new Date()));
  let days = await loadYear(year);
  if (days.length < 2) days = [...(await loadYear(year - 1)), ...days];
  days.sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) throw new Error("Treasury: no 10-year observations");
  const latest = days[days.length - 1];
  const prev = days.length >= 2 ? days[days.length - 2] : null;
  return {
    value: latest.value,
    changeBps: prev ? Math.round((latest.value - prev.value) * 100) : null,
    asOf: `${latest.date}T21:00:00.000Z`,
  };
}