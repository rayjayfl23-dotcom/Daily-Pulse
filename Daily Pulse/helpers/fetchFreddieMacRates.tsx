export type MortgageWeek = { date: string; rate30: number | null; rate15: number | null };

const num = (raw: string | undefined) => {
  const s = (raw ?? "").replace(/"/g, "").trim();
  if (s === "") return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
};

/**
 * Server-side: Freddie Mac's weekly Primary Mortgage Market Survey (PMMS) averages from its official history CSV,
 * the last `weeks` weeks, oldest first. Freddie Mac allows use with attribution and no alteration, so show the
 * numbers as published and credit "Freddie Mac".
 */
export async function fetchFreddieMacRates(weeks = 12): Promise<MortgageWeek[]> {
  const response = await fetch("https://www.freddiemac.com/pmms/docs/PMMS_history.csv", {
    headers: { Accept: "text/csv" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Freddie Mac PMMS answered ${response.status}`);
  const lines = (await response.text()).trim().split(/\r?\n/);
  const header = lines[0].split(",").map((h) => h.replace(/"/g, "").trim());
  const c30 = header.indexOf("pmms30");
  const c15 = header.indexOf("pmms15");
  if (c30 < 0) throw new Error("Freddie Mac CSV has no pmms30 column");
  const rows: MortgageWeek[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(",");
    const [m, d, y] = cells[0].replace(/"/g, "").trim().split("/");
    if (!y || !m || !d) continue;
    const rate30 = num(cells[c30]);
    if (rate30 == null) continue;
    rows.push({
      date: `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`,
      rate30,
      rate15: c15 >= 0 ? num(cells[c15]) : null,
    });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  if (rows.length === 0) throw new Error("Freddie Mac PMMS: no observations");
  return rows.slice(-weeks);
}