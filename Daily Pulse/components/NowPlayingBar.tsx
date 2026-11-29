import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useSpeech } from "../helpers/useSpeech";
import { usePulseBrief } from "../helpers/BriefContext";
import styles from "./NowPlayingBar.module.css";

/**
 * While Pulse reads something aloud, a slim bar above the tab bar: what's playing, its progress, speed and stop.
 * Reading carries on while you browse. Hidden while a Pulse Brief is open (the sheet has its own button);
 * stopped on Swipe and Watch, which have their own sound.
 */
export function NowPlayingBar() {
  const speech = useSpeech();
  const { current } = usePulseBrief();
  const { pathname } = useLocation();
  const onFeed = pathname.startsWith("/swipe") || pathname.startsWith("/watch");
  const { stop } = speech;

  useEffect(() => {
    if (onFeed) stop();
  }, [onFeed, stop]);

  if (!speech.id || onFeed || current) return null;

  return (
    <div className={styles.bar} role="region" aria-label="Now playing">
      <span className={styles.bars} aria-hidden>
        <span />
        <span />
        <span />
      </span>
      <span className={styles.text}>
        <span className={styles.label}>Pulse is reading</span>
        <span className={styles.title}>{speech.title}</span>
      </span>
      <button type="button" className={styles.rate} onClick={speech.cycleRate} aria-label={`Reading speed ${speech.rate} times`}>
        {speech.rate}×
      </button>
      <button type="button" className={styles.stop} onClick={stop} aria-label="Stop reading">
        <X size={16} />
      </button>
      <span className={styles.progress} style={{ transform: `scaleX(${Math.max(0.03, speech.progress)})` }} aria-hidden />
    </div>
  );
}