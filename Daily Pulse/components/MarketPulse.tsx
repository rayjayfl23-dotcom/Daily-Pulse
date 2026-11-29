import {
  ChartCandlestick,
  Sparkles,
  TrendingUp,
  TrendingDown,
  MoveHorizontal,
  Landmark,
  Home,
} from "lucide-react";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { useMarkets } from "../helpers/useMarkets";
import { useMarketMovers } from "../helpers/useMarketMovers";
import { useBriefLinkClick } from "../helpers/BriefContext";
import type { FedRates, HousingStat, MarketIndex, Treasury } from "../endpoints/markets_GET.schema";
import type { Mover, MoverSource } from "../endpoints/marketMovers_GET.schema";
import styles from "./MarketPulse.module.css";

const ET = "America/New_York";

const fmt = (v: number, digits = 2) =>
  v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "+1.25" / "−0.40" / "0.00" */
function signed(v: number, digits = 2) {
  const rounded = Number(v.toFixed(digits));
  if (rounded === 0) return fmt(0, digits);
  return `${rounded > 0 ? "+" : "−"}${fmt(Math.abs(rounded), digits)}`;
}

const tone = (v: number) => (v > 0 ? styles.up : v < 0 ? styles.down : styles.flat);
const arrow = (v: number) => (v > 0 ? "▲" : v < 0 ? "▼" : "•");

const etDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ET }).format(d);

function quotesLabel(iso: string | null, open: boolean) {
  const state = open ? "Market open" : "Market closed";
  if (!iso) return state;
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ET });
  const day = etDate(d) === etDate(new Date()) ? "" : `${d.toLocaleDateString("en-US", { weekday: "short", timeZone: ET })} `;
  return `${state} · ${day}${time} ET`;
}

function shortDate(ymd: string, withYear = false) {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

function obsLabel(h: HousingStat) {
  const d = new Date(`${h.date}T12:00:00Z`);
  return h.frequency === "week"
    ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
    : d.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

function housingValue(h: HousingStat) {
  switch (h.format) {
    case "rate":
      return `${fmt(h.value)}%`;
    case "usd":
      return `$${Math.round(h.value).toLocaleString("en-US")}`;
    case "changePct":
      return `${signed(h.value, 1)}%`;
    case "units":
      return h.value >= 1e6 ? `${fmt(h.value / 1e6, 2)}M` : `${Math.round(h.value / 1e3).toLocaleString("en-US")}K`;
  }
}

function housingChange(c: NonNullable<HousingStat["change"]>) {
  const amount = c.format === "pts" ? `${signed(c.amount, 2)} pt` : `${signed(c.amount, 1)}%`;
  const vs = c.period === "week" ? "vs last week" : c.period === "month" ? "vs last month" : "vs a year ago";
  return `${amount} ${vs}`;
}

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const w = 100;
  const h = 26;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points
    .map((p, i) => `${((i / (points.length - 1)) * w).toFixed(2)},${(h - 2 - ((p - min) / span) * (h - 4)).toFixed(2)}`)
    .join(" ");
  const up = points[points.length - 1] >= points[0];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={`${styles.sparkline} ${up ? styles.up : styles.down}`} aria-hidden>
      <polyline
        points={coords}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SourceLink({ source }: { source: MoverSource }) {
  const briefClick = useBriefLinkClick();
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.source}
      onClick={briefClick({ url: source.url, title: source.title, source: source.publisher, snippet: "" })}
    >
      {source.publisher} ›
    </a>
  );
}

function StocksCard({ indices, open, asOf }: { indices: MarketIndex[]; open: boolean; asOf: string | null }) {
  return (
    <section className={styles.card} aria-label="Stock market">
      <header className={styles.header}>
        <h3 className={styles.title}>
          <ChartCandlestick size={15} aria-hidden /> Stocks
        </h3>
        <span className={styles.status}>
          <span className={`${styles.dot} ${open ? styles.dotOpen : ""}`} aria-hidden />
          {quotesLabel(asOf, open)}
        </span>
      </header>
      <div className={styles.indexGrid}>
        {indices.map((i) => (
          <div key={i.symbol} className={styles.tile}>
            <span className={styles.tileLabel}>{i.name}</span>
            <span className={styles.indexPrice}>{fmt(i.price)}</span>
            <span className={`${styles.change} ${tone(i.changePercent)}`}>
              <span aria-hidden>{arrow(i.changePercent)}</span> {signed(i.change)} ({signed(i.changePercent)}%)
            </span>
            <Sparkline points={i.spark} />
          </div>
        ))}
      </div>
      <p className={styles.cardNote}>Lines show the past month.</p>
    </section>
  );
}

function MoverRow({ mover }: { mover: Mover }) {
  return (
    <li className={styles.mover}>
      <div className={styles.moverHead}>
        <span className={styles.ticker}>{mover.symbol}</span>
        <span className={styles.moverName}>{mover.name}</span>
        <span className={styles.moverPrice}>${fmt(mover.price)}</span>
        <span className={`${styles.pill} ${tone(mover.changePercent)}`}>{signed(mover.changePercent, 1)}%</span>
      </div>
      {mover.reason ? (
        <p className={styles.reason}>
          {mover.reason} {mover.source && <SourceLink source={mover.source} />}
        </p>
      ) : (
        <p className={styles.reasonMuted}>No news story explains this move yet.</p>
      )}
    </li>
  );
}

function MoversCard() {
  const { data, isFetching, error, refetch } = useMarketMovers();

  return (
    <section className={styles.aiCard} aria-label="Why stocks moved" aria-busy={!data && isFetching}>
      <header className={styles.header}>
        <h3 className={styles.title}>
          <Sparkles size={15} aria-hidden /> Why stocks moved
        </h3>
        <span className={styles.aiChip}>AI</span>
      </header>

      {!data && isFetching ? (
        <div className={styles.loading}>
          <p className={styles.thinking}>Pulse is reading today’s market coverage…</p>
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skShort} />
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skShort} />
        </div>
      ) : error && !data ? (
        <div className={styles.inlineError}>
          Today’s stock movers are unavailable right now.
          <Button variant="link" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : data ? (
        <>
          {data.factors.length > 0 && (
            <div className={styles.group}>
              <p className={styles.groupLabel}>What moved the market</p>
              <ul className={styles.list}>
                {data.factors.map((f) => (
                  <li key={f.text} className={styles.factor}>
                    <span
                      className={`${styles.factorIcon} ${f.direction === "up" ? styles.up : f.direction === "down" ? styles.down : styles.flat}`}
                      aria-hidden
                    >
                      {f.direction === "up" ? (
                        <TrendingUp size={13} />
                      ) : f.direction === "down" ? (
                        <TrendingDown size={13} />
                      ) : (
                        <MoveHorizontal size={13} />
                      )}
                    </span>
                    <p className={styles.factorText}>
                      {f.text} {f.source && <SourceLink source={f.source} />}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.gainers.length > 0 && (
            <div className={styles.group}>
              <p className={styles.groupLabel}>Biggest gainers</p>
              <ul className={styles.list}>
                {data.gainers.map((m) => (
                  <MoverRow key={m.symbol} mover={m} />
                ))}
              </ul>
            </div>
          )}
          {data.losers.length > 0 && (
            <div className={styles.group}>
              <p className={styles.groupLabel}>Biggest losers</p>
              <ul className={styles.list}>
                {data.losers.map((m) => (
                  <MoverRow key={m.symbol} mover={m} />
                ))}
              </ul>
            </div>
          )}
          <p className={styles.cardNote}>
            Largest US stock moves of the session ($10B+ companies first). AI explains each from today’s news and links
            the story. Not investment advice.
          </p>
        </>
      ) : null}
    </section>
  );
}

function RatesCard({ fed, treasury }: { fed: FedRates | null; treasury: Treasury | null }) {
  const today = etDate(new Date());
  const meeting = fed?.nextMeeting ?? null;
  const daysToDecision = meeting
    ? Math.round((Date.parse(`${meeting.end}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5)
    : null;
  const countdown =
    daysToDecision == null
      ? ""
      : daysToDecision <= 0
        ? "Decision today"
        : daysToDecision === 1
          ? "Decision tomorrow"
          : `In ${daysToDecision} days`;

  return (
    <section className={styles.card} aria-label="Interest rates">
      <header className={styles.header}>
        <h3 className={styles.title}>
          <Landmark size={15} aria-hidden /> Interest rates
        </h3>
        <span className={styles.status}>Fed · Treasury</span>
      </header>
      <div className={styles.statGrid}>
        {fed && (
          <div className={`${styles.tile} ${styles.wide}`}>
            <span className={styles.tileLabel}>Fed funds target</span>
            <span className={styles.statValue}>
              {fmt(fed.targetLow)}–{fmt(fed.targetHigh)}%
            </span>
            {fed.lastChange && (
              <span className={styles.statSub}>
                {fed.lastChange.bps > 0 ? "Raised" : "Cut"} {fmt(Math.abs(fed.lastChange.bps) / 100)} pt, effective{" "}
                {shortDate(fed.lastChange.date, true)}
              </span>
            )}
            {fed.effective != null && <span className={styles.statMeta}>Effective rate {fmt(fed.effective)}%</span>}
          </div>
        )}
        {meeting && (
          <div className={styles.tile}>
            <span className={styles.tileLabel}>Next Fed decision</span>
            <span className={styles.statValue}>{shortDate(meeting.end)}</span>
            <span className={styles.statSub}>{countdown}</span>
            <span className={styles.statMeta}>
              FOMC meets {shortDate(meeting.start)}–{shortDate(meeting.end).split(" ")[1]}
            </span>
          </div>
        )}
        {treasury && (
          <div className={styles.tile}>
            <span className={styles.tileLabel}>10-yr Treasury</span>
            <span className={styles.statValue}>{fmt(treasury.value)}%</span>
            {treasury.changeBps != null && (
              <span className={styles.statSub}>
                <span aria-hidden>{arrow(treasury.changeBps)}</span> {signed(treasury.changeBps, 0)} bps today
              </span>
            )}
            <span className={styles.statMeta}>Drives mortgage rates</span>
          </div>
        )}
      </div>
    </section>
  );
}

function HousingCard({ housing }: { housing: HousingStat[] }) {
  return (
    <section className={styles.card} aria-label="Real estate">
      <header className={styles.header}>
        <h3 className={styles.title}>
          <Home size={15} aria-hidden /> Real estate
        </h3>
        <span className={styles.status}>US housing</span>
      </header>
      <div className={styles.housingGrid}>
        {housing.map((h) => (
          <div key={h.id} className={styles.tile}>
            <span className={styles.tileLabel}>{h.label}</span>
            <span className={styles.statValue}>{housingValue(h)}</span>
            {h.change && (
              <span className={styles.statSub}>
                <span aria-hidden>{arrow(h.change.amount)}</span> {housingChange(h.change)}
              </span>
            )}
            <span className={styles.statMeta}>
              {h.source} · {obsLabel(h)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The Markets section's dashboard: stock indices, AI "why stocks moved", interest rates and the housing market. */
export function MarketPulse({ className }: { className?: string }) {
  const { data, isFetching, error, refetch } = useMarkets();

  return (
    <div className={`${styles.stack} ${className ?? ""}`}>
      {!data && isFetching ? (
        <section className={styles.card} aria-busy="true" aria-label="Loading market data">
          <div className={styles.indexGrid}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className={styles.skTile} />
            ))}
          </div>
        </section>
      ) : error && !data ? (
        <section className={styles.card}>
          <div className={styles.inlineError}>
            Market data is unavailable right now.
            <Button variant="link" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </section>
      ) : data && data.indices.length > 0 ? (
        <StocksCard indices={data.indices} open={data.marketOpen} asOf={data.quotesAsOf} />
      ) : null}

      <MoversCard />

      {data && (data.fed || data.treasury10y) && <RatesCard fed={data.fed} treasury={data.treasury10y} />}
      {data && data.housing.length > 0 && <HousingCard housing={data.housing} />}

      <p className={styles.fine}>
        Quotes from Yahoo Finance, which may be delayed. Fed funds rates from the Federal Reserve Bank of New York,
        10-year yield from the U.S. Treasury, mortgage rates from Freddie Mac, home prices from FHFA, new-home sales
        from the U.S. Census Bureau, and listings from Realtor.com via FRED. The EFFR is subject to the Terms of Use
        posted at newyorkfed.org. The New York Fed is not responsible for publication of the EFFR by Daily Pulse, does
        not sanction or endorse any particular republication, and has no liability for your use. Not investment advice.
      </p>
    </div>
  );
}
