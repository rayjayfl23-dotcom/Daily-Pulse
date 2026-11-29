import { Headphones } from "lucide-react";
import { useSpeech } from "../helpers/useSpeech";
import styles from "./ListenButton.module.css";

/** Read-aloud toggle for something the AI wrote (a Pulse Brief, the briefing). Hidden where the device can't speak. */
export function ListenButton({ id, title, text, className }: { id: string; title: string; text: string; className?: string }) {
  const speech = useSpeech();
  if (!speech.supported || !text) return null;
  const playing = speech.id === id;

  return (
    <button
      type="button"
      className={`${styles.button} ${playing ? styles.playing : ""} ${className ?? ""}`}
      onClick={() => speech.toggle(id, title, text)}
      aria-pressed={playing}
      aria-label={playing ? "Stop reading aloud" : `Listen: ${title}`}
    >
      {playing ? (
        <span className={styles.bars} aria-hidden>
          <span />
          <span />
          <span />
        </span>
      ) : (
        <Headphones size={13} aria-hidden />
      )}
      {playing ? "Stop" : "Listen"}
    </button>
  );
}