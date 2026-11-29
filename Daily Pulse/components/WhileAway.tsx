import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, Layers, Sparkles } from "lucide-react";
import { useAllCards } from "../helpers/useAllCards";
import { useLastVisit } from "../helpers/useLastVisit";
import { sectionMeta } from "../helpers/sectionMeta";
import { timeAgo } from "../helpers/timeAgo";
import type { CategoryId } from "../endpoints/news_GET.schema";
import styles from "./WhileAway.module.css";

const SECTIONS: CategoryId[] = ["top", "politics", "economy", "tech", "sports", "ai"];
const MAX_STORIES = 5;
// Hidden for the rest of the session once closed.
let dismissedFor: number | null = null;

/**
 * "While you were away": when the reader returns after 3+ hours, the AI story cards published since their last visit,
 * each opening Swipe on that card. Shows nothing on a first visit or when fewer than 2 stories are new.
 */
export function WhileAway() {
  const since = useLastVisit();
  const [, rerender] = useState(0);
  const active = since != null && dismissedFor !== since;
  const { cards } = useAllCards(active ? SECTIONS : []);
  const navigate = useNavigate();

  if (!active || since == null) return null;
  const fresh = cards.filter((c) => c.publishedAt && Date.parse(c.publishedAt) > since).slice(0, MAX_STORIES);
  if (fresh.length < 2) return null;

  const now = Date.now();
  const openCard = (key: string, category: CategoryId) =>
    navigate(`/swipe?${new URLSearchParams({ start: key, section: category }).toString()}`);

  return (
    <section className={styles.card} aria-label="While you were away">
      <div className={styles.header}>
        <span className={styles.badge}>
          <Sparkles size={12} aria-hidden /> While you were away
        </span>
        <button
          type="button"
          className={styles.close}
          onClick={() => {
            dismissedFor = since;
            rerender((n) => n + 1);
          }}
          aria-label="Hide"
        >
          <X size={15} />
        </button>
      </div>
      <p className={styles.lede}>
        {fresh.length} new stories since your last visit, {timeAgo(new Date(since).toISOString(), now).toLowerCase()}.
      </p>
      <ol className={styles.list}>
        {fresh.map((c) => (
          <li key={c.key}>
            <button type="button" className={styles.item} onClick={() => openCard(c.key, c.category)}>
              <span className={styles.emoji} aria-hidden>
                {c.emoji}
              </span>
              <span className={styles.text}>
                <span className={styles.hook}>{c.hook}</span>
                <span className={styles.meta}>
                  {sectionMeta[c.category].short} · {c.source} · {timeAgo(c.publishedAt, now)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className={styles.swipe} onClick={() => openCard(fresh[0].key, fresh[0].category)}>
        <Layers size={15} /> Swipe through them
      </button>
    </section>
  );
}