const UA = "Mozilla/5.0 (compatible; DailyPulse/2.0; +AI news reader)";
const MAX_BYTES = 1_500_000;
const MAX_CHARS = 9000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…" };

const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });

/** Only public web hosts: no IP literals, localhost or internal names (keeps the server from being used to probe private networks). */
function isPublicHttpUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.port && url.port !== "80" && url.port !== "443") return null;
  if (url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".")) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":") || host.startsWith("[")) return null;
  if (/(^|\.)(localhost|local|internal|intranet|home|lan|corp)$/.test(host)) return null;
  return url;
}

/** Server-side: the readable paragraph text of a public news article, or null when it can't be read (paywall, timeout, not HTML). */
export async function fetchArticleText(
  rawUrl: string,
  options: { timeoutMs?: number; maxChars?: number } = {},
): Promise<string | null> {
  const first = isPublicHttpUrl(rawUrl);
  if (!first) return null;
  let url: URL = first;
  const maxChars = options.maxChars ?? MAX_CHARS;
  // One deadline for the whole read (redirects + body), so a slow site can't hold the request.
  const signal = AbortSignal.timeout(options.timeoutMs ?? 6000);

  try {
    let response: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      response = await fetch(url.toString(), {
        redirect: "manual",
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" },
        signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const next: string | null = response.headers.get("location");
        const nextUrl: URL | null = next ? isPublicHttpUrl(new URL(next, url).toString()) : null;
        if (!nextUrl) return null;
        url = nextUrl;
        continue;
      }
      break;
    }
    if (!response || !response.ok) return null;
    const type = response.headers.get("content-type") ?? "";
    if (!type.includes("html")) return null;

    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
    }
    reader.cancel().catch(() => {});
    const html = new TextDecoder().decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));

    const body = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<(nav|header|footer|aside|form|figure|noscript)[\s\S]*?<\/\1>/gi, " ");

    const paragraphs: string[] = [];
    let total = 0;
    for (const match of body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
      const text = decode(match[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
      if (text.length < 60) continue;
      if (/cookie|subscribe|newsletter|all rights reserved|sign up/i.test(text) && text.length < 200) continue;
      paragraphs.push(text);
      total += text.length;
      if (total > maxChars) break;
    }
    const text = paragraphs.join("\n\n").slice(0, maxChars);
    return text.length >= 400 ? text : null;
  } catch {
    return null;
  }
}