import { useContext, useEffect, useState } from "react";
import {
  Sparkles,
  RefreshCw,
  Globe,
  Bookmark,
  BookmarkCheck,
  Share2,
  Check,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./Sheet";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { ListenButton } from "./ListenButton";
import { useBrief } from "../helpers/useBrief";
import { useSavedStories } from "../helpers/useSavedStories";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { openExternal } from "../helpers/openExternal";
import { timeAgo } from "../helpers/timeAgo";
import { PortalContainerContext } from "../helpers/PortalContainerContext";
import type { BriefStory } from "../helpers/BriefContext";
import type { OutputType as Brief } from "../endpoints/brief_GET.schema";
import styles from "./PulseBrief.module.css";

function hideBrokenImage(event: React.SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.parentElement?.style.setProperty("display", "none");
}

function BriefLoading({ source }: { source: string }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const a = window.setTimeout(() => setStep(1), 1800);
    const b = window.setTimeout(() => setStep(2), 4800);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);
  const steps = [`Reading ${source || "the article"}`, "Checking how other outlets cover it", "Writing your brief"];

  return (
    <div className={styles.loading} aria-busy="true">
      <ol className={styles.steps}>
        {steps.map((label, i) => (
          <li key={label} className={`${styles.step} ${i < step ? styles.stepDone : i === step ? styles.stepNow : ""}`}>
            <span className={styles.stepIcon} aria-hidden>
              {i < step ? <Check size={12} /> : i === step ? <Loader2 size={12} className={styles.spin} /> : null}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <Skeleton className={styles.skLine} />
      <Skeleton className={styles.skLine} />
      <Skeleton className={styles.skShort} />
      <Skeleton className={styles.skBlock} />
    </div>
  );
}

function speechFor(story: BriefStory, brief: Brief) {
  return [
    story.title + ".",
    brief.summary,
    brief.keyFacts.length ? "Key facts. " + brief.keyFacts.join(" ") : "",
    brief.whyItMatters ? "Why it matters. " + brief.whyItMatters : "",
    brief.whatsNext ? "What's next. " + brief.whatsNext : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function BriefBody({ story, brief, now }: { story: BriefStory; brief: Brief; now: number }) {
  const outlets = brief.sources.length;
  return (
    <div className={styles.body}>
      <p className={styles.summary}>{brief.summary}</p>

      {brief.keyFacts.length > 0 && (
        <section className={styles.block}>
          <h3 className={styles.label}>Key facts</h3>
          <ol className={styles.facts}>
            {brief.keyFacts.map((f, i) => (
              <li key={i} className={styles.fact}>
                <span className={styles.factNum} aria-hidden>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {brief.whyItMatters && (
        <section className={`${styles.block} ${styles.why}`}>
          <h3 className={styles.label}>Why it matters</h3>
          <p className={styles.text}>{brief.whyItMatters}</p>
        </section>
      )}

      {(brief.context || brief.whatsNext) && (
        <div className={styles.pair}>
          {brief.context && (
            <section className={styles.card}>
              <h3 className={styles.label}>The backstory</h3>
              <p className={styles.text}>{brief.context}</p>
            </section>
          )}
          {brief.whatsNext && (
            <section className={styles.card}>
              <h3 className={styles.label}>What’s next</h3>
              <p className={styles.text}>{brief.whatsNext}</p>
            </section>
          )}
        </div>
      )}

      {brief.perspectives.length > 1 && (
        <section className={styles.block}>
          <h3 className={styles.label}>How outlets cover it</h3>
          <ul className={styles.perspectives}>
            {brief.perspectives.map((p) => (
              <li key={p.publisher} className={styles.perspective}>
                <span className={styles.outlet}>{p.publisher}</span>
                <span className={styles.angle}>{p.angle}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.block}>
        <h3 className={styles.label}>
          Sources · {outlets} free {outlets === 1 ? "outlet" : "outlets"}
        </h3>
        <ul className={styles.sources}>
          {brief.sources.map((s) => (
            <li key={s.url}>
              <button type="button" className={styles.source} onClick={() => void openExternal(s.url)}>
                <span className={styles.sourceAvatar} aria-hidden>
                  {s.publisher.replace(/^the\s+/i, "").charAt(0).toUpperCase()}
                </span>
                <span className={styles.sourceText}>
                  <span className={styles.sourceName}>
                    {s.publisher}
                    {s.isOriginal ? (
                      <span className={styles.originalTag}>Original</span>
                    ) : (
                      s.publishedAt && <span className={styles.sourceTime}>· {timeAgo(s.publishedAt, now)}</span>
                    )}
                  </span>
                  <span className={styles.sourceTitle}>{s.title}</span>
                </span>
                <ChevronRight size={16} className={styles.sourceChevron} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className={styles.note}>
        {brief.basedOn === "article"
          ? "Pulse read the full story"
          : brief.basedOn === "coverage"
            ? "The original page couldn’t be read, so Pulse built this from other outlets’ reports"
            : "Only the headline and preview could be read, so this brief is short"}
        {outlets > 1 && brief.basedOn === "article" ? ` and ${outlets - 1} more ${outlets - 1 === 1 ? "report" : "reports"}` : ""}, then
        wrote this brief in its own words. AI can make mistakes; tap a source to check.
      </p>
    </div>
  );
}

function SaveAction({ story }: { story: BriefStory }) {
  const { isSaved, toggle } = useSavedStories();
  const { record } = usePulseProgress();
  const saved = isSaved(story.url);
  return (
    <Button
      variant="outline"
      size="icon"
      className={saved ? styles.saved : undefined}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save for later"}
      onClick={() => {
        if (!saved) record("save");
        toggle({
          id: story.url,
          title: story.title,
          link: story.url,
          source: story.source,
          publishedAt: story.publishedAt ?? null,
          snippet: story.snippet,
          imageUrl: story.imageUrl ?? null,
        });
      }}
    >
      {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
    </Button>
  );
}

function ShareAction({ story }: { story: BriefStory }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: story.title, url: story.url });
        return;
      }
      await navigator.clipboard.writeText(story.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // closed or blocked
    }
  };
  return (
    <Button variant="outline" size="icon" onClick={share} aria-label={copied ? "Link copied" : "Share story"}>
      {copied ? <Check size={18} /> : <Share2 size={18} />}
    </Button>
  );
}

/**
 * The Pulse Brief: a full-height sheet that explains one story from several free outlets
 * (what happened, key facts, why it matters, backstory, what's next, how outlets cover it),
 * with every source a tap away in the in-app browser.
 */
export function PulseBrief({ story, onClose }: { story: BriefStory | null; onClose: () => void }) {
  const { data, isFetching, error, refetch } = useBrief(story);
  const code = (error as { code?: string } | null)?.code;
  const container = useContext(PortalContainerContext);
  const [now] = useState(() => Date.now());

  return (
    <Sheet open={story != null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className={styles.sheet} container={container ?? undefined}>
        {story && (
          <>
            <div className={styles.grabber} aria-hidden />
            <div className={styles.inner}>
              <div className={styles.topRow}>
                <span className={styles.badge}>
                  <Sparkles size={13} aria-hidden /> Pulse Brief
                </span>
                {data && (
                  <span className={styles.readTime}>
                    {Math.max(1, Math.round(data.readSeconds / 60))} min · {data.sources.length}{" "}
                    {data.sources.length === 1 ? "source" : "sources"}
                  </span>
                )}
                {data && <ListenButton id={`brief:${story.url}`} title={story.title} text={speechFor(story, data)} />}
              </div>

              {story.imageUrl && (
                <div className={styles.media}>
                  <img
                    src={story.imageUrl}
                    alt=""
                    className={styles.image}
                    referrerPolicy="no-referrer"
                    onError={hideBrokenImage}
                  />
                </div>
              )}

              <SheetTitle className={styles.title}>{story.title}</SheetTitle>
              <SheetDescription className={styles.meta}>
                {story.source}
                {story.publishedAt && <> · {timeAgo(story.publishedAt, now)}</>}
              </SheetDescription>

              {!data && isFetching ? (
                <BriefLoading key={story.url} source={story.source} />
              ) : error && !data ? (
                <div className={styles.error}>
                  <p>
                    {code === "OUT_OF_CREDITS"
                      ? "Briefs are resting right now. You can still open the original story below."
                      : error instanceof Error
                        ? error.message
                        : "Couldn't build a brief for this story right now."}
                  </p>
                  {code !== "OUT_OF_CREDITS" && (
                    <Button variant="outline" size="sm" onClick={() => refetch()}>
                      <RefreshCw size={14} /> Try again
                    </Button>
                  )}
                </div>
              ) : data ? (
                <BriefBody story={story} brief={data} now={now} />
              ) : null}
            </div>

            <div className={styles.footer}>
              <Button variant="outline" size="lg" className={styles.original} onClick={() => void openExternal(story.url)}>
                <Globe size={16} /> Original story
              </Button>
              <SaveAction story={story} />
              <ShareAction story={story} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
