export type EffrDay = { date: string; rate: number; targetLow: number; targetHigh: number };

type NyFedRate = {
  effectiveDate: string;
  percentRate: number;
  targetRateFrom: number;
  targetRateTo: number;
};

/**
 * Server-side: the New York Fed's daily Effective Federal Funds Rate (EFFR) with the FOMC target range, from its
 * Markets Data API (no key), oldest first. The New York Fed's Terms of Use allow business use; wherever the rate is
 * shown, the notice in MarketPulse's footer must go with it.
 */
export async function fetchNyFedEffr(since: string): Promise<EffrDay[]> {
  const today = new Date().toISOString().slice(0, 10);
  const response = await fetch(
    `https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=${since}&endDate=${today}`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`NY Fed EFFR answered ${response.status}`);
  const data = (await response.json()) as { refRates?: NyFedRate[] };
  const days = (data.refRates ?? [])
    .filter(
      (r) =>
        /^\d{4}-\d{2}-\d{2}$/.test(r.effectiveDate) &&
        Number.isFinite(r.percentRate) &&
        Number.isFinite(r.targetRateFrom) &&
        Number.isFinite(r.targetRateTo),
    )
    .map((r) => ({ date: r.effectiveDate, rate: r.percentRate, targetLow: r.targetRateFrom, targetHigh: r.targetRateTo }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) throw new Error("NY Fed EFFR: no observations");
  return days;
}