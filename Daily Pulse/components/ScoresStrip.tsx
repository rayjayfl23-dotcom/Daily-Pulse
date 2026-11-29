import { Trophy } from "lucide-react";
import { useScores } from "../helpers/useScores";
import type { ScoreGame } from "../endpoints/scores_GET.schema";
import styles from "./ScoresStrip.module.css";

function startLabel(g: ScoreGame): string {
  if (g.status) return g.status;
  if (!g.startsAt) return "Today";
  return new Date(g.startsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function Team({ name, score, win, show }: { name: string; score: number | null; win: boolean; show: boolean }) {
  return (
    <div className={`${styles.team} ${win ? styles.win : ""}`}>
      <span className={styles.name}>{name}</span>
      {show && <span className={styles.score}>{score ?? "–"}</span>}
    </div>
  );
}

/** A swipeable row of today's scores (live first). Renders nothing until a scores key is connected. */
export function ScoresStrip({ className }: { className?: string }) {
  const { data } = useScores();
  if (!data?.configured || data.games.length === 0) return null;
  const live = data.games.filter((g) => g.state === "live").length;

  return (
    <section className={`${styles.strip} ${className ?? ""}`} aria-label="Scores">
      <div className={styles.head}>
        <span className={styles.title}>
          <Trophy size={14} aria-hidden /> Scores
        </span>
        {live > 0 && (
          <span className={styles.liveBadge}>
            <span className={styles.dot} aria-hidden /> {live} live
          </span>
        )}
      </div>
      <div className={styles.row}>
        {data.games.map((g) => {
          const done = g.state === "final";
          const show = g.state !== "pre";
          const homeWin = done && (g.home.score ?? 0) > (g.away.score ?? 0);
          const awayWin = done && (g.away.score ?? 0) > (g.home.score ?? 0);
          return (
            <div key={g.id} className={`${styles.game} ${styles[g.state]}`}>
              <div className={styles.meta}>
                <span className={styles.league}>{g.league}</span>
                <span className={styles.status}>
                  {g.state === "live" && <span className={styles.dot} aria-hidden />}
                  {startLabel(g)}
                </span>
              </div>
              <Team name={g.away.name} score={g.away.score} win={awayWin} show={show} />
              <Team name={g.home.name} score={g.home.score} win={homeWin} show={show} />
            </div>
          );
        })}
      </div>
      <p className={styles.credit}>Scores from TheSportsDB · refreshed every minute or two</p>
    </section>
  );
}