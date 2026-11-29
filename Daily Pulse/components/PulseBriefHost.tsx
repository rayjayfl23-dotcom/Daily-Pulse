import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PulseBrief } from "./PulseBrief";
import { BriefContext, type BriefStory, type BriefVia } from "../helpers/BriefContext";
import { usePulseProgress } from "../helpers/usePulseProgress";

/** Lets any screen open the Pulse Brief for a story; renders the one brief sheet for the whole app. */
export function PulseBriefHost({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<BriefStory | null>(null);
  const { record } = usePulseProgress();
  const { pathname } = useLocation();

  // Switching tabs closes the brief.
  useEffect(() => {
    setCurrent(null);
  }, [pathname]);

  const open = useCallback(
    (story: BriefStory, via: BriefVia = "read") => {
      record(via);
      setCurrent(story);
    },
    [record],
  );

  const value = useMemo(() => ({ open, current }), [open, current]);

  return (
    <BriefContext.Provider value={value}>
      {children}
      <PulseBrief story={current} onClose={() => setCurrent(null)} />
    </BriefContext.Provider>
  );
}
