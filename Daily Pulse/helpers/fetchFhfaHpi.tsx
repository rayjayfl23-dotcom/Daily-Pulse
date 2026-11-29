export type HpiMonth = { date: string; nsa: number; sa: number | null };

/**
 * Server-side: FHFA's monthly purchase-only House Price Index for the United States (public domain), oldest first.
 * FHFA publishes one 17 MB master CSV; the U.S. rows come early, so this streams it and stops once they are read
 * (about 0.5 MB).
 */
export async function fetchFhfaHpi(): Promise<HpiMonth[]> {
  const response = await fetch("https://www.fhfa.gov/hpi/download/monthly/hpi_master.csv", {
    headers: { Accept: "text/csv" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok || !response.body) throw new Error(`FHFA HPI answered ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const months: HpiMonth[] = [];
  let buffer = "";
  let finished = false;
  try {
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        // hpi_type,hpi_flavor,frequency,level,place_name,place_id,yr,period,index_nsa,index_sa,...
        const c = line.trim().split(",");
        const isUs = c[0] === "traditional" && c[1] === "purchase-only" && c[2] === "monthly" && c[5] === "USA";
        if (isUs) {
          const nsa = Number(c[8]);
          const sa = c[9] === "" ? null : Number(c[9]);
          if (Number.isFinite(nsa)) {
            months.push({ date: `${c[6]}-${c[7].padStart(2, "0")}-01`, nsa, sa: sa != null && Number.isFinite(sa) ? sa : null });
          }
        } else if (months.length > 0) {
          finished = true;
          break;
        }
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
  if (months.length === 0) throw new Error("FHFA HPI: no U.S. monthly rows");
  return months.sort((a, b) => a.date.localeCompare(b.date));
}