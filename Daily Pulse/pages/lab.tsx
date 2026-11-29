import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FlaskConical, Search, Check, Loader2 } from "lucide-react";
import { getSearchLab, type OutputType, type EngineRun, type SearchEngine } from "../endpoints/searchLab_GET.schema";
import { postSearchEngine } from "../endpoints/searchEngine_POST.schema";
import { timeAgo } from "../helpers/timeAgo";
import { toast } from "../helpers/toast";
import styles from "./lab.module.css";

const ENGINES: { id: SearchEngine; name: string; cost: string }[] = [
  { id: "tinyfish", name: "TinyFish", cost: "Free up to 12,000 searches a day" },
  { id: "exa", name: "Exa", cost: "About 1¢ a search · includes page text" },
  { id: "firecrawl", name: "Firecrawl", cost: "2 credits per 10 results" },
];
const PRESETS = ["Fed interest rates", "NFL Thanksgiving", "AI chips Nvidia", "holiday travel", "Black Friday deals"];
type Range = "day" | "week" | "month";

function stats(run: EngineRun, now: number) {
  const outlets = new Set(run.results.map((r) => r.publisher)).size;
  const fresh = run.results.filter((r) => r.publishedAt && now - Date.parse(r.publishedAt) < 864e5).length;
  return { count: run.results.length, outlets, fresh, seconds: run.ms / 1000 };
}

/** Owner tool (preview only): the same news search through all three engines, and the switch for the whole app. */
export default function LabPage() {
  const [q, setQ] = useState("top news today");
  const [range, setRange] = useState<Range>("week");
  const [data, setData] = useState<OutputType | null>(null);
  const [active, setActive] = useState<SearchEngine | null>(null);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState<SearchEngine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const compare = async (query = q) => {
    const text = query.trim();
    if (text.length < 2) return;
    setQ(text);
    setLoading(true);
    setError(null);
    try {
      const out = await getSearchLab({ q: text, range });
      setData(out);
      setActive(out.active);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The lab is unavailable.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void compare("top news today");
    // Run once on open so the current engine shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const use = async (engine: SearchEngine) => {
    setSwitching(engine);
    try {
      const { active: now } = await postSearchEngine({ engine });
      setActive(now);
      const name = ENGINES.find((e) => e.id === now)?.name ?? now;
      toast.success(`${name} now powers the app’s search`, {
        description: "Search, topics, Ask Pulse, trending, market movers and Brief coverage. Live within a minute; cached results refresh over the next hour.",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't switch engines");
    } finally {
      setSwitching(null);
    }
  };

  const all = data?.runs.map((r) => ({ run: r, s: stats(r, now) })) ?? [];
  const best = (pick: (s: ReturnType<typeof stats>) => number, low = false) => {
    const vals = all.filter((a) => a.run.connected && !a.run.error && a.s.count > 0).map((a) => pick(a.s));
    if (vals.length < 2) return null;
    return low ? Math.min(...vals) : Math.max(...vals);
  };
  const bestCount = best((s) => s.count);
  const bestOutlets = best((s) => s.outlets);
  const bestFresh = best((s) => s.fresh);
  const bestTime = best((s) => s.seconds, true);

  return (
    <div className={styles.page}>
      <title>Search lab | Daily Pulse</title>
      <meta name="robots" content="noindex" />

      <header className={styles.header}>
        <Link to="/me" className={styles.back}>
          ← Back
        </Link>
        <h1 className={styles.title}>
          <FlaskConical size={22} aria-hidden /> Search lab
        </h1>
        <p className={styles.sub}>Owner tool · works only in the preview. Compare engines, then pick one for the whole app.</p>
      </header>

      <section className={styles.card}>
        <h2 className={styles.h2}>Engine the app uses</h2>
        <div className={styles.engines}>
          {ENGINES.map((e) => {
            const on = active === e.id;
            const run = data?.runs.find((r) => r.engine === e.id);
            return (
              <button
                key={e.id}
                type="button"
                className={`${styles.engine} ${on ? styles.engineOn : ""}`}
                disabled={!!switching || on || run?.connected === false}
                onClick={() => void use(e.id)}
                aria-pressed={on}
              >
                <span className={styles.engineName}>
                  {switching === e.id ? <Loader2 size={14} className={styles.spin} /> : on ? <Check size={14} /> : null}
                  {e.name}
                </span>
                <span className={styles.engineCost}>{run?.connected === false ? "Not connected" : e.cost}</span>
              </button>
            );
          })}
        </div>
        <p className={styles.note}>
          Switching changes the live app too (it shares this database). If the chosen engine fails, TinyFish answers instead.
        </p>
      </section>

      <form
        className={styles.searchRow}
        onSubmit={(ev) => {
          ev.preventDefault();
          void compare();
        }}
      >
        <label className={styles.search}>
          <Search size={16} aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Any news search" aria-label="Search words" />
        </label>
        <button type="submit" className={styles.go} disabled={loading}>
          {loading ? <Loader2 size={16} className={styles.spin} /> : "Compare"}
        </button>
      </form>
      <div className={styles.chips}>
        {(["day", "week", "month"] as Range[]).map((r) => (
          <button key={r} type="button" className={`${styles.chip} ${range === r ? styles.chipOn : ""}`} onClick={() => setRange(r)}>
            Past {r}
          </button>
        ))}
        {PRESETS.map((p) => (
          <button key={p} type="button" className={styles.chip} onClick={() => void compare(p)}>
            {p}
          </button>
        ))}
      </div>

      {error && <p className={styles.error}>{error}</p>}

      {data && (
        <>
          <div className={styles.scoreboard}>
            {all.map(({ run, s }) => {
              const name = ENGINES.find((e) => e.id === run.engine)?.name;
              return (
                <div key={run.engine} className={`${styles.score} ${active === run.engine ? styles.scoreActive : ""}`}>
                  <span className={styles.scoreName}>{name}</span>
                  {run.error || !run.connected ? (
                    <span className={styles.scoreError}>{run.connected ? "Failed" : "Not connected"}</span>
                  ) : (
                    <dl className={styles.metrics}>
                      <div className={bestCount === s.count ? styles.win : ""}>
                        <dt>Results</dt>
                        <dd>{s.count}</dd>
                      </div>
                      <div className={bestOutlets === s.outlets ? styles.win : ""}>
                        <dt>Outlets</dt>
                        <dd>{s.outlets}</dd>
                      </div>
                      <div className={bestFresh === s.fresh ? styles.win : ""}>
                        <dt>Last 24h</dt>
                        <dd>{s.fresh}</dd>
                      </div>
                      <div className={bestTime === s.seconds ? styles.win : ""}>
                        <dt>Time</dt>
                        <dd>{s.seconds.toFixed(1)}s</dd>
                      </div>
                    </dl>
                  )}
                  {run.withText > 0 && <span className={styles.textBadge}>{run.withText} with full text</span>}
                </div>
              );
            })}
          </div>

          {data.runs.map((run) => (
            <section key={run.engine} className={styles.results}>
              <h2 className={styles.h2}>
                {ENGINES.find((e) => e.id === run.engine)?.name}
                {active === run.engine && <span className={styles.activeTag}>In use</span>}
              </h2>
              {run.error && <p className={styles.error}>{run.error}</p>}
              {!run.error && run.results.length === 0 && (
                <p className={styles.empty}>{run.connected ? "No results." : "Not connected."}</p>
              )}
              <ol className={styles.list}>
                {run.results.map((r) => (
                  <li key={r.url}>
                    <a href={r.url} target="_blank" rel="noreferrer" className={styles.item}>
                      <span className={styles.itemMeta}>
                        {r.publisher}
                        {r.publishedAt && <> · {timeAgo(r.publishedAt, now)}</>}
                      </span>
                      <span className={styles.itemTitle}>{r.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </>
      )}
    </div>
  );
}