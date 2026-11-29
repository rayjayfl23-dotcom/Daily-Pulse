import { sql } from "kysely";

/** Server-side: a YYYY-MM-DD string as a Postgres date, for comparing with date columns. */
export function sqlDate(date: string) {
  return sql<Date>`${date}::date`;
}
