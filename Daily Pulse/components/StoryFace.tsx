import { useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { sectionMeta } from "../helpers/sectionMeta";
import { sectionTheme } from "../helpers/sectionTheme";
import { timeAgo } from "../helpers/timeAgo";
import type { StoryCard } from "../endpoints/cards_GET.schema";
import styles from "./StoryFace.module.css";

function initial(source: string): string {
  const word = source.replace(/^the\s+/i, "").trim();
  return (word[0] ?? "•").toUpperCase();
}

/**
 * One full-screen story: photo with a slow drift (or the section's animated aura),
 * a byline, the AI hook, a caption that expands on "more", and a slot for actions.
 */
export function StoryFace({
  card,
  now,
  onRead,
  children,
  variant = "swipe",
  className,
}: {
  card: StoryCard;
  now: number;
  onRead: () => void;
  children?: ReactNode;
  variant?: "swipe" | "story";
  className?: string;
}) {
  const { short, Icon } = sectionMeta[card.category];
  const [expanded, setExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  // Original AI art (when story art is on) takes the place of the publisher photo.
  const isArt = !!card.artUrl;
  const pictureUrl = card.artUrl || card.imageUrl;
  const showPhoto = !!pictureUrl && !imgFailed;
  const collapsible = variant === "swipe";
  const caption = card.tldr.length > 0 ? card.tldr.join(" · ") : card.title;

  return (
    <div
      className={`${styles.face} ${styles[variant]} ${expanded ? styles.expanded : ""} ${className ?? ""}`}
      style={sectionTheme(card.category)}
    >
      {/* The aura is always underneath: it shows while a photo loads, and stays if it fails. */}
      <div className={styles.mesh} aria-hidden>
        <span className={styles.aura} />
        {!showPhoto && <span className={styles.bigEmoji}>{card.emoji}</span>}
      </div>
      {showPhoto && pictureUrl && isArt && (
        <img src={pictureUrl} alt="" className={styles.art} onError={() => setImgFailed(true)} />
      )}
      {showPhoto && pictureUrl && !isArt && (
        <>
          <img
            src={pictureUrl}
            alt=""
            className={styles.blur}
            referrerPolicy="no-referrer"
            aria-hidden
            onError={() => setImgFailed(true)}
          />
          <img
            src={pictureUrl}
            alt=""
            className={styles.photo}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
        </>
      )}
      <div className={styles.shade} aria-hidden />

      <div className={styles.content}>
        <div className={styles.byline}>
          <span className={styles.sourceAvatar} aria-hidden>
            {initial(card.source)}
          </span>
          <span className={styles.sourceName}>{card.source}</span>
          {card.publishedAt && <span className={styles.time}>· {timeAgo(card.publishedAt, now)}</span>}
          <span className={styles.chip}>
            <Icon size={11} aria-hidden /> {short}
          </span>
        </div>

        <h2 className={styles.hook}>
          <span className={styles.hookEmoji} aria-hidden>
            {card.emoji}
          </span>{" "}
          {card.hook}
        </h2>

        {collapsible && !expanded ? (
          <button type="button" className={styles.captionToggle} onClick={() => setExpanded(true)} aria-expanded={false}>
            <span className={styles.captionText}>{caption}</span>
            <span className={styles.more}>more</span>
          </button>
        ) : (
          <div className={styles.captionOpen}>
            {card.tldr.length > 0 && (
              <ul className={styles.tldr}>
                {card.tldr.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
            <p className={styles.title}>
              <span className={styles.titleLabel}>Headline</span> {card.title}
            </p>
            {collapsible && (
              <button type="button" className={styles.less} onClick={() => setExpanded(false)} aria-expanded>
                less
              </button>
            )}
          </div>
        )}

        <button type="button" className={styles.read} onClick={onRead}>
          <span className={styles.readIcon} aria-hidden>
            <Sparkles size={13} />
          </span>
          Pulse Brief
          <span className={styles.readSub}>full story · every source</span>
        </button>
        <p className={styles.aiNote}>{isArt && showPhoto ? "AI summary · AI art" : "AI summary"} · originals a tap away</p>
      </div>
      {children}
    </div>
  );
}
