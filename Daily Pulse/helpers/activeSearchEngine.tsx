import { db } from "./db";
import { searchEngines, type SearchEngine } from "../endpoints/searchLab_GET.schema";

// Each warm server re-reads the setting at most once a minute.
let cached: { at: number; engine: SearchEngine } | null = null;

/**
 * The news search engine the whole app uses (set from the preview's Search lab, stored in app_settings,
 * shared by the preview and the published app). TinyFish unless set; pass fresh to skip the 1-minute cache.
 */
export async function activeSearchEngine(fresh = false): Promise<SearchEngine> {
  if (!fresh && cached && Date.now() - cached.at < 60_000) return cached.engine;
  let engine: SearchEngine = "tinyfish";
  try {
    const row = await db.selectFrom("appSettings").select("value").where("key", "=", "searchEngine").executeTakeFirst();
    if (row && (searchEngines as readonly string[]).includes(row.value)) engine = row.value as SearchEngine;
  } catch (error) {
    console.error("Search engine setting unreadable, using TinyFish", error instanceof Error ? error.message : error);
  }
  cached = { at: Date.now(), engine };
  return engine;
}