import { storyKey } from "./storyKey";
import { getSharedStory } from "../endpoints/sharedStory_GET.schema";
import type { CategoryId } from "../endpoints/news_GET.schema";

/** Daily Pulse's published site: shared links always point here, never at the preview or the iPhone app's own origin. */
const APP_ORIGIN = "https://raysworld.floot.app";

/**
 * The link to share for a story from a section feed: its Daily Pulse page (/story), which shows a branded preview
 * card in iMessage, WhatsApp, X and Slack and opens the story with its Pulse Brief. Also saves the story on the
 * server right away (fire-and-forget), so the link keeps working after the story leaves the feed.
 */
export function prepareStoryShare(link: string, category: CategoryId): string {
  const k = storyKey(link);
  getSharedStory({ k, s: category }).catch(() => {});
  return `${APP_ORIGIN}/story?${new URLSearchParams({ k, s: category }).toString()}`;
}