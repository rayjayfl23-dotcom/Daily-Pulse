import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Sparkles, Share2 } from "lucide-react";
import { StoryFace } from "./StoryFace";
import { ReactionButton } from "./ReactionButton";
import { Spinner } from "./Spinner";
import { STORY_ORDER } from "./StoryCircles";
import { sectionMeta } from "../helpers/sectionMeta";
import { prepareStoryShare } from "../helpers/prepareStoryShare";
import { useCards } from "../helpers/useCards";
import { useReactions } from "../helpers/useReactions";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { usePulseBrief } from "../helpers/BriefContext";
import type { CategoryId } from "../endpoints/news_GET.schema";
import type { StoryCard } from "../endpoints/cards_GET.schema";
import styles from "./StoryViewer.module.css";

const SLIDE_MS = 7000;

/**
 * Full-screen, auto-advancing story reels: tap right/left to skip, hold to pause (the chrome fades away),
 * drag down to close; rolls into the next section.
 */
export function StoryViewer({
  startCategory,
  onClose,
  onExplain,
  paused: externalPause = false,
}: {
  startCategory: CategoryId;
  onClose: () => void;
  onExplain: (card: StoryCard) => void;
  paused?: boolean;
}) {
  const [category, setCategory] = useState<CategoryId>(startCategory);
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [dragY, setDragY] = useState(0);
  const pressAt = useRef(0);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const { data, error } = useCards(category);
  const cards = data?.cards ?? [];
  const reactions = useReactions(cards.map((c) => c.key));
  const { record } = usePulseProgress();
  const brief = usePulseBrief();
  const [now] = useState(() => Date.now());
  const paused = held || externalPause;

  // Holding for a moment hides the bars and buttons so the story fills the screen.
  useEffect(() => {
    if (!held) {
      setChromeHidden(false);
      return;
    }
    const id = window.setTimeout(() => setChromeHidden(true), 260);
    return () => window.clearTimeout(id);
  }, [held]);

  useEffect(() => {
    record("story", { section: category });
    record("section", { section: category });
  }, [category, record]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const nextSection = useCallback(() => {
    const i = STORY_ORDER.indexOf(category);
    if (i >= 0 && i < STORY_ORDER.length - 1) {
      setCategory(STORY_ORDER[i + 1]);
      setIndex(0);
    } else {
      onClose();
    }
  }, [category, onClose]);

  const next = useCallback(() => {
    if (index < cards.length - 1) setIndex((i) => i + 1);
    else nextSection();
  }, [index, cards.length, nextSection]);

  const prev = useCallback(() => {
    if (index > 0) setIndex((i) => i - 1);
    else {
      const i = STORY_ORDER.indexOf(category);
      if (i > 0) {
        setCategory(STORY_ORDER[i - 1]);
        setIndex(0);
      }
    }
  }, [index, category]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  // A section that failed or came back empty skips ahead after a moment.
  useEffect(() => {
    if (!error && !(data && cards.length === 0)) return;
    const id = window.setTimeout(nextSection, 1200);
    return () => window.clearTimeout(id);
  }, [error, data, cards.length, nextSection]);

  const card = cards[Math.min(index, cards.length - 1)];
  const { short, Icon } = sectionMeta[category];

  const share = async () => {
    if (!card) return;
    const url = prepareStoryShare(card.link, card.category);
    try {
      if (typeof navigator.share === "function") await navigator.share({ title: card.title, url });
      else await navigator.clipboard.writeText(url);
    } catch {
      // closed or blocked
    }
  };

  return createPortal(
    <div
      className={styles.viewer}
      role="dialog"
      aria-modal="true"
      aria-label={`${short} stories`}
      style={dragY ? { background: `rgba(0, 0, 0, ${Math.max(0.25, 1 - dragY / 420)})` } : undefined}
    >
      <div
        className={`${styles.frame} ${chromeHidden ? styles.chromeHidden : ""} ${dragY ? styles.dragging : ""}`}
        style={dragY ? { transform: `translateY(${dragY}px) scale(${1 - Math.min(dragY, 400) / 1600})` } : undefined}
      >
        <div className={styles.bars}>
          {(cards.length ? cards : [null]).map((c, i) => (
            <span key={c?.key ?? i} className={styles.bar}>
              <span
                key={`${category}-${index}`}
                className={`${styles.fill} ${i < index ? styles.done : ""} ${i === index && card ? styles.running : ""}`}
                style={i === index ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" } : undefined}
                onAnimationEnd={i === index ? next : undefined}
              />
            </span>
          ))}
        </div>
        <div className={styles.header}>
          <span className={styles.who}>
            <span className={styles.avatar}>
              <Icon size={15} aria-hidden />
            </span>
            <span className={styles.whoText}>
              <span className={styles.whoName}>{short}</span>
              <span className={styles.whoSub}>Pulse AI stories</span>
            </span>
          </span>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close stories">
            <X size={22} />
          </button>
        </div>

        {!card ? (
          <div className={styles.loading}>
            {error ? <p>Skipping to the next section…</p> : <Spinner />}
          </div>
        ) : (
          <>
            <StoryFace
              key={card.key}
              card={card}
              now={now}
              variant="story"
              onRead={() =>
                brief.open(
                  {
                    url: card.link,
                    title: card.title,
                    source: card.source,
                    snippet: card.snippet,
                    imageUrl: card.imageUrl,
                    publishedAt: card.publishedAt,
                  },
                  "read",
                )
              }
            />
            <div
              className={styles.tapZones}
              onPointerDown={(e) => {
                pressAt.current = Date.now();
                drag.current = { x: e.clientX, y: e.clientY, moved: false };
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setHeld(true);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                const dy = e.clientY - d.y;
                if (!d.moved && dy > 10 && dy > Math.abs(e.clientX - d.x)) d.moved = true;
                if (d.moved) setDragY(Math.max(0, dy));
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = null;
                setHeld(false);
                if (d?.moved) {
                  if (e.clientY - d.y > 110) onClose();
                  else setDragY(0);
                  return;
                }
                if (Date.now() - pressAt.current > 280) return; // a hold just paused
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                if (e.clientX - rect.left < rect.width / 3) prev();
                else next();
              }}
              onPointerCancel={() => {
                drag.current = null;
                setHeld(false);
                setDragY(0);
              }}
            />
            <div className={styles.actions}>
              <ReactionButton
                storyKey={card.key}
                counts={reactions.countsFor(card.key)}
                mine={reactions.mine[card.key] ?? null}
                onReact={reactions.react}
                variant="inline"
                className={styles.reaction}
              />
              <button type="button" className={styles.action} onClick={() => onExplain(card)}>
                <Sparkles size={15} aria-hidden /> AI Brief
              </button>
              <button type="button" className={styles.iconAction} onClick={share} aria-label="Share story">
                <Share2 size={17} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}