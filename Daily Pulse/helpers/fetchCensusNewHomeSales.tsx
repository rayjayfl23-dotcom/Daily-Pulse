export type NewHomeSales = {
  /** Seasonally adjusted annual rate, in homes. */
  value: number;
  /** Percent change from the previous month, as the Census Bureau reports it. */
  changePct: number | null;
  /** First day of the month the figure is for (YYYY-MM-01). */
  date: string;
};

type CensusIndicator = { value?: string; change?: string; statPeriod?: string };

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** The JSON object right after `key` in `text`, found by matching braces outside strings. */
function objectAfter(text: string, key: string): string | null {
  const at = text.indexOf(key);
  if (at < 0) return null;
  const start = text.indexOf("{", at + key.length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Server-side: the Census Bureau's latest sales of new single-family homes (seasonally adjusted annual rate) and
 * its change from the month before, from the bureau's economic-indicators feed (public domain).
 */
export async function fetchCensusNewHomeSales(): Promise<NewHomeSales> {
  const response = await fetch("https://www.census.gov/economic-indicators/indicator.json", {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Census indicators answered ${response.status}`);
  const raw = objectAfter(await response.text(), '"RESSALES":');
  if (!raw) throw new Error("Census indicators: no RESSALES entry");
  const entry = JSON.parse(raw) as CensusIndicator;
  const value = Number(entry.value);
  const [monthName, year] = (entry.statPeriod ?? "").trim().toLowerCase().split(/\s+/);
  const month = MONTHS.indexOf(monthName);
  if (!Number.isFinite(value) || month < 0 || !/^\d{4}$/.test(year ?? "")) {
    throw new Error(`Census indicators: unexpected RESSALES entry ${raw.slice(0, 120)}`);
  }
  const change = Number.parseFloat((entry.change ?? "").replace(/[^\d.+-]/g, ""));
  return {
    value,
    changePct: Number.isFinite(change) ? change : null,
    date: `${year}-${String(month + 1).padStart(2, "0")}-01`,
  };
}