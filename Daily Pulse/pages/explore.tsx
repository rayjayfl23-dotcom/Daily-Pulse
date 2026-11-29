import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Search, X, Plus, Check, Play } from "lucide-react";
import { STORY_ORDER } from "../components/StoryCircles";
import { ScoresStrip } from "../components/ScoresStrip";
import { sectionMeta } from "../helpers/sectionMeta";
import { sectionTheme } from "../helpers/sectionTheme";
import { useAllCards } from "../helpers/useAllCards";
import { useReactions } from "../helpers/useReactions";
import { useFollowedSections } from "../helpers/useFollowedSections";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { toast } from "../helpers/toast";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { StoryCard } from "../endpoints/cards_GET.schema";
import styles from "./explore.module.css";

type Filter = "all" | CategoryId;

function compact(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "")}k`;
}

function matches(c: StoryCard, q: string) {
  return `${c.hook} ${c.title} ${c.source} ${c.tldr.join(" ")}`.toLowerCase().includes(q);
}

export default function ExplorePage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { record } = usePulseProgress();
  const { isFollowing, toggle } = useFollowedSections();
  const { cards, isLoading, allFailed, loaded, total } = useAllCards(STORY_ORDER);
  const reactions = useReactions(loaded === total ? cards.map((c) => c.key) : []);
  const query = q.trim().toLowerCase();

  const inSection = cards.filter((c) => filter === "all" || c.category === filter);
  const shown = inSection
    .filter((c) => !query || matches(c, query))
    // Most-reacted first; the feed's own order breaks ties.
    .map((c, i) => ({ c, i, n: reactions.countsFor(c.key).total }))
    .sort((a, b) => b.n - a.n || a.i - b.i);

  const pick = (f: Filter) => {
    setFilter(f);
    if (f !== "all") record("section", { section: f });
  };

  const open = (c: StoryCard) => {
    const params = new URLSearchParams({ start: c.key });
    if (filter !== "all") params.set("section", filter);
    navigate(`/swipe?${params.toString()}`);
  };

  const follow = (c: CategoryId) => {
    const on = toggle(c);
    const { short } = sectionMeta[c];
    if (on) toast.success(`Following ${short}`, { description: "Its stories now lead your For you feed." });
    else toast(`Unfollowed ${short}`);
  };

  const section = filter === "all" ? null : sectionMeta[filter];
  const following = filter !== "all" && isFollowing(filter);

  return (
    <div className={styles.page}>
      <title>Explore | Daily Pulse</title>
      <meta name="description" content="Browse every AI story card from today, by section, in one grid." />

      <header className={styles.header}>
        <label className={styles.search}>
          <Search size={17} className={styles.searchIcon} aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search today’s stories"
            className={styles.searchInput}
            aria-label="Search today’s stories"
            enterKeyHint="search"
          />
          {q && (
            <button type="button" className={styles.clear} onClick={() => setQ("")} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </label>
        <div className={styles.chips} role="tablist" aria-label="Sections">
          {(["all", ...STORY_ORDER] as Filter[]).map((f) => {
            const meta = f === "all" ? null : sectionMeta[f];
            const Icon = meta?.Icon;
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`${styles.chip} ${filter === f ? styles.chipOn : ""}`}
                style={f === "all" ? undefined : sectionTheme(f)}
                onClick={() => pick(f)}
              >
                {Icon && <Icon size={13} aria-hidden />}
                {meta ? meta.short : "All"}
              </button>
            );
          })}
        </div>
      </header>

      {filter !== "all" && section && (
        <section className={styles.sectionCard} style={sectionTheme(filter)}>
          <span className={styles.sectionAura} aria-hidden />
          <span className={styles.sectionIcon} aria-hidden>
            <section.Icon size={28} />
          </span>
          <div className={styles.sectionText}>
            <h1 className={styles.sectionTitle}>{section.short}</h1>
            <p className={styles.sectionMeta}>
              {inSection.length} AI stories today{following ? " · following" : ""}
            </p>
          </div>
          <div className={styles.sectionActions}>
            <button
              type="button"
              className={`${styles.followButton} ${following ? styles.followingButton : ""}`}
              onClick={() => follow(filter)}
              aria-pressed={following}
            >
              {following ? <Check size={15} /> : <Plus size={15} />} {following ? "Following" : "Follow"}
            </button>
            <Link to={`/swipe?section=${filter}`} className={styles.watchButton} aria-label={`Swipe ${section.short} stories`}>
              <Play size={15} fill="currentColor" />
            </Link>
          </div>
        </section>
      )}

      <div className={styles.gridWrap}>
        {filter === "sports" && <ScoresStrip className={styles.scores} />}
        {isLoading && cards.length === 0 ? (
          <div className={styles.grid} aria-busy>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className={`${styles.tile} ${styles.skeleton} ${i % 7 === 0 ? styles.tall : ""}`} />
            ))}
          </div>
        ) : allFailed ? (
          <p className={styles.empty}>Stories are unavailable right now. Pull down or try again in a minute.</p>
        ) : shown.length === 0 ? (
          <p className={styles.empty}>
            {query ? <>Nothing today matches “{q.trim()}”.</> : "No stories in this section yet today."}
          </p>
        ) : (
          <div className={styles.grid}>
            {shown.map(({ c, n }, i) => {
              const { short, Icon } = sectionMeta[c.category];
              return (
                <button
                  key={c.key}
                  type="button"
                  className={`${styles.tile} ${i % 7 === 0 ? styles.tall : ""}`}
                  style={sectionTheme(c.category)}
                  onClick={() => open(c)}
                  aria-label={`${c.hook}. ${c.source}`}
                >
                  <span className={styles.tileAura} aria-hidden>
                    <span className={styles.tileEmoji}>{c.emoji}</span>
                  </span>
                  {(c.artUrl || c.imageUrl) && (
                    <img
                      src={(c.artUrl || c.imageUrl) as string}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={styles.tileImg}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <span className={styles.tileShade} aria-hidden />
                  {filter === "all" && (
                    <span className={styles.tileSection} aria-hidden>
                      <Icon size={10} /> {short}
                    </span>
                  )}
                  {n > 0 && (
                    <span className={styles.tileCount} aria-hidden>
                      🔥 {compact(n)}
                    </span>
                  )}
                  <span className={styles.tileHook} aria-hidden>
                    {c.hook}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {loaded < total && cards.length > 0 && <p className={styles.more}>Loading more sections…</p>}
      </div>
    </div>
  );
}