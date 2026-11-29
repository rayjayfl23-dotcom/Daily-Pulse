import { Vote, Check, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { useDailyPoll } from "../helpers/useDailyPoll";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { onExternalLinkClick } from "../helpers/openExternal";
import styles from "./DailyPoll.module.css";

/** The Daily Pulse Poll: one light question a day from the news, with live community results. */
export function DailyPoll({ className }: { className?: string }) {
  const { poll, vote } = useDailyPoll();
  const { record } = usePulseProgress();
  const data = poll.data;
  const voted = data?.myVote != null;

  if (poll.isFetching && !data) {
    return (
      <section className={`${styles.card} ${className ?? ""}`} aria-busy="true">
        <p className={styles.kicker}>
          <Vote size={14} /> Pulse poll
        </p>
        <Skeleton className={styles.skTitle} />
        <Skeleton className={styles.skOption} />
        <Skeleton className={styles.skOption} />
      </section>
    );
  }

  if (poll.error && !data) {
    return (
      <section className={`${styles.card} ${className ?? ""}`}>
        <p className={styles.kicker}>
          <Vote size={14} /> Pulse poll
        </p>
        <p className={styles.muted}>Today’s poll isn’t ready yet.</p>
        <Button variant="outline" size="sm" onClick={() => poll.refetch()}>
          <RefreshCw size={14} /> Try again
        </Button>
      </section>
    );
  }

  if (!data) return null;

  return (
    <section className={`${styles.card} ${className ?? ""}`} aria-live="polite">
      <div className={styles.header}>
        <p className={styles.kicker}>
          <Vote size={14} /> Pulse poll
        </p>
        <span className={styles.votes}>
          {data.total.toLocaleString()} vote{data.total === 1 ? "" : "s"}
        </span>
      </div>
      <h2 className={styles.question}>{data.question}</h2>
      <p className={styles.context}>
        {data.context}{" "}
        <a href={data.link} target="_blank" rel="noopener noreferrer" className={styles.source} onClick={onExternalLinkClick}>
          {data.source} ↗
        </a>
      </p>
      <div className={styles.options}>
        {data.options.map((o, i) => {
          const pct = data.total ? Math.round((data.counts[i] / data.total) * 100) : 0;
          const mine = data.myVote === i;
          const leading = voted && data.counts[i] === Math.max(...data.counts) && data.total > 0;
          return (
            <button
              key={i}
              type="button"
              className={`${styles.option} ${voted ? styles.result : ""} ${mine ? styles.mine : ""} ${leading ? styles.leading : ""}`}
              disabled={voted || vote.isPending}
              onClick={() => {
                vote.mutate(i, { onSuccess: () => record("poll") });
              }}
            >
              {voted && <span className={styles.bar} style={{ width: `${pct}%` }} aria-hidden />}
              <span className={styles.optionText}>
                {mine && <Check size={15} aria-label="Your vote" />} {o}
              </span>
              {voted && <span className={styles.pct}>{pct}%</span>}
            </button>
          );
        })}
      </div>
      <p className={styles.note}>
        {voted ? "Thanks for voting! Results update live." : "Tap to vote. One vote per device; results appear after you vote."}
      </p>
      {vote.isError && <p className={styles.error}>Couldn’t save your vote. Try again.</p>}
    </section>
  );
}