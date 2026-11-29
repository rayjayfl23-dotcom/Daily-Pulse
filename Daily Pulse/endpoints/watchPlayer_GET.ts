import { schema } from "./watchPlayer_GET.schema";

// floot:external — opened by the iPhone app inside an iframe (helpers/youtubeEmbed), not fetched by a page.

/*
 * Why this page exists: YouTube's embedded player must be able to tell which app is playing a
 * video, from the HTTP Referer of the request that loads it. The iPhone app runs its pages from
 * capacitor://localhost, which sends no usable Referer, so YouTube refuses to play (error 153).
 * The app therefore loads this page from the app's own https domain, and this page loads
 * YouTube's player, so every request carries Daily Pulse's real domain as its Referer.
 * The page adds nothing over the player: no overlays, no ads changes, YouTube's own controls.
 * Its script only relays IFrame API messages (mute, unMute, player state) between the app and
 * the player, so the app's sound button keeps working.
 */

const PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const relay = `(function(){
  var f = document.getElementById("p");
  window.addEventListener("message", function (e) {
    if (!f || !f.contentWindow) return;
    if (e.source === f.contentWindow) {
      if (window.parent !== window) window.parent.postMessage(e.data, "*");
    } else if (e.source === window.parent) {
      f.contentWindow.postMessage(e.data, "${PLAYER_ORIGIN}");
    }
  });
})();`;

export async function handle(request: Request) {
  const url = new URL(request.url);
  const parsed = schema.safeParse({
    v: url.searchParams.get("v") ?? "",
    autoplay: url.searchParams.get("autoplay") ?? undefined,
    mute: url.searchParams.get("mute") ?? undefined,
    loop: url.searchParams.get("loop") ?? undefined,
  });
  if (!parsed.success) {
    return new Response("Unknown video.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const { v, autoplay, mute, loop } = parsed.data;

  const params = new URLSearchParams({
    autoplay,
    mute,
    playsinline: "1",
    rel: "0",
    enablejsapi: "1",
    origin: url.origin,
  });
  if (loop === "1") {
    params.set("loop", "1");
    params.set("playlist", v);
  }
  const src = `${PLAYER_ORIGIN}/embed/${v}?${params.toString()}`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>Daily Pulse video</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style>
</head>
<body>
<iframe id="p" src="${escapeAttr(src)}" title="YouTube video player" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
<script>${relay}</script>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Content-Security-Policy": [
        "default-src 'none'",
        `frame-src ${PLAYER_ORIGIN} https://www.youtube.com`,
        "style-src 'unsafe-inline'",
        "script-src 'unsafe-inline'",
        "base-uri 'none'",
        "form-action 'none'",
        // Only Daily Pulse itself may show this page: its iPhone and Android builds, its site and the Floot preview.
        "frame-ancestors 'self' capacitor://localhost https://localhost https://*.floot.app https://floot.com",
      ].join("; "),
      // Same page for everyone who asks for this video.
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
