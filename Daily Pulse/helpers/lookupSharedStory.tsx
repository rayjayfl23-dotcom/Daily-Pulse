import { db } from "./db";
import { fetchCategoryNews } from "./fetchCategoryNews";
import { newsCategories } from "./newsCategories";
import { storyKey } from "./storyKey";
import type { CategoryId, Story } from "../endpoints/news_GET.schema";
import type { SharedStory } from "../endpoints/sharedStory_GET.schema";

const KEY_PATTERN = /^[0-9a-z]{14}$/;

/**
 * Server-side: the story behind a shared Daily Pulse link (/story?k=<storyKey>&s=<section>). A saved story comes from
 * the database; otherwise the section's own feeds are read and the match is saved, so the link keeps working after the
 * story leaves the feed. Text is never taken from the link itself. `known` skips the feed read when the caller has the story.
 */
export async function lookupSharedStory(k: string, s: string, known?: Story): Promise<SharedStory | null> {
  if (!KEY_PATTERN.test(k)) return null;
  const section = newsCategories.find((c) => c.id === s);
  if (!section) return null;
  const labelOf = (id: string) => newsCategories.find((c) => c.id === id)?.label ?? section.label;

  const row = await db.selectFrom("sharedStories").selectAll().where("storyKey", "=", k).executeTakeFirst();
  if (row) {
    return {
      key: row.storyKey,
      category: row.category as CategoryId,
      sectionLabel: labelOf(row.category),
      title: row.title,
      link: row.link,
      source: row.source,
      snippet: row.snippet,
      imageUrl: row.imageUrl,
      publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    };
  }

  let story = known && storyKey(known.link) === k ? known : undefined;
  if (!story) story = (await fetchCategoryNews(section.id)).stories.find((st) => storyKey(st.link) === k);
  if (!story) return null;

  const time = story.publishedAt ? Date.parse(story.publishedAt) : NaN;
  const publishedAt = Number.isFinite(time) ? new Date(time) : null;
  const shared: SharedStory = {
    key: k,
    category: section.id,
    sectionLabel: section.label,
    title: story.title.slice(0, 400),
    link: story.link,
    source: story.source.slice(0, 120),
    snippet: story.snippet.slice(0, 600),
    imageUrl: story.imageUrl,
    publishedAt: publishedAt ? publishedAt.toISOString() : null,
  };
  try {
    await db
      .insertInto("sharedStories")
      .values({
        storyKey: k,
        category: shared.category,
        title: shared.title,
        link: shared.link,
        source: shared.source,
        snippet: shared.snippet,
        imageUrl: shared.imageUrl,
        publishedAt,
      })
      .onConflict((oc) => oc.column("storyKey").doNothing())
      .execute();
  } catch (error) {
    console.error("Saving shared story failed", error instanceof Error ? error.message : error);
  }
  return shared;
}