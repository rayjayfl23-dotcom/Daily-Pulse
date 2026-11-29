import { Sparkles } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { useDigest } from "../helpers/useDigest";
import { useBriefLinkClick } from "../helpers/BriefContext";
import type { CategoryId } from "../endpoints/news_GET.schema";
import styles from "./SectionDigest.module.css";

/** "3 things to know" for a section, written by AI from its headlines. Hides itself if AI is unavailable. */
export function SectionDigest({ category, label }: { category: CategoryId; label: string }) {
  const { data, isFetching, error } = useDigest(category);
  const briefClick = useBriefLinkClick();

  if (error && !data) return null;

  return (
    <section className={styles.card} aria-label={`3 things to know in ${label}`} aria-busy={!data && isFetching}>
      <div className={styles.header}>
        <span className={styles.label}>
          <Sparkles size={13} aria-hidden /> 3 things to know
        </span>
        <span className={styles.chip}>AI digest</span>
      </div>
      {!data ? (
        <div className={styles.loading}>
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skLine} />
          <Skeleton className={styles.skShort} />
        </div>
      ) : (
        <ol className={styles.list}>
          {data.points.map((p, i) => (
            <li key={p.link} className={styles.item}>
              <span className={styles.num}>{i + 1}</span>
              <p className={styles.text}>
                {p.text}{" "}
                <a
                  href={p.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.source}
                  onClick={briefClick({ url: p.link, title: p.text, source: p.source, snippet: "" })}
                >
                  {p.source} ›
                </a>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}