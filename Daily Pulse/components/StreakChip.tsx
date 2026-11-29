import { Link } from "react-router-dom";
import { usePulseProgress } from "../helpers/usePulseProgress";
import styles from "./StreakChip.module.css";

/** 🔥 streak + level, linking to the Me tab. */
export function StreakChip({ className }: { className?: string }) {
  const { state, level } = usePulseProgress();
  const alive = state.streak > 0;
  return (
    <Link to="/me" className={`${styles.chip} ${className ?? ""}`} aria-label={`${state.streak}-day streak, level ${level.level}`}>
      <span className={`${styles.flame} ${alive ? styles.lit : ""}`} aria-hidden>
        🔥
      </span>
      <span className={styles.streak}>{state.streak}</span>
      <span className={styles.level}>Lv {level.level}</span>
    </Link>
  );
}