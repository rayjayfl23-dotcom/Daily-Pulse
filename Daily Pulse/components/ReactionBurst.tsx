import type { CSSProperties } from "react";
import styles from "./ReactionBurst.module.css";

const PARTICLES: [number, number][] = [
  [0, -96],
  [68, -68],
  [96, 0],
  [68, 68],
  [0, 96],
  [-68, 68],
  [-96, 0],
  [-68, -68],
];

/** The big emoji pop where the reader double-tapped, with a ring and sparks. Purely decorative. */
export function ReactionBurst({ x, y, emoji = "🔥" }: { x: number; y: number; emoji?: string }) {
  return (
    <div className={styles.burst} style={{ left: x, top: y }} aria-hidden>
      <span className={styles.ring} />
      {PARTICLES.map(([dx, dy], i) => (
        <span
          key={i}
          className={styles.spark}
          style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--delay": `${(i % 2) * 40}ms` } as CSSProperties}
        />
      ))}
      <span className={styles.emoji}>{emoji}</span>
    </div>
  );
}