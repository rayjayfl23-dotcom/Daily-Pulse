import { createContext, useContext } from "react";
import { openExternal } from "./openExternal";

export type BriefStory = {
  url: string;
  title: string;
  source: string;
  snippet: string;
  imageUrl?: string | null;
  publishedAt?: string | null;
};

/** "read": the reader tapped a story; "explain": they tapped the AI button. Each earns its own XP. */
export type BriefVia = "read" | "explain";

type BriefContextValue = {
  open: (story: BriefStory, via?: BriefVia) => void;
  current: BriefStory | null;
};

export const BriefContext = createContext<BriefContextValue | null>(null);

const FALLBACK: BriefContextValue = {
  open: (story) => void openExternal(story.url),
  current: null,
};

/** Opens the Pulse Brief for a story. Outside the app frame it falls back to the publisher's page. */
export function usePulseBrief(): BriefContextValue {
  return useContext(BriefContext) ?? FALLBACK;
}

/**
 * onClick factory for an <a href={story.url}>: a plain tap opens the Pulse Brief;
 * Cmd/Ctrl/Shift/middle-click still opens the publisher in a new tab on the web.
 */
export function useBriefLinkClick() {
  const { open } = usePulseBrief();
  return (story: BriefStory, via: BriefVia = "read") =>
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      open(story, via);
    };
}
