import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Volume2, VolumeX, Share2, ExternalLink, Play, RotateCcw, Layers, Film, Smartphone } from "lucide-react";
import { YouTubePlayer } from "../components/YouTubePlayer";
import { Spinner } from "../components/Spinner";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "../components/Sheet";
import { STORY_ORDER } from "../components/StoryCircles";
import { sectionMeta } from "../helpers/sectionMeta";
import { sectionTheme } from "../helpers/sectionTheme";
import { useVideos } from "../helpers/useVideos";
import { useFollowedSections } from "../helpers/useFollowedSections";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { youtubeEmbed } from "../helpers/youtubeEmbed";
import { openExternal } from "../helpers/openExternal";
import { timeAgo } from "../helpers/timeAgo";
import { toast } from "../helpers/toast";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { WatchVideo } from "../endpoints/videos_GET.schema";
import styles from "./watch.module.css";

type Mode = "shorts" | "videos";
type Filter = "all" | CategoryId;

/** For you, before the reader follows anything. */
const DEFAULT_MIX: CategoryId[] = ["top", "sports", "tech", "food", "ai"];
const MIX_LIMIT = 5;
/** Longest feed: For you mixes up to five sections, which would otherwise be 150+ Shorts. */
const SHORTS_LIMIT = 60;
const VIDEOS_LIMIT = 60;
/** Seconds a Short must play on screen before it counts toward the streak. */
const WATCH_SECONDS = 3;

// The sound choice lasts for the visit, across slides and tab switches.
let soundChoice: boolean | null = null;

function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === "undefined" || !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

function formatViews(n: number | null): string {
  if (n == null) return "";
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M views`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K views`;
  return `${n} views`;
}

async function shareVideo(v: WatchVideo) {
  try {
    if (typeof navigator.share === "function") await navigator.share({ title: v.title, url: v.url });
    else {
      await navigator.clipboard.writeText(v.url);
      toast.success("Link copied");
    }
  } catch {
    // closed or blocked
  }
}

/** YouTube thumbnail; Shorts fall back to the standard frame when there is no vertical one. */
function Thumb({ video, className }: { video: WatchVideo; className?: string }) {
  const fallback = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
  const onError = (e: SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
  };
  return <img className={`${styles.thumb} ${className ?? ""}`} src={video.thumbnailUrl} alt="" loading="lazy" onError={onError} />;
}

function ShortSlide({
  video,
  playing,
  near,
  sound,
  onToggleSound,
  now,
}: {
  video: WatchVideo;
  playing: boolean;
  /** Within a couple of slides of the one on screen: worth loading its poster. */
  near: boolean;
  sound: boolean;
  onToggleSound: () => void;
  now: number;
}) {
  const { Icon } = sectionMeta[video.category];
  return (
    <section className={styles.slide} data-id={video.id} aria-label={video.title}>
      <div className={styles.stage}>
        <div className={styles.frame}>
          {playing ? (
            <YouTubePlayer videoId={video.id} title={video.title} autoplay loop muted={!sound} />
          ) : near ? (
            <div className={styles.poster} aria-hidden>
              <Thumb video={video} />
              <span className={styles.posterPlay}>
                <Play size={26} fill="currentColor" />
              </span>
            </div>
          ) : null}
        </div>
      </div>
      <div className={styles.caption}>
        <div className={styles.captionText}>
          <div className={styles.meta}>
            <span className={styles.sectionDot} style={sectionTheme(video.category)}>
              <Icon size={11} aria-hidden />
            </span>
            <span className={styles.channel}>{video.channel}</span>
            <span aria-hidden>·</span>
            <span>{timeAgo(video.publishedAt, now)}</span>
          </div>
          <p className={styles.shortTitle}>{video.title}</p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.action} ${sound ? styles.actionOn : ""}`}
            onClick={onToggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Mute" : "Turn sound on"}
          >
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" className={styles.action} onClick={() => void shareVideo(video)} aria-label="Share video">
            <Share2 size={17} />
          </button>
          <button
            type="button"
            className={styles.action}
            onClick={() => void openExternal(video.url)}
            aria-label="Open on YouTube"
          >
            <ExternalLink size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

function ShortsFeed({
  shorts,
  now,
  loading,
  failed,
  onRetry,
  onVideos,
  resetKey,
}: {
  shorts: WatchVideo[];
  now: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onVideos: () => void;
  resetKey: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sound, setSound] = useState(() => soundChoice ?? youtubeEmbed.soundByDefault());
  const visible = usePageVisible();
  const { record } = usePulseProgress();
  const counted = useRef(new Set<string>());
  // The list is rebuilt on every render; this key only changes when its Shorts do.
  const idsKey = shorts.map((v) => v.id).join(",");

  // New section: back to the top, first Short plays.
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
    setActiveId(null);
  }, [resetKey]);

  useEffect(() => {
    if (!activeId && shorts.length) setActiveId(shorts[0].id);
  }, [activeId, shorts]);

  // The Short filling most of the screen is the one that plays; only one plays at a time.
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.id;
          if (id && e.isIntersecting && e.intersectionRatio >= 0.6) setActiveId(id);
        }
      },
      { root, threshold: [0.6] },
    );
    root.querySelectorAll("[data-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [idsKey]);

  // A Short watched for a few seconds counts like a swipe (streak + XP).
  useEffect(() => {
    if (!activeId || !visible || counted.current.has(activeId)) return;
    const timer = window.setTimeout(() => {
      counted.current.add(activeId);
      record("swipe");
    }, WATCH_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [activeId, visible, record]);

  const toggleSound = useCallback(() => {
    setSound((s) => {
      soundChoice = !s;
      return !s;
    });
  }, []);

  if (loading && shorts.length === 0) {
    return (
      <div className={styles.state}>
        <Spinner />
        <p>Loading Shorts…</p>
      </div>
    );
  }
  if (failed) {
    return (
      <div className={styles.state}>
        <p>Videos are unavailable right now.</p>
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw size={15} /> Try again
        </Button>
      </div>
    );
  }
  if (shorts.length === 0) {
    return (
      <div className={styles.state}>
        <p>No new Shorts here today.</p>
        <Button variant="outline" onClick={onVideos}>
          <Film size={15} /> See full videos
        </Button>
      </div>
    );
  }

  const activeIndex = Math.max(0, shorts.findIndex((v) => v.id === activeId));

  return (
    <div className={styles.scroller} ref={scrollerRef}>
      {shorts.map((v, i) => (
        <ShortSlide
          key={v.id}
          video={v}
          playing={visible && v.id === activeId}
          near={Math.abs(i - activeIndex) <= 2}
          sound={sound}
          onToggleSound={toggleSound}
          now={now}
        />
      ))}
      <section className={styles.slide} aria-label="All caught up">
        <div className={styles.endSlide}>
          <span className={styles.endEmoji}>🎬</span>
          <h2 className={styles.endTitle}>That’s every new Short</h2>
          <p className={styles.endText}>Publishers post all day. Check back soon, or keep going below.</p>
          <YouTubeNotice />
          <div className={styles.endActions}>
            <Button size="lg" shape="pill" className={styles.endPrimary} onClick={onVideos}>
              <Film size={17} /> Full videos
            </Button>
            <Button variant="outline" size="lg" shape="pill" asChild>
              <Link to="/swipe">
                <Layers size={16} /> Swipe AI stories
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
    </div>
  );
}

function VideoList({
  videos,
  now,
  loading,
  failed,
  onRetry,
  onOpen,
}: {
  videos: WatchVideo[];
  now: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onOpen: (v: WatchVideo) => void;
}) {
  if (loading && videos.length === 0) {
    return (
      <div className={styles.list}>
        <Skeleton className={styles.heroSkeleton} />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={styles.row}>
            <Skeleton className={styles.rowThumb} />
            <div className={styles.rowText}>
              <Skeleton className={styles.lineSkeleton} />
              <Skeleton className={styles.lineSkeletonShort} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (failed) {
    return (
      <div className={styles.state}>
        <p>Videos are unavailable right now.</p>
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw size={15} /> Try again
        </Button>
      </div>
    );
  }
  if (videos.length === 0) {
    return (
      <div className={styles.state}>
        <p>No new videos here today.</p>
      </div>
    );
  }

  const [hero, ...rest] = videos;
  const meta = (v: WatchVideo) => [v.channel, timeAgo(v.publishedAt, now), formatViews(v.views)].filter(Boolean).join(" · ");

  return (
    <div className={styles.list}>
      <button type="button" className={styles.hero} onClick={() => onOpen(hero)}>
        <span className={styles.heroThumb}>
          <Thumb video={hero} />
          <span className={styles.playBadge}>
            <Play size={20} fill="currentColor" />
          </span>
        </span>
        <span className={styles.heroTitle}>{hero.title}</span>
        <span className={styles.rowMeta}>{meta(hero)}</span>
      </button>
      {rest.map((v) => (
        <button key={v.id} type="button" className={styles.row} onClick={() => onOpen(v)}>
          <span className={styles.rowThumb}>
            <Thumb video={v} />
          </span>
          <span className={styles.rowText}>
            <span className={styles.rowTitle}>{v.title}</span>
            <span className={styles.rowMeta}>{meta(v)}</span>
          </span>
        </button>
      ))}
      <YouTubeNotice />
    </div>
  );
}

/** YouTube's terms ask apps that play its videos to point to its Terms of Service and Google's Privacy Policy. */
function YouTubeNotice() {
  return (
    <p className={styles.listFoot}>
      Videos play in YouTube’s player, straight from each publisher’s channel. By watching you agree to the{" "}
      <button type="button" className={styles.footLink} onClick={() => void openExternal("https://www.youtube.com/t/terms")}>
        YouTube Terms of Service
      </button>
      . See the{" "}
      <button type="button" className={styles.footLink} onClick={() => void openExternal("https://policies.google.com/privacy")}>
        Google Privacy Policy
      </button>{" "}
      and <Link to="/privacy" className={styles.footLink}>ours</Link>.
    </p>
  );
}

export default function WatchPage() {
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get("mode") === "videos" ? "videos" : "shorts";
  const sectionParam = params.get("section");
  const filter: Filter =
    sectionParam && (STORY_ORDER as string[]).includes(sectionParam) ? (sectionParam as CategoryId) : "all";
  const { followed } = useFollowedSections();
  const { record } = usePulseProgress();
  const [now] = useState(() => Date.now());
  const [openVideo, setOpenVideo] = useState<WatchVideo | null>(null);
  const visible = usePageVisible();

  // Followed sections lead For you; the mix is capped to keep it quick to load.
  const forYou = followed.length
    ? [...STORY_ORDER.filter((c) => followed.includes(c)), ...DEFAULT_MIX.filter((c) => !followed.includes(c))].slice(0, MIX_LIMIT)
    : DEFAULT_MIX;
  const categories: CategoryId[] = filter === "all" ? forYou : [filter];
  const all = useVideos(categories);
  const { isLoading, allFailed, refetch } = all;
  const shorts = all.shorts.slice(0, SHORTS_LIMIT);
  const videos = all.videos.slice(0, VIDEOS_LIMIT);

  const setView = (next: { mode?: Mode; filter?: Filter }) => {
    const m = next.mode ?? mode;
    const f = next.filter ?? filter;
    const p = new URLSearchParams();
    if (m === "videos") p.set("mode", "videos");
    if (f !== "all") p.set("section", f);
    setParams(p, { replace: true });
    if (next.filter && next.filter !== "all") record("section", { section: next.filter });
  };

  const filters: Filter[] = ["all", ...STORY_ORDER];

  return (
    <div className={styles.page}>
      <title>Watch | Daily Pulse</title>
      <meta name="description" content="Watch today's news: Shorts and full videos from the publishers' own YouTube channels." />

      <header className={styles.header}>
        <div className={styles.headRow}>
          <h1 className={styles.heading}>Watch</h1>
          <div className={styles.modes} role="tablist" aria-label="Video type">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "shorts"}
              className={`${styles.mode} ${mode === "shorts" ? styles.modeOn : ""}`}
              onClick={() => setView({ mode: "shorts" })}
            >
              <Smartphone size={14} /> Shorts
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "videos"}
              className={`${styles.mode} ${mode === "videos" ? styles.modeOn : ""}`}
              onClick={() => setView({ mode: "videos" })}
            >
              <Film size={14} /> Videos
            </button>
          </div>
        </div>
        <div className={styles.filters} role="tablist" aria-label="Sections">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              className={`${styles.filter} ${filter === f ? styles.filterOn : ""}`}
              onClick={() => setView({ filter: f })}
            >
              {f === "all" ? "For you" : sectionMeta[f].short}
            </button>
          ))}
        </div>
      </header>

      <div className={styles.body}>
        {mode === "shorts" ? (
          <ShortsFeed
            shorts={shorts}
            now={now}
            loading={isLoading}
            failed={allFailed}
            onRetry={refetch}
            onVideos={() => setView({ mode: "videos" })}
            resetKey={categories.join(",")}
          />
        ) : (
          <div className={styles.listScroller}>
            <VideoList
              videos={videos}
              now={now}
              loading={isLoading}
              failed={allFailed}
              onRetry={refetch}
              onOpen={setOpenVideo}
            />
          </div>
        )}
      </div>

      <Sheet open={openVideo != null} onOpenChange={(open) => !open && setOpenVideo(null)}>
        <SheetContent side="bottom" className={styles.sheet}>
          {openVideo && (
            <>
              <div className={styles.sheetHead}>
                <SheetTitle className={styles.sheetLabel}>Now playing</SheetTitle>
              </div>
              <div className={styles.sheetPlayer}>
                {visible && <YouTubePlayer videoId={openVideo.id} title={openVideo.title} autoplay />}
              </div>
              <div className={styles.sheetBody}>
                <p className={styles.sheetTitle}>{openVideo.title}</p>
                <SheetDescription className={styles.sheetMeta}>
                  {[openVideo.channel, timeAgo(openVideo.publishedAt, now), formatViews(openVideo.views)]
                    .filter(Boolean)
                    .join(" · ")}
                </SheetDescription>
                <div className={styles.sheetActions}>
                  <Button variant="outline" shape="pill" onClick={() => void shareVideo(openVideo)}>
                    <Share2 size={15} /> Share
                  </Button>
                  <Button variant="outline" shape="pill" onClick={() => void openExternal(openVideo.url)}>
                    <ExternalLink size={15} /> Open on YouTube
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
