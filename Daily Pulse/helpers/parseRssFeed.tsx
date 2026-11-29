import { XMLParser } from "fast-xml-parser";
import type { Story } from "../endpoints/news_GET.schema";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
});

type Node = Record<string, unknown>;

const toArray = (value: unknown): unknown[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

const textOf = (value: unknown): string => {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return textOf(value[0]);
  if (typeof value === "object") {
    const node = value as Node;
    if (node["#text"] != null) return String(node["#text"]);
  }
  return "";
};

const attr = (value: unknown, name: string): string => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const v = (value as Node)[`@_${name}`];
    return v == null ? "" : String(v);
  }
  return "";
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–",
  hellip: "…", eacute: "é", egrave: "è", aacute: "á", oacute: "ó", ntilde: "ñ",
};

const decodeEntities = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });

const cleanText = (html: string): string =>
  decodeEntities(
    decodeEntities(html)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();

const truncate = (s: string, max: number): string => {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).trim()}…`;
};

const isHttpUrl = (s: string): boolean => /^https?:\/\//i.test(s);

const firstImgSrc = (html: string): string => {
  const m = decodeEntities(html).match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : "";
};

const looksLikeImage = (node: unknown): boolean => {
  const medium = attr(node, "medium");
  const type = attr(node, "type");
  const url = attr(node, "url");
  if (medium) return medium === "image";
  if (type) return type.startsWith("image");
  return /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url) || url.length > 0;
};

const pickImage = (item: Node, htmlBodies: string[]): string => {
  const candidates: string[] = [];
  const mediaContents = [
    ...toArray(item["media:content"]),
    ...toArray((item["media:group"] as Node | undefined)?.["media:content"]),
  ];
  for (const mc of mediaContents) if (looksLikeImage(mc)) candidates.push(attr(mc, "url"));
  for (const mt of toArray(item["media:thumbnail"])) candidates.push(attr(mt, "url"));
  for (const enc of toArray(item.enclosure)) {
    if (attr(enc, "type").startsWith("image")) candidates.push(attr(enc, "url"));
  }
  candidates.push(attr(item["itunes:image"], "href"));
  for (const body of htmlBodies) candidates.push(firstImgSrc(body));
  const found = candidates.map((c) => c.trim()).find((c) => isHttpUrl(c));
  // BBC feeds ship 240px thumbnails; their image server also serves a sharper 800px copy.
  return found ? found.replace(/(ichef\.bbci\.co\.uk\/ace\/(?:standard|branded_news|branded_sport)\/)240\//, "$1800/") : "";
};

const parseDate = (raw: string): string | null => {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** Parses an RSS 2.0, RSS 1.0 (RDF) or Atom feed into stories. */
export function parseRssFeed(xml: string, source: string): Story[] {
  const doc = parser.parse(xml) as Node;
  const rss = doc.rss as Node | undefined;
  const rdf = doc["rdf:RDF"] as Node | undefined;
  const atom = doc.feed as Node | undefined;

  const stories: Story[] = [];

  if (rss || rdf) {
    const items = rss
      ? toArray((rss.channel as Node | undefined)?.item)
      : toArray(rdf?.item);
    for (const raw of items) {
      const item = raw as Node;
      const title = cleanText(textOf(item.title));
      let link = textOf(item.link).trim();
      if (!isHttpUrl(link)) link = textOf(item.guid).trim();
      if (!title || !isHttpUrl(link)) continue;
      const description = textOf(item.description);
      const encoded = textOf(item["content:encoded"]);
      stories.push({
        id: link,
        title,
        link,
        source,
        publishedAt: parseDate(textOf(item.pubDate) || textOf(item["dc:date"])),
        snippet: truncate(cleanText(description || encoded), 220),
        imageUrl: pickImage(item, [encoded, description]) || null,
      });
    }
  } else if (atom) {
    for (const raw of toArray(atom.entry)) {
      const entry = raw as Node;
      const title = cleanText(textOf(entry.title));
      const links = toArray(entry.link);
      const alternate =
        links.find((l) => !attr(l, "rel") || attr(l, "rel") === "alternate") ?? links[0];
      const link = attr(alternate, "href").trim();
      if (!title || !isHttpUrl(link)) continue;
      const summary = textOf(entry.summary);
      const content = textOf(entry.content);
      stories.push({
        id: link,
        title,
        link,
        source,
        publishedAt: parseDate(textOf(entry.published) || textOf(entry.updated)),
        snippet: truncate(cleanText(summary || content), 220),
        imageUrl: pickImage(entry, [content, summary]) || null,
      });
    }
  }

  return stories;
}