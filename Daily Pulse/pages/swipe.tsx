import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Sparkles,
  Bookmark,
  BookmarkCheck,
  Share2,
  ChevronUp,
  RotateCcw,
  MonitorPlay,
  Plus,
  Check,
  Search,
  Compass,
  Bell,
} from "lucide-react";
import { StoryFace } from "../components/StoryFace";
import { ReactionButton } from "../components/ReactionButton";
import { ReactionBurst } from "../components/ReactionBurst";
import { Spinner } from "../components/Spinner";
import { Button } from "../components/Button";
import { STORY_ORDER } from "../components/StoryCircles";
import { sectionMeta } from "../helpers/sectionMeta";
import { prepareStoryShare } from "../helpers/prepareStoryShare";
import { sectionTheme } from "../helpers/sectionTheme";
import { reactionEmoji } from "../helpers/reactionEmoji";
import { useAllCards } from "../helpers/useAllCards";
import { useReactions } from "../helpers/useReactions";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { useSavedStories } from "../helpers/useSavedStories";
import { useFollowedSections } from "../helpers/useFollowedSections";
import { usePushSettings } from "../helpers/usePushSettings";
import { usePulseBrief, type BriefStory } from "../helpers/BriefContext";
import { toast } from "../helpers/toast";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { StoryCard } from "../endpoints/cards_GET.schema";
import type { ReactionType } from "../helpers/schema";
import styles from "./swipe.module.css";

type Filter = "all" | "following" | CategoryId;
type Burst = { id: number; key: string; x: number; y: number; emoji: string };
const HINT_KEY = "dailypulse.swipeHint";

function toStory(c: StoryCard) {
  return { id: c.key, title: c.title, link: c.link, source: c.source, publishedAt: c.publishedAt, snippet: c.snippet, imageUrl: c.imageUrl };
}

function toBrief(c: StoryCard): BriefStory {
  return { url: c.link, title: c.title, source: c.source, snippet: c.snippet, imageUrl: c.imageUrl, publishedAt: c.publishedAt };
}

function Rail({
  card,
  reactions,
  onExplain,
  onSection,
  following,
  onFollow,
}: {
  card: StoryCard;
  reactions: ReturnType<typeof useReactions>;
  onExplain: (c: StoryCard) => void;
  onSection: (c: CategoryId) => void;
  following: boolean;
  onFollow: (c: CategoryId) => void;
}) {
  const { isSaved, toggle } = useSavedStories();
  const { record } = usePulseProgress();
  const saved = isSaved(card.link);
  const { short, Icon } = sectionMeta[card.category];

  const share = async () => {
    const url = prepareStoryShare(card.link, card.category);
    try {
      if (typeof navigator.share === "function") await navigator.share({ title: card.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      // closed or blocked
    }
  };

  return (
    <div className={styles.rail}>
      <div className={styles.avatarWrap} style={sectionTheme(card.category)}>
        <button type="button" className={styles.avatar} onClick={() => onSection(card.category)} aria-label={`Only ${short} stories`}>
          <span className={styles.avatarInner}>
            <Icon size={20} aria-hidden />
          </span>
        </button>
        <button
          type="button"
          className={`${styles.follow} ${following ? styles.followOn : ""}`}
          onClick={() => onFollow(card.category)}
          aria-pressed={following}
          aria-label={following ? `Unfollow ${short}` : `Follow ${short}`}
        >
          {following ? <Check size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={3} />}
        </button>
      </div>
      <ReactionButton
        storyKey={card.key}
        counts={reactions.countsFor(card.key)}
        mine={reactions.mine[card.key] ?? null}
        onReact={reactions.react}
        variant="rail"
      />
      <button type="button" className={styles.railButton} onClick={() => onExplain(card)} aria-label="Pulse Brief">
        <span className={`${styles.railIcon} ${styles.aiIcon}`}>
          <Sparkles size={22} />
        </span>
        <span className={styles.railLabel}>Brief</span>
      </button>
      <button
        type="button"
        className={styles.railButton}
        onClick={() => {
          if (!saved) record("save");
          toggle(toStory(card));
        }}
        aria-pressed={saved}
        aria-label={saved ? "Remove from saved" : "Save for later"}
      >
        <span key={saved ? "on" : "off"} className={`${styles.railIcon} ${saved ? styles.savedIcon : ""}`}>
          {saved ? <BookmarkCheck size={22} /> : <Bookmark size={22} />}
        </span>
        <span className={styles.railLabel}>{saved ? "Saved" : "Save"}</span>
      </button>
      <button type="button" className={styles.railButton} onClick={share} aria-label="Share story">
        <span className={styles.railIcon}>
          <Share2 size={21} />
        </span>
        <span className={styles.railLabel}>Share</span>
      </button>
    </div>
  );
}

export default function SwipePage() {
  const [params] = useSearchParams();
  const startKey = params.get("start");
  const startSection = params.get("section");
  const [filter, setFilter] = useState<Filter>(() =>
    startSection && (STORY_ORDER as string[]).includes(startSection) ? (startSection as CategoryId) : "all",
  );
  const { followed, isFollowing, toggle: toggleFollow } = useFollowedSections();
  // The feed's section order is fixed when a filter is picked, so following mid-feed never reshuffles the cards.
  const followSnapshot = useRef(followed);
  const snap = followSnapshot.current;
  const categories: CategoryId[] =
    filter === "all"
      ? [...STORY_ORDER.filter((c) => snap.includes(c)), ...STORY_ORDER.filter((c) => !snap.includes(c))]
      : filter === "following"
        ? STORY_ORDER.filter((c) => snap.includes(c))
        : [filter];
  const { cards, isLoading, allFailed, loaded, total } = useAllCards(categories);
  // Fetch counts once the feed has finished loading, not once per section as it fills in.
  const reactions = useReactions(loaded === total ? cards.map((c) => c.key) : []);
  const { record, state } = usePulseProgress();
  const push = usePushSettings();
  const brief = usePulseBrief();
  const [showHint, setShowHint] = useState(false);
  const [now] = useState(() => Date.now());
  const [bursts, setBursts] = useState<Burst[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<string>());
  const lastTap = useRef<{ t: number; x: number; y: number; key: string } | null>(null);
  const burstId = useRef(0);
  const jumped = useRef(!startKey);

  useEffect(() => {
    if (startKey) return;
    try {
      setShowHint(!window.localStorage.getItem(HINT_KEY));
    } catch {
      setShowHint(true);
    }
  }, [startKey]);

  // Opened from Explore on one story: jump to it once the feed's order has settled.
  useEffect(() => {
    if (jumped.current || loaded < total) return;
    jumped.current = true;
    const root = scrollerRef.current;
    const el = Array.from(root?.querySelectorAll<HTMLElement>("[data-key]") ?? []).find((e) => e.dataset.key === startKey);
    if (root && el) root.scrollTo({ top: el.offsetTop });
  }, [loaded, total, cards.length, startKey]);

  // A card counts as swiped once it fills most of the screen for a moment.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const timers = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const key = (e.target as HTMLElement).dataset.key;
          if (!key) continue;
          if (e.isIntersecting && e.intersectionRatio >= 0.6) {
            if (!seen.current.has(key) && !timers.has(key)) {
              timers.set(
                key,
                window.setTimeout(() => {
                  seen.current.add(key);
                  timers.delete(key);
                  record("swipe");
                }, 1200),
              );
            }
          } else {
            const t = timers.get(key);
            if (t) {
              window.clearTimeout(t);
              timers.delete(key);
            }
          }
        }
      },
      { root, threshold: [0.6] },
    );
    root.querySelectorAll("[data-key]").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [cards.length, filter, record]);

  const dismissHint = () => {
    if (!showHint) return;
    setShowHint(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      // storage unavailable
    }
  };

  const changeFilter = (f: Filter) => {
    followSnapshot.current = followed;
    setFilter(f);
    scrollerRef.current?.scrollTo({ top: 0 });
    if (f !== "all" && f !== "following") record("section", { section: f });
  };

  const follow = (c: CategoryId) => {
    const on = toggleFollow(c);
    const { short } = sectionMeta[c];
    if (on) toast.success(`Following ${short}`, { description: "Its stories now lead your For you feed." });
    else toast(`Unfollowed ${short}`);
  };

  const explain = (c: StoryCard) => brief.open(toBrief(c), "explain");

  // Double-tap anywhere on a story (not on a button) reacts with 🔥, like a heart.
  const onSlideClick = (card: StoryCard) => (e: MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const t = performance.now();
    const prev = lastTap.current;
    if (prev && prev.key === card.key && t - prev.t < 350 && Math.hypot(prev.x - x, prev.y - y) < 50) {
      lastTap.current = null;
      let mine: ReactionType | null = reactions.mine[card.key] ?? null;
      if (!mine) {
        mine = reactions.react(card.key, "fire");
        if (mine) record("react");
      }
      const emoji = reactionEmoji.find((r) => r.type === mine)?.emoji ?? "🔥";
      const id = ++burstId.current;
      setBursts((b) => [...b, { id, key: card.key, x, y, emoji }]);
      window.setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 1000);
      navigator.vibrate?.(12);
      dismissHint();
    } else {
      lastTap.current = { t, x, y, key: card.key };
    }
  };

  const filters: Filter[] = ["all", "following", ...STORY_ORDER];

  return (
    <div className={styles.page}>
      <title>Swipe | Daily Pulse</title>
      <meta name="description" content="Swipe through today's news, one AI-summarized story at a time." />

      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.filters} role="tablist" aria-label="Sections">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                className={`${styles.filter} ${filter === f ? styles.filterOn : ""}`}
                onClick={() => changeFilter(f)}
              >
                {f === "all" ? "For you" : f === "following" ? `Following${followed.length ? ` · ${followed.length}` : ""}` : sectionMeta[f].short}
              </button>
            ))}
          </div>
          <Link to="/explore" className={styles.searchButton} aria-label="Explore and search stories">
            <Search size={18} />
          </Link>
        </div>
      </div>

      <div className={styles.scroller} ref={scrollerRef} onScroll={dismissHint}>
        {filter === "following" && categories.length === 0 ? (
          <section className={styles.slide} aria-label="Not following any sections">
            <div className={styles.endSlide}>
              <span className={styles.followArt} aria-hidden>
                <Plus size={40} strokeWidth={2.5} />
              </span>
              <h2 className={styles.endTitle}>Follow what you love</h2>
              <p className={styles.endText}>
                Tap ＋ under the section icon on any story. Sections you follow get their own feed here and lead your
                For you feed.
              </p>
              <div className={styles.endActions}>
                <Button size="lg" shape="pill" className={styles.endPrimary} onClick={() => changeFilter("all")}>
                  Browse For you
                </Button>
                <Button variant="outline" size="lg" shape="pill" asChild>
                  <Link to="/explore">
                    <Compass size={16} /> Explore sections
                  </Link>
                </Button>
              </div>
            </div>
          </section>
        ) : isLoading && cards.length === 0 ? (
          <div className={styles.loadingSlide}>
            <Spinner />
            <p>Pulse is writing your stories…</p>
          </div>
        ) : allFailed ? (
          <div className={styles.loadingSlide}>
            <p>Stories are unavailable right now.</p>
            <Button variant="outline" asChild>
              <Link to="/">Back to Home</Link>
            </Button>
          </div>
        ) : (
          <>
            {cards.map((card, i) => (
              <section
                key={card.key}
                className={styles.slide}
                data-key={card.key}
                aria-label={card.title}
                onClick={onSlideClick(card)}
              >
                <StoryFace card={card} now={now} onRead={() => brief.open(toBrief(card), "read")}>
                  <Rail
                    card={card}
                    reactions={reactions}
                    onExplain={explain}
                    onSection={(c) => changeFilter(c)}
                    following={isFollowing(card.category)}
                    onFollow={follow}
                  />
                </StoryFace>
                {bursts
                  .filter((b) => b.key === card.key)
                  .map((b) => (
                    <ReactionBurst key={b.id} x={b.x} y={b.y} emoji={b.emoji} />
                  ))}
                {i === 0 && showHint && (
                  <div className={styles.hint} aria-hidden>
                    <ChevronUp size={22} />
                    <span>Swipe up</span>
                    <span className={styles.hintSub}>Double-tap to 🔥</span>
                  </div>
                )}
              </section>
            ))}
            {loaded < total && (
              <div className={styles.slide}>
                <div className={styles.loadingSlide}>
                  <Spinner />
                  <p>Loading more stories…</p>
                </div>
              </div>
            )}
            {loaded === total && cards.length > 0 && (
              <section className={styles.slide} aria-label="All caught up">
                <div className={styles.endSlide}>
                  <span className={styles.endEmoji}>✨</span>
                  <h2 className={styles.endTitle}>You’re all caught up</h2>
                  <p className={styles.endText}>
                    {state.stats.swipes} stories swiped all-time · 🔥 {state.streak}-day streak. Fresh stories land
                    every hour.
                  </p>
                  <div className={styles.endActions}>
                    {!push.enabled && (
                      <Button
                        size="lg"
                        shape="pill"
                        className={styles.endPrimary}
                        disabled={push.busy}
                        onClick={() => void push.turnOn()}
                      >
                        <Bell size={17} /> Get tomorrow’s Pulse at 8 AM
                      </Button>
                    )}
                    <Button asChild size="lg" shape="pill" variant={push.enabled ? undefined : "outline"} className={push.enabled ? styles.endPrimary : undefined}>
                      <Link to="/watch">
                        <MonitorPlay size={18} /> Watch today’s videos
                      </Link>
                    </Button>
                    <Button variant="outline" size="lg" shape="pill" asChild>
                      <Link to="/explore">
                        <Compass size={16} /> Explore the grid
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="lg"
                      shape="pill"
                      onClick={() => scrollerRef.current?.scrollTo({ top: 0, behavior: "smooth" })}
                    >
                      <RotateCcw size={16} /> Back to the top
                    </Button>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
