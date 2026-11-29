import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { RefreshCw, X, Share2, Check, Sparkles, Plus, Bookmark, BookmarkCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "../components/Tabs";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { ToggleGroup, ToggleGroupItem } from "../components/ToggleGroup";
import { Skeleton } from "../components/Skeleton";
import { ThemeModeSwitch } from "../components/ThemeModeSwitch";
import { PulseBriefing } from "../components/PulseBriefing";
import { AskPulse } from "../components/AskPulse";
import { WeatherCard } from "../components/WeatherCard";
import { MarketPulse } from "../components/MarketPulse";
import { ScoresStrip } from "../components/ScoresStrip";
import { SectionDigest } from "../components/SectionDigest";
import { StreakChip } from "../components/StreakChip";
import { StoryCircles } from "../components/StoryCircles";
import { StoryViewer } from "../components/StoryViewer";
import { WhileAway } from "../components/WhileAway";
import { prepareStoryShare } from "../helpers/prepareStoryShare";
import { ReactionButton } from "../components/ReactionButton";
import { newsCategories } from "../helpers/newsCategories";
import { useNews } from "../helpers/useNews";
import { useTrending } from "../helpers/useTrending";
import { useNewsSearch } from "../helpers/useNewsSearch";
import { timeAgo } from "../helpers/timeAgo";
import { useSavedStories } from "../helpers/useSavedStories";
import { useTopicPulse } from "../helpers/useTopicPulse";
import { useReactions } from "../helpers/useReactions";
import { ReactionsContext } from "../helpers/ReactionsContext";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { storyKey } from "../helpers/storyKey";
import { usePulseBrief, type BriefStory } from "../helpers/BriefContext";
import type { CategoryId, Story } from "../endpoints/news_GET.schema";
import type { TrendingCategoryId } from "../endpoints/trending_GET.schema";
import type { SearchRange } from "../endpoints/search_GET.schema";
import styles from "./_index.module.css";

const APP_ICON = "/_cdn/static/730ae45d-2ba1-4781-a476-62b1ea348914.png";

/** The section feed a story row sits in: its share button shares the story's Daily Pulse page. Unset elsewhere. */
const FeedCategoryContext = createContext<CategoryId | null>(null);

type OnExplain = (story: BriefStory) => void;

function hideBrokenImage(event: React.SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.style.display = "none";
}

function toExplain(story: Story): BriefStory {
  return {
    url: story.link,
    title: story.title,
    source: story.source,
    snippet: story.snippet,
    imageUrl: story.imageUrl,
    publishedAt: story.publishedAt,
  };
}

/** A tap on a story opens its Pulse Brief; Cmd/Ctrl/middle-click still opens the publisher in a new tab on the web. */
function useOpenBriefOnClick(story: Story) {
  const { open } = usePulseBrief();
  return (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    open(toExplain(story), "read");
  };
}

function ShareButton({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const category = useContext(FeedCategoryContext);

  const share = async () => {
    // Section stories share their Daily Pulse page (branded preview card); search and topic results share the original.
    const link = category ? prepareStoryShare(url, category) : url;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: link });
      } catch {
        // the share sheet was closed
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked by the browser
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={share}
      aria-label={copied ? "Link copied" : "Share story"}
      className={styles.iconAction}
    >
      {copied ? <Check size={15} /> : <Share2 size={15} />}
    </Button>
  );
}

function ExplainButton({ story, onExplain }: { story: Story; onExplain: OnExplain }) {
  return (
    <button
      type="button"
      className={styles.explainButton}
      onClick={() => onExplain(toExplain(story))}
      aria-label={`Pulse Brief: ${story.title}`}
    >
      <Sparkles size={12} aria-hidden /> AI Brief
    </button>
  );
}

function StoryActions({ story, onExplain }: { story: Story; onExplain: OnExplain }) {
  const reactions = useContext(ReactionsContext);
  const key = storyKey(story.link);
  return (
    <div className={styles.actions}>
      <ExplainButton story={story} onExplain={onExplain} />
      {reactions && (
        <ReactionButton
          storyKey={key}
          counts={reactions.countsFor(key)}
          mine={reactions.mine[key] ?? null}
          onReact={reactions.react}
        />
      )}
      <SaveButton story={story} />
      <ShareButton title={story.title} url={story.link} />
    </div>
  );
}

function SaveButton({ story }: { story: Story }) {
  const { isSaved, toggle } = useSavedStories();
  const { record } = usePulseProgress();
  const saved = isSaved(story.link);
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={() => {
        if (!saved) record("save");
        toggle(story);
      }}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save for later"}
      className={saved ? styles.savedAction : styles.iconAction}
    >
      {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
    </Button>
  );
}

function FeedSkeleton() {
  return (
    <div className={styles.feed} aria-busy="true">
      <Skeleton className={styles.skLeadImage} />
      <Skeleton className={styles.skLine} />
      <Skeleton className={styles.skLineShort} />
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className={styles.skRow}>
          <div className={styles.skRowText}>
            <Skeleton className={styles.skMeta} />
            <Skeleton className={styles.skLine} />
            <Skeleton className={styles.skLineShort} />
          </div>
          <Skeleton className={styles.skThumb} />
        </div>
      ))}
    </div>
  );
}

function LeadStory({ story, now, onExplain }: { story: Story; now: number; onExplain: OnExplain }) {
  const openBrief = useOpenBriefOnClick(story);
  return (
    <article className={styles.lead}>
      <a href={story.link} target="_blank" rel="noopener noreferrer" className={styles.leadLink} onClick={openBrief}>
        {story.imageUrl && (
          <div className={styles.leadMedia}>
            <img
              src={story.imageUrl}
              alt=""
              className={styles.leadImage}
              referrerPolicy="no-referrer"
              onError={hideBrokenImage}
            />
          </div>
        )}
        <p className={styles.kicker}>
          <span className={styles.liveDot} aria-hidden /> {story.source}
          {story.publishedAt && <> · {timeAgo(story.publishedAt, now)}</>}
        </p>
        <h2 className={styles.leadTitle}>{story.title}</h2>
        {story.snippet && <p className={styles.leadSnippet}>{story.snippet}</p>}
      </a>
      <StoryActions story={story} onExplain={onExplain} />
    </article>
  );
}

function StoryRow({ story, now, onExplain }: { story: Story; now: number; onExplain: OnExplain }) {
  const openBrief = useOpenBriefOnClick(story);
  return (
    <li className={styles.rowItem}>
      <a href={story.link} target="_blank" rel="noopener noreferrer" className={styles.row} onClick={openBrief}>
        <div className={styles.rowText}>
          <p className={styles.meta}>
            {story.source}
            {story.publishedAt && <> · {timeAgo(story.publishedAt, now)}</>}
          </p>
          <h3 className={styles.rowTitle}>{story.title}</h3>
          {story.snippet && <p className={styles.rowSnippet}>{story.snippet}</p>}
        </div>
        {story.imageUrl && (
          <img
            src={story.imageUrl}
            alt=""
            loading="lazy"
            className={styles.thumb}
            referrerPolicy="no-referrer"
            onError={hideBrokenImage}
          />
        )}
      </a>
      <StoryActions story={story} onExplain={onExplain} />
    </li>
  );
}

function TrendingNow({ category, now }: { category: TrendingCategoryId; now: number }) {
  const { data, isFetching, error } = useTrending(category);
  const { open } = usePulseBrief();

  // If TinyFish is unavailable the section still works from its RSS feeds, so hide quietly.
  if (error && !data) return null;

  if (!data && isFetching) {
    return (
      <section className={styles.trending} aria-busy="true">
        <p className={styles.panelLabel}>Trending now</p>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className={styles.skLine} />
        ))}
      </section>
    );
  }

  if (!data || data.items.length === 0) return null;

  return (
    <section className={styles.trending} aria-label="Trending now">
      <div className={styles.panelHeader}>
        <p className={styles.panelLabel}>Trending now</p>
        <p className={styles.panelVia}>Live web search</p>
      </div>
      <ol className={styles.trendingList}>
        {data.items.map((item, i) => (
          <li key={item.id}>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.trendingItem}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                open(
                  {
                    url: item.url,
                    title: item.title,
                    source: item.publisher,
                    snippet: "",
                    publishedAt: item.publishedAt,
                  },
                  "read",
                );
              }}
            >
              <span className={styles.trendingRank}>{String(i + 1).padStart(2, "0")}</span>
              <span className={styles.trendingText}>
                <span className={styles.trendingTitle}>{item.title}</span>
                <span className={styles.meta}>
                  {item.publisher}
                  {item.publishedAt && <> · {timeAgo(item.publishedAt, now)}</>}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Keeps "5m ago" labels current; no network involved.
    const id = window.setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function NewsFeed({ category, onExplain }: { category: CategoryId; onExplain: OnExplain }) {
  const { data, isFetching, error, refetch } = useNews(category);
  const now = useNow();
  const label = newsCategories.find((c) => c.id === category)?.label ?? "";
  const reactions = useReactions((data?.stories ?? []).slice(0, 60).map((s) => storyKey(s.link)));

  if (!data && isFetching) return <FeedSkeleton />;

  if (error && !data) {
    return (
      <div className={styles.errorState}>
        <p>{error instanceof Error ? error.message : "Couldn't load this section."}</p>
        <Button variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!data) return null;

  const leadIndex = Math.max(0, data.stories.slice(0, 6).findIndex((s) => s.imageUrl));
  const lead = data.stories[leadIndex];
  const rest = data.stories.filter((_, i) => i !== leadIndex);
  const okCount = data.sources.filter((s) => s.ok).length;

  return (
    <ReactionsContext.Provider value={reactions}>
    <FeedCategoryContext.Provider value={category}>
    <div className={styles.feed}>
      <div className={styles.feedStatus}>
        <span>
          <span className={styles.statusDot} aria-hidden /> Live · updated {timeAgo(data.fetchedAt, now).toLowerCase()} ·{" "}
          {okCount}/{data.sources.length} sources
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Refresh this section"
        >
          <RefreshCw size={15} className={isFetching ? styles.spinning : undefined} />
        </Button>
      </div>

      <SectionDigest category={category} label={label} />

      {(category === "travel" || category === "food") && <TrendingNow category={category} now={now} />}

      {lead ? (
        <LeadStory story={lead} now={now} onExplain={onExplain} />
      ) : (
        <p className={styles.empty}>No stories right now.</p>
      )}

      <ol className={styles.list}>
        {rest.map((story) => (
          <StoryRow key={story.id} story={story} now={now} onExplain={onExplain} />
        ))}
      </ol>

      <p className={styles.sourcesNote}>
        From free newsrooms: {data.sources.map((s) => s.name).join(", ")}. Tap any story for its Pulse Brief.
      </p>
    </div>
    </FeedCategoryContext.Provider>
    </ReactionsContext.Provider>
  );
}

const RANGE_LABELS: Record<SearchRange, string> = { day: "Past day", week: "Past week", month: "Past month" };

function searchResultToStory(r: {
  id: string;
  title: string;
  url: string;
  publisher: string;
  publishedAt: string | null;
  snippet: string;
  imageUrl: string | null;
}): Story {
  return {
    id: r.id,
    title: r.title,
    link: r.url,
    source: r.publisher,
    publishedAt: r.publishedAt,
    snippet: r.snippet,
    imageUrl: r.imageUrl,
  };
}

function SearchResults({
  query,
  range,
  onRangeChange,
  onClear,
  onExplain,
}: {
  query: string;
  range: SearchRange;
  onRangeChange: (r: SearchRange) => void;
  onClear: () => void;
  onExplain: OnExplain;
}) {
  const { data, isFetching, error, refetch } = useNewsSearch(query, range);
  const now = useNow();
  const reactions = useReactions((data?.results ?? []).map((r) => storyKey(r.url)));

  return (
    <ReactionsContext.Provider value={reactions}>
    <div className={styles.feed}>
      <div className={styles.searchHeader}>
        <h2 className={styles.viewTitle}>
          Results for <span className={styles.gradientText}>“{query}”</span>
        </h2>
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X size={14} /> Clear
        </Button>
      </div>

      <ToggleGroup
        type="single"
        size="sm"
        shape="pill"
        value={range}
        onValueChange={(v) => v && onRangeChange(v as SearchRange)}
        className={styles.rangeToggle}
        aria-label="Time range"
      >
        {(Object.keys(RANGE_LABELS) as SearchRange[]).map((r) => (
          <ToggleGroupItem key={r} value={r}>
            {RANGE_LABELS[r]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {!data && isFetching ? (
        <div aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className={styles.skRow}>
              <div className={styles.skRowText}>
                <Skeleton className={styles.skMeta} />
                <Skeleton className={styles.skLine} />
                <Skeleton className={styles.skLineShort} />
              </div>
              <Skeleton className={styles.skThumb} />
            </div>
          ))}
        </div>
      ) : error && !data ? (
        <div className={styles.errorState}>
          <p>{error instanceof Error ? error.message : "Search failed."}</p>
          <Button variant="outline" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : data && data.results.length === 0 ? (
        <p className={styles.empty}>
          No news found for “{query}” in the {RANGE_LABELS[range].toLowerCase()}. Try a longer time range or different
          words.
        </p>
      ) : data ? (
        <>
          <ol className={styles.list}>
            {data.results.map((r) => (
              <StoryRow key={r.id} now={now} story={searchResultToStory(r)} onExplain={onExplain} />
            ))}
          </ol>
          <p className={styles.sourcesNote}>
            {data.results.length} results from a live web search of free outlets. Tap any result for its Pulse Brief.
          </p>
        </>
      ) : null}
    </div>
    </ReactionsContext.Provider>
  );
}

type View = "foryou" | "saved" | CategoryId;

const INTERESTS_KEY = "dailypulse.interests";
const MAX_INTERESTS = 6;
const SUGGESTED_INTERESTS = [
  "OpenAI",
  "Miami Dolphins",
  "Stock market",
  "Delray Beach",
  "Electric vehicles",
  "Space exploration",
  "Nvidia",
];

function loadInterests(): string[] {
  try {
    const raw = window.localStorage.getItem(INTERESTS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, MAX_INTERESTS) : [];
  } catch {
    return [];
  }
}

function saveInterests(list: string[]) {
  try {
    window.localStorage.setItem(INTERESTS_KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: keep them for this visit only
  }
}

function InterestGroup({
  interest,
  onSeeAll,
  onExplain,
}: {
  interest: string;
  onSeeAll: (q: string) => void;
  onExplain: OnExplain;
}) {
  const { data, isFetching, error } = useTopicPulse(interest);
  const now = useNow();
  const reactions = useReactions((data?.results ?? []).slice(0, 4).map((r) => storyKey(r.url)));

  return (
    <ReactionsContext.Provider value={reactions}>
    <section className={styles.interestGroup}>
      <div className={styles.interestHeader}>
        <h3 className={styles.interestTitle}>{interest}</h3>
        <Button variant="link" size="sm" onClick={() => onSeeAll(interest)}>
          See all
        </Button>
      </div>
      {data?.summary && (
        <p className={styles.topicSummary}>
          <span className={styles.topicSummaryLabel}>
            <Sparkles size={11} aria-hidden /> This week
          </span>
          {data.summary}
        </p>
      )}
      {!data && isFetching ? (
        <>
          <div className={styles.topicSummary} aria-busy="true">
            <Skeleton className={styles.skLine} />
            <Skeleton className={styles.skLineShort} />
          </div>
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className={styles.skRow}>
              <div className={styles.skRowText}>
                <Skeleton className={styles.skMeta} />
                <Skeleton className={styles.skLine} />
              </div>
              <Skeleton className={styles.skThumb} />
            </div>
          ))}
        </>
      ) : error && !data ? (
        <p className={styles.interestEmpty}>Couldn’t load stories for this topic right now.</p>
      ) : data && data.results.length === 0 ? (
        <p className={styles.interestEmpty}>No news on this topic in the past week.</p>
      ) : data ? (
        <ol className={styles.list}>
          {data.results.slice(0, 4).map((r) => (
            <StoryRow key={r.id} now={now} story={searchResultToStory(r)} onExplain={onExplain} />
          ))}
        </ol>
      ) : null}
    </section>
    </ReactionsContext.Provider>
  );
}

function ForYou({ onSeeAll, onExplain }: { onSeeAll: (q: string) => void; onExplain: OnExplain }) {
  const [interests, setInterests] = useState<string[]>(() => loadInterests());
  const [draft, setDraft] = useState("");

  const update = (next: string[]) => {
    setInterests(next);
    saveInterests(next);
  };

  const follow = (raw: string) => {
    const topic = raw.trim().replace(/\s+/g, " ");
    if (topic.length < 2 || interests.length >= MAX_INTERESTS) return;
    if (interests.some((i) => i.toLowerCase() === topic.toLowerCase())) return;
    update([...interests, topic]);
    setDraft("");
  };

  return (
    <div className={styles.feed}>
      <div className={styles.forYouIntro}>
        <h2 className={styles.viewTitle}>
          Your <span className={styles.gradientText}>Pulse</span>
        </h2>
        <p className={styles.forYouHint}>
          Follow up to {MAX_INTERESTS} topics: teams, companies, places, anything. Pulse tracks them across the web and
          saves them on this device.
        </p>
      </div>

      {interests.length > 0 && (
        <div className={styles.chips}>
          {interests.map((i) => (
            <span key={i} className={styles.chip}>
              {i}
              <Button
                variant="ghost"
                size="icon-sm"
                className={styles.chipRemove}
                aria-label={`Stop following ${i}`}
                onClick={() => update(interests.filter((x) => x !== i))}
              >
                <X size={12} />
              </Button>
            </span>
          ))}
        </div>
      )}

      {interests.length < MAX_INTERESTS && (
        <form
          className={styles.followForm}
          onSubmit={(e) => {
            e.preventDefault();
            follow(draft);
          }}
        >
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a topic to follow…"
            aria-label="Add a topic to follow"
            maxLength={60}
            enterKeyHint="done"
          />
          <Button type="submit" variant="outline" disabled={draft.trim().length < 2}>
            <Plus size={15} /> Follow
          </Button>
        </form>
      )}

      {interests.length < MAX_INTERESTS && (
        <div className={styles.suggestionsBlock}>
          <p className={styles.meta}>{interests.length === 0 ? "Popular topics" : "More ideas"}</p>
          <div className={styles.chips}>
            {SUGGESTED_INTERESTS.filter((s) => !interests.some((i) => i.toLowerCase() === s.toLowerCase()))
              .slice(0, MAX_INTERESTS - interests.length + 2)
              .map((s) => (
                <Button key={s} variant="outline" size="sm" shape="pill" onClick={() => follow(s)}>
                  + {s}
                </Button>
              ))}
          </div>
        </div>
      )}

      {interests.map((i) => (
        <InterestGroup key={i} interest={i} onSeeAll={onSeeAll} onExplain={onExplain} />
      ))}
    </div>
  );
}

function SavedFeed({ onExplain, onBrowse }: { onExplain: OnExplain; onBrowse: () => void }) {
  const { saved, clear } = useSavedStories();
  const now = useNow();
  const reactions = useReactions(saved.slice(0, 60).map((s) => storyKey(s.link)));

  return (
    <ReactionsContext.Provider value={reactions}>
    <div className={styles.feed}>
      <div className={styles.searchHeader}>
        <h2 className={styles.viewTitle}>
          Saved <span className={styles.gradientText}>stories</span>
        </h2>
        {saved.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clear}>
            Clear all
          </Button>
        )}
      </div>
      {saved.length === 0 ? (
        <div className={styles.savedEmpty}>
          <Bookmark size={28} className={styles.savedEmptyIcon} aria-hidden />
          <p>Tap the bookmark on any story to keep it here for later. Saved stories stay on this device.</p>
          <Button variant="outline" shape="pill" onClick={onBrowse}>
            Browse top stories
          </Button>
        </div>
      ) : (
        <>
          <p className={styles.forYouHint}>
            {saved.length} saved {saved.length === 1 ? "story" : "stories"}. Tap any of them for its Pulse Brief.
          </p>
          <ol className={styles.list}>
            {saved.map((s) => (
              <StoryRow key={s.link} story={s} now={now} onExplain={onExplain} />
            ))}
          </ol>
        </>
      )}
    </div>
    </ReactionsContext.Provider>
  );
}

function PulseWave() {
  return (
    <svg className={styles.wave} viewBox="0 0 120 24" aria-hidden>
      <defs>
        <linearGradient id="pulseWaveGradient" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="var(--ai-1)" />
          <stop offset="55%" stopColor="var(--ai-2)" />
          <stop offset="100%" stopColor="var(--ai-3)" />
        </linearGradient>
      </defs>
      <path
        className={styles.waveTrack}
        d="M0 12 H34 L40 5 L46 19 L54 1 L62 23 L68 9 L72 12 H120"
        fill="none"
        stroke="url(#pulseWaveGradient)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className={styles.wavePath}
        d="M0 12 H34 L40 5 L46 19 L54 1 L62 23 L68 9 L72 12 H120"
        pathLength={200}
        fill="none"
        stroke="url(#pulseWaveGradient)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function HomePage() {
  const [params] = useSearchParams();
  // Open on the personal feed once the reader follows topics.
  const [category, setCategory] = useState<View>(() =>
    params.get("view") === "saved" ? "saved" : loadInterests().length > 0 ? "foryou" : "top",
  );
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [range, setRange] = useState<SearchRange>("week");
  const [storyCategory, setStoryCategory] = useState<CategoryId | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const { record } = usePulseProgress();
  const brief = usePulseBrief();

  const explain = (story: BriefStory) => brief.open(story, "explain");

  useEffect(() => {
    if (category !== "foryou" && category !== "saved") record("section", { section: category });
  }, [category, record]);

  const scrollToFeed = () =>
    window.requestAnimationFrame(() => mainRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  const searchFor = (q: string) => {
    setActiveQuery(q);
    scrollToFeed();
  };

  const clearSearch = () => setActiveQuery(null);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className={styles.page}>
      <title>Daily Pulse: AI-curated news, briefings and answers</title>
      <meta
        name="description"
        content="AI-curated news from free newsrooms: a daily AI briefing, Ask Pulse answers with sources, a multi-source Pulse Brief for every story, plus AI, tech, sports, economy, markets (stocks, real estate, interest rates), politics, travel, food and local weather."
      />
      <link rel="manifest" href="/manifest.json" />
      <link rel="icon" href={APP_ICON} />
      <link rel="apple-touch-icon" href={APP_ICON} />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-title" content="Daily Pulse" />

      <div className={styles.aurora} aria-hidden />

      <header className={styles.masthead}>
        <div className={styles.brandRow}>
          <img src={APP_ICON} alt="" className={styles.logo} width={40} height={40} />
          <div className={styles.brandText}>
            <h1 className={styles.wordmark}>
              Daily Pulse <span className={styles.aiBadge}>AI</span>
            </h1>
            <p className={styles.dateline}>
              {today} · AI news
            </p>
          </div>
          <StreakChip />
          <ThemeModeSwitch className={styles.themeSwitch} />
        </div>
        <div className={styles.taglineRow}>
          <PulseWave />
          <p className={styles.tagline}>Every story, read and distilled by AI.</p>
        </div>
      </header>

      <StoryCircles onOpen={setStoryCategory} className={styles.circles} />

      <div className={styles.stack}>
        <WhileAway />
        <AskPulse onSearch={searchFor} />
        <PulseBriefing />
        <WeatherCard />
      </div>

      <nav className={styles.sectionBar} aria-label="Sections">
        <Tabs
          value={activeQuery ? "" : category}
          onValueChange={(v) => {
            setCategory(v as View);
            clearSearch();
          }}
        >
          <TabsList className={styles.sectionList}>
            <TabsTrigger value="foryou" className={styles.sectionTab}>
              For You
            </TabsTrigger>
            {newsCategories.map((c) => (
              <TabsTrigger key={c.id} value={c.id} className={styles.sectionTab}>
                {c.id === "ai" && <Sparkles size={12} className={styles.tabSpark} aria-hidden />}
                {c.label}
              </TabsTrigger>
            ))}
            <TabsTrigger value="saved" className={styles.sectionTab}>
              <Bookmark size={12} aria-hidden /> Saved
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </nav>

      <main ref={mainRef} className={styles.main}>
        {activeQuery ? (
          <SearchResults
            query={activeQuery}
            range={range}
            onRangeChange={setRange}
            onClear={clearSearch}
            onExplain={explain}
          />
        ) : category === "foryou" ? (
          <ForYou onSeeAll={searchFor} onExplain={explain} />
        ) : category === "saved" ? (
          <SavedFeed onExplain={explain} onBrowse={() => setCategory("top")} />
        ) : (
          <>
            {category === "markets" && <MarketPulse />}
            {category === "sports" && <ScoresStrip />}
            <NewsFeed key={category} category={category} onExplain={explain} />
          </>
        )}
      </main>

      <footer className={styles.footer}>
        <p>
          <span className={styles.gradientText}>Daily Pulse</span> uses AI to summarize and explain stories from
          publishers’ public feeds. AI can make mistakes; every summary links to the original reporting.
        </p>
        <div className={styles.footerLinks}>
          <Link to="/support" className={styles.footerLink}>
            Support
          </Link>
          <Link to="/privacy" className={styles.footerLink}>
            Privacy policy
          </Link>
        </div>
      </footer>

      {storyCategory && (
        <StoryViewer
          startCategory={storyCategory}
          onClose={() => setStoryCategory(null)}
          paused={brief.current != null}
          onExplain={(card) =>
            explain({
              url: card.link,
              title: card.title,
              source: card.source,
              snippet: card.snippet,
              imageUrl: card.imageUrl,
              publishedAt: card.publishedAt,
            })
          }
        />
      )}
    </div>
  );
}
