import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { reactionEmoji } from "../helpers/reactionEmoji";
import { usePulseProgress } from "../helpers/usePulseProgress";
import type { ReactionCounts } from "../endpoints/reactions_GET.schema";
import type { ReactionType } from "../helpers/schema";
import styles from "./ReactionButton.module.css";

function compact(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${Math.round(n / 1000)}k`;
}

/**
 * Tap = 🔥 (or remove your reaction); the smiley opens all five reactions.
 * "rail" is the big vertical style for the swipe feed, "inline" sits in story rows.
 */
export function ReactionButton({
  storyKey,
  counts,
  mine,
  onReact,
  variant = "inline",
  className,
}: {
  storyKey: string;
  counts: ReactionCounts;
  mine: ReactionType | null;
  onReact: (key: string, type: ReactionType) => ReactionType | null;
  variant?: "inline" | "rail";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pop, setPop] = useState(0);
  const { record } = usePulseProgress();
  const current = reactionEmoji.find((r) => r.type === mine);
  // The server's count may not include a reaction made seconds ago; never show fewer than our own.
  const total = Math.max(counts.total, mine ? 1 : 0);

  const choose = (type: ReactionType) => {
    const next = onReact(storyKey, type);
    if (next) {
      record("react");
      setPop((p) => p + 1);
    }
    setOpen(false);
  };

  const tap = () => choose(mine ?? "fire");

  return (
    <div className={`${styles.wrap} ${styles[variant]} ${className ?? ""}`}>
      <button
        type="button"
        className={`${styles.main} ${mine ? styles.on : ""}`}
        onClick={tap}
        aria-pressed={!!mine}
        aria-label={mine ? `Remove your ${current?.label ?? ""} reaction` : "React with fire"}
      >
        <span key={pop} className={`${styles.emoji} ${pop ? styles.pop : ""} ${mine ? "" : styles.idle}`} aria-hidden>
          {current?.emoji ?? "🔥"}
        </span>
        {(total > 0 || variant === "rail") && <span className={styles.count}>{compact(total)}</span>}
      </button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className={styles.more} aria-label="More reactions">
            <SmilePlus size={variant === "rail" ? 20 : 15} aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent side={variant === "rail" ? "left" : "top"} align="center" className={styles.picker} removeBackgroundAndPadding>
          {reactionEmoji.map((r) => (
            <button
              key={r.type}
              type="button"
              className={`${styles.option} ${mine === r.type ? styles.optionOn : ""}`}
              onClick={() => choose(r.type)}
              aria-label={r.label}
            >
              <span className={styles.optionEmoji}>{r.emoji}</span>
              <span className={styles.optionCount}>{compact(counts[r.type])}</span>
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  );
}