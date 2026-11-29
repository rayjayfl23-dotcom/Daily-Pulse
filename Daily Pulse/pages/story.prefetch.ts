import type { PagePrefetchFn } from "@floot/prefetch";
import { lookupSharedStory } from "../helpers/lookupSharedStory";

/** Crawlers (iMessage, WhatsApp, Slack, X) get the story in the HTML and its preview card (story.ogImage.tsx). */
export const prefetch: PagePrefetchFn = async ({ url, qc }) => {
  const params = new URL(url).searchParams;
  const k = params.get("k") ?? "";
  const s = params.get("s") ?? "";
  try {
    const data = await qc.fetchQuery({
      queryKey: ["sharedStory", k, s],
      queryFn: async () => ({ story: await lookupSharedStory(k, s) }),
    });
    if (!data.story) return { statusCode: 404, maxAge: 300 };
    return { maxAge: 86400 };
  } catch {
    return { maxAge: 60 };
  }
};