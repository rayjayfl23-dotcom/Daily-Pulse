import { useContext } from "react";
import { ExternalLink, Sparkles, RefreshCw } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "./Sheet";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { useExplain } from "../helpers/useExplain";
import { PortalContainerContext } from "../helpers/PortalContainerContext";
import styles from "./ExplainSheet.module.css";

export type ExplainStory = {
  url: string;
  title: string;
  source: string;
  snippet: string;
};

/** Bottom sheet with an AI explainer for one story: the gist, why it matters and key points, then a link to the original. */
export function ExplainSheet({ story, onClose }: { story: ExplainStory | null; onClose: () => void }) {
  const { data, isFetching, error, refetch } = useExplain(story);
  const code = (error as { code?: string } | null)?.code;
  const container = useContext(PortalContainerContext);

  return (
    <Sheet open={story != null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="bottom" className={styles.sheet} container={container ?? undefined}>
        {story && (
          <div className={styles.inner}>
            <span className={styles.badge}>
              <Sparkles size={13} aria-hidden /> Pulse explains
            </span>
            <SheetTitle className={styles.title}>{story.title}</SheetTitle>
            <SheetDescription className={styles.source}>{story.source}</SheetDescription>

            {!data && isFetching ? (
              <div className={styles.thinking} aria-busy="true">
                <p className={styles.thinkingLabel}>Reading the article…</p>
                <Skeleton className={styles.skLine} />
                <Skeleton className={styles.skLine} />
                <Skeleton className={styles.skShort} />
                <Skeleton className={styles.skBlock} />
              </div>
            ) : error && !data ? (
              <div className={styles.error}>
                <p>
                  {code === "OUT_OF_CREDITS"
                    ? "Explanations are resting right now. You can still read the full story."
                    : error instanceof Error
                      ? error.message
                      : "Couldn't explain this story right now."}
                </p>
                {code !== "OUT_OF_CREDITS" && (
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    <RefreshCw size={14} /> Try again
                  </Button>
                )}
              </div>
            ) : data ? (
              <div className={styles.body}>
                <section className={styles.block}>
                  <h3 className={styles.blockLabel}>The gist</h3>
                  <p className={styles.gist}>{data.gist}</p>
                </section>
                {data.whyItMatters && (
                  <section className={`${styles.block} ${styles.why}`}>
                    <h3 className={styles.blockLabel}>Why it matters</h3>
                    <p className={styles.text}>{data.whyItMatters}</p>
                  </section>
                )}
                {data.keyPoints.length > 0 && (
                  <section className={styles.block}>
                    <h3 className={styles.blockLabel}>Key points</h3>
                    <ul className={styles.points}>
                      {data.keyPoints.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </section>
                )}
                <p className={styles.note}>
                  {data.basedOn === "article"
                    ? "AI summary of the publisher’s article."
                    : "AI summary of the headline and preview only; the full article couldn’t be read."}{" "}
                  AI can make mistakes, so check the original.
                </p>
              </div>
            ) : null}

            <Button
              size="lg"
              className={styles.readButton}
              onClick={() => window.open(story.url, "_blank", "noopener,noreferrer")}
            >
              Read the full story <ExternalLink size={16} />
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}