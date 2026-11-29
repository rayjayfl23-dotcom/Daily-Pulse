import { Capacitor } from "@capacitor/core";

/** Daily Pulse's published site. The iPhone app loads the YouTube player through it (see endpoints/watchPlayer_GET). */
const APP_ORIGIN = "https://raysworld.floot.app";
const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

type Options = { autoplay?: boolean; mute?: boolean; loop?: boolean };

/**
 * Where YouTube's embedded player (privacy-enhanced mode) is loaded from.
 * - On the web: YouTube's embed URL directly; the page's own https address is the Referer YouTube checks.
 * - In the iPhone app: /_api/watchPlayer on the app's site, which holds the player, because pages
 *   served from capacitor://localhost send no Referer and YouTube would refuse to play (error 153).
 * `target` is the origin to postMessage IFrame API commands (mute, unMute) to.
 */
export const youtubeEmbed = {
  url(videoId: string, { autoplay = false, mute = false, loop = false }: Options = {}): string {
    const flags = { autoplay: autoplay ? "1" : "0", mute: mute ? "1" : "0" };
    if (isNativeApp()) {
      return `${APP_ORIGIN}/_api/watchPlayer?${new URLSearchParams({ v: videoId, ...flags, loop: loop ? "1" : "0" })}`;
    }
    const params = new URLSearchParams({
      ...flags,
      playsinline: "1",
      rel: "0",
      enablejsapi: "1",
      origin: window.location.origin,
    });
    if (loop) {
      params.set("loop", "1");
      params.set("playlist", videoId);
    }
    return `${PLAYER_ORIGIN}/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
  },
  target(): string {
    return isNativeApp() ? APP_ORIGIN : PLAYER_ORIGIN;
  },
  /** The iPhone app lets videos start with sound; browsers only autoplay muted. */
  soundByDefault(): boolean {
    return isNativeApp();
  },
};
