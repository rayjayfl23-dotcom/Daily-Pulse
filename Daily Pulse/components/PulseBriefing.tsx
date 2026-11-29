import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { ListenButton } from "./ListenButton";
import { useBriefing } from "../helpers/useBriefing";
import { timeAgo } from "../helpers/timeAgo";
import { useBriefLinkClick } from "../helpers/BriefContext";
import styles from "./PulseBriefing.module.css";

/** The AI briefing card: the day in one line plus the top stories across sections, with a Listen button. */
export function PulseBriefing() {
  const { data, isFetching, error } = useBriefing();
  const briefClick = useBriefLinkClick();
  const [now] = useState(() => Date.now());

  // Out of AI credits or a model hiccup: the rest of the page still works, so hide quietly.
  if (error && !data) return null;

  const script = data
    ? ["Here's your Daily Pulse briefing.", data.headline ?? "", ...data.items.map((i) => `${i.section}. ${i.text}`)]
        .filter(Boolean)
        .join(" ")
    : "";

  return (
    <section className={styles.card} aria-label="Pulse briefing" aria-busy={!data && isFetching}>
      <div className={styles.glow} aria-hidden />
      <div className={styles.header}>
        <span className={styles.badge}>
          <Sparkles size={13} aria-hidden /> Pulse Briefing
        </span>
        <span className={styles.meta}>
          {data ? `AI · ${timeAgo(data.generatedAt, now).toLowerCase()}` : "AI is reading the news…"}
        </span>
      </div>

      {!data ? (
        <div className={styles.loading}>
          <Skeleton className={styles.skHeadline} />
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className={i === 3 ? styles.skShort : styles.skLine} />
          ))}
        </div>
      ) : (
        <>
          {data.headline && <h2 className={styles.headline}>{data.headline}</h2>}
          <ul className={styles.list}>
            {data.items.map((b, i) => (
              <li key={i} className={styles.item}>
                <span className={styles.section}>{b.section}</span>
                <p className={styles.text}>
                  {b.text}{" "}
                  <a
                    href={b.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.source}
                    onClick={briefClick({ url: b.link, title: b.text, source: b.source, snippet: "" })}
                  >
                    {b.source} ›
                  </a>
                </p>
              </li>
            ))}
          </ul>
          <div className={styles.footer}>
            <ListenButton id={`briefing:${data.generatedAt}`} title="Your Daily Pulse briefing" text={script} />
            <p className={styles.note}>Written by AI from today’s headlines. Tap a source for the full Pulse Brief.</p>
          </div>
        </>
      )}
    </section>
  );
}