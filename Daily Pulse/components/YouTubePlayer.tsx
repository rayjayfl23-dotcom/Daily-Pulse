import { useCallback, useEffect, useMemo, useRef } from "react";
import { youtubeEmbed } from "../helpers/youtubeEmbed";
import styles from "./YouTubePlayer.module.css";

type Props = {
  videoId: string;
  title: string;
  autoplay?: boolean;
  /** Controlled: toggling it mutes or unmutes the running player without reloading it. */
  muted?: boolean;
  loop?: boolean;
  /** Called once the video starts playing. */
  onPlaying?: () => void;
  className?: string;
};

type PlayerMessage = { event?: string; info?: unknown };

/**
 * YouTube's own embedded player (privacy-enhanced mode), with nothing drawn over it.
 * Talks to it through the IFrame API's postMessage protocol for mute/unmute and play state.
 */
export function YouTubePlayer({ videoId, title, autoplay = false, muted = false, loop = false, onPlaying, className }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const onPlayingRef = useRef(onPlaying);
  onPlayingRef.current = onPlaying;
  // The first mute state is baked into the URL; later changes go through postMessage so the video never restarts.
  const initialMuted = useRef(muted);
  const src = useMemo(
    () => youtubeEmbed.url(videoId, { autoplay, mute: initialMuted.current, loop }),
    [videoId, autoplay, loop],
  );
  const target = youtubeEmbed.target();

  const send = useCallback(
    (func: string) => {
      ref.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), target);
    },
    [target],
  );

  useEffect(() => {
    ready.current = false;
    let playingSent = false;
    const iframe = ref.current;
    if (!iframe) return;

    // The IFrame API handshake: keep saying "listening" until the player answers.
    let tries = 0;
    const timer = window.setInterval(() => {
      if (ready.current || ++tries > 40) {
        window.clearInterval(timer);
        return;
      }
      iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: videoId, channel: "widget" }), target);
    }, 250);

    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow) return;
      let data: PlayerMessage;
      try {
        data = (typeof e.data === "string" ? JSON.parse(e.data) : e.data) as PlayerMessage;
      } catch {
        return;
      }
      if (!data || typeof data !== "object") return;
      if (data.event === "onReady" || data.event === "initialDelivery" || data.event === "alreadyInitialized") {
        if (!ready.current) {
          ready.current = true;
          send(mutedRef.current ? "mute" : "unMute");
        }
      }
      const state =
        data.event === "onStateChange"
          ? data.info
          : data.event === "infoDelivery" && data.info && typeof data.info === "object"
            ? (data.info as { playerState?: number }).playerState
            : undefined;
      if (state === 1 && !playingSent) {
        playingSent = true;
        onPlayingRef.current?.();
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("message", onMessage);
    };
  }, [src, target, videoId, send]);

  useEffect(() => {
    if (ready.current) send(muted ? "mute" : "unMute");
  }, [muted, send]);

  return (
    <iframe
      ref={ref}
      className={`${styles.player} ${className ?? ""}`}
      src={src}
      title={title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
