import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Globe, Layers, Newspaper, RefreshCw } from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { getSharedStory, type InputType } from "../endpoints/sharedStory_GET.schema";
import { usePulseBrief } from "../helpers/BriefContext";
import { openExternal } from "../helpers/openExternal";
import { timeAgo } from "../helpers/timeAgo";
import styles from "./story.module.css";

const APP_ICON = "/_cdn/static/730ae45d-2ba1-4781-a476-62b1ea348914.png";
const FALLBACK_DESCRIPTION =
  "A story shared from Daily Pulse: AI-curated news from free newsrooms, with a multi-source Pulse Brief for every story.";

function hideBrokenImage(event: React.SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.parentElement?.style.setProperty("display", "none");
}

/**
 * A shared story's page (/story?k=<storyKey>&s=<section>): the headline, source and preview from the section's feed,
 * a button into its Pulse Brief and the original, and a way into the rest of the app. Pre-rendered for link previews.
 */
export default function StoryPage() {
  const [params] = useSearchParams();
  const k = params.get("k") ?? "";
  const s = params.get("s") ?? "";
  const valid = /^[0-9a-z]{14}$/.test(k) && s.length > 0;
  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ["sharedStory", k, s],
    queryFn: () => getSharedStory({ k, s: s as InputType["s"] }),
    enabled: valid,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
  const { open } = usePulseBrief();
  // Set after mount so the server render and the browser agree.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const story = data?.story ?? null;
  const missing = !valid || (data != null && story == null);

  return (
    <div className={styles.page}>
      <title>{story ? `${story.title} · Daily Pulse` : "Shared story · Daily Pulse"}</title>
      <meta name="description" content={story?.snippet || FALLBACK_DESCRIPTION} />
      <meta property="og:title" content={story ? story.title : "Daily Pulse: AI News"} />
      <meta property="og:description" content={story ? `via ${story.source} · Read the AI Pulse Brief on Daily Pulse` : FALLBACK_DESCRIPTION} />

      <div className={styles.aurora} aria-hidden />

      <header className={styles.brand}>
        <Link to="/" className={styles.brandLink}>
          <img src={APP_ICON} alt="" className={styles.logo} width={32} height={32} />
          <span className={styles.wordmark}>Daily Pulse</span>
          <span className={styles.ai}>AI</span>
        </Link>
        <span className={styles.shared}>Shared story</span>
      </header>

      {missing ? (
        <div className={styles.state}>
          <p>This story isn’t on Daily Pulse anymore. Today’s top stories are a tap away.</p>
          <Button asChild variant="outline" shape="pill">
            <Link to="/">See today’s news</Link>
          </Button>
        </div>
      ) : !story && error ? (
        <div className={styles.state}>
          <p>{error instanceof Error ? error.message : "Couldn’t load this story right now."}</p>
          <Button variant="outline" shape="pill" onClick={() => refetch()}>
            <RefreshCw size={14} /> Try again
          </Button>
        </div>
      ) : !story ? (
        <div className={styles.card} aria-busy={isFetching}>
          <Skeleton className={styles.skMedia} />
          <Skeleton className={styles.skTitle} />
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skShort} />
        </div>
      ) : (
        <article className={styles.card}>
          <span className={styles.section}>{story.sectionLabel}</span>
          {story.imageUrl && (
            <div className={styles.media}>
              <img src={story.imageUrl} alt="" className={styles.image} referrerPolicy="no-referrer" onError={hideBrokenImage} />
            </div>
          )}
          <h1 className={styles.title}>{story.title}</h1>
          <p className={styles.meta}>
            {story.source}
            {story.publishedAt && now != null && <> · {timeAgo(story.publishedAt, now)}</>}
          </p>
          {story.snippet && <p className={styles.snippet}>{story.snippet}</p>}
          <div className={styles.actions}>
            <Button
              size="lg"
              className={`${styles.actionButton} ${styles.primary}`}
              onClick={() =>
                open(
                  {
                    url: story.link,
                    title: story.title,
                    source: story.source,
                    snippet: story.snippet,
                    imageUrl: story.imageUrl,
                    publishedAt: story.publishedAt,
                  },
                  "read",
                )
              }
            >
              <Sparkles size={16} /> Read the AI Pulse Brief
            </Button>
            <Button size="lg" variant="outline" className={styles.actionButton} onClick={() => void openExternal(story.link)}>
              <Globe size={16} /> Original story
            </Button>
          </div>
          <p className={styles.note}>
            Pulse reads the story and how other free outlets cover it, then explains it with sources. AI can make mistakes.
          </p>
        </article>
      )}

      <section className={styles.more} aria-label="More on Daily Pulse">
        <p className={styles.moreLabel}>More on Daily Pulse</p>
        <div className={styles.moreGrid}>
          <Link to="/" className={styles.moreCard}>
            <Newspaper size={18} aria-hidden />
            <span className={styles.moreTitle}>Today’s briefing</span>
            <span className={styles.moreSub}>Every story, read and distilled by AI</span>
          </Link>
          <Link to={story ? `/swipe?section=${story.category}` : "/swipe"} className={styles.moreCard}>
            <Layers size={18} aria-hidden />
            <span className={styles.moreTitle}>Swipe {story ? story.sectionLabel : "the news"}</span>
            <span className={styles.moreSub}>Today’s stories in 10 seconds each</span>
          </Link>
        </div>
      </section>
    </div>
  );
}