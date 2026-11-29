import { sectionMeta } from "../helpers/sectionMeta";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { newsDay } from "../helpers/newsDay";
import type { CategoryId } from "../endpoints/news_GET.schema";
import styles from "./StoryCircles.module.css";

export const STORY_ORDER: CategoryId[] = ["top", "ai", "tech", "sports", "economy", "markets", "politics", "travel", "food"];

/** Instagram-style circles: one AI story reel per section (ringed until watched today). */
export function StoryCircles({ onOpen, className }: { onOpen: (category: CategoryId) => void; className?: string }) {
  const { state } = usePulseProgress();
  const today = newsDay();
  const seen = state.storiesSeen.day === today ? state.storiesSeen.sections : [];

  return (
    <div className={`${styles.row} ${className ?? ""}`} role="list" aria-label="Story reels">
      {STORY_ORDER.map((id) => {
        const { short, Icon } = sectionMeta[id];
        const watched = seen.includes(id);
        return (
          <button key={id} type="button" className={styles.item} role="listitem" onClick={() => onOpen(id)}>
            <span className={`${styles.ring} ${watched ? styles.seen : ""}`}>
              <span className={styles.inner}>
                <Icon size={22} aria-hidden />
              </span>
            </span>
            <span className={styles.label}>{short}</span>
          </button>
        );
      })}
    </div>
  );
}