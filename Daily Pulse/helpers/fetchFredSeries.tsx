export type FredObservation = { date: string; value: number };

/**
 * Server-side: one FRED (St. Louis Fed) series since `since` (YYYY-MM-DD), from the public CSV download
 * (no API key). Missing values are skipped; oldest first.
 */
export async function fetchFredSeries(id: string, since: string): Promise<FredObservation[]> {
  const response = await fetch(
    `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(id)}&cosd=${since}`,
    // No browser-style User-Agent: FRED's bot filter stalls "Mozilla/…" requests from cloud servers.
    { headers: { Accept: "text/csv" }, signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`FRED ${id} answered ${response.status}`);
  const rows = (await response.text()).trim().split("\n").slice(1);
  const observations: FredObservation[] = [];
  for (const row of rows) {
    const [date, raw] = row.split(",");
    if (!date || !raw || raw.trim() === ".") continue;
    const value = Number(raw);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(value)) observations.push({ date, value });
  }
  if (observations.length === 0) throw new Error(`FRED ${id}: no observations`);
  return observations;
}