import { createContext } from "react";
import type { useReactions } from "./useReactions";

/** Reaction counts + this device's reactions for the stories in the list being shown (null = reactions off). */
export const ReactionsContext = createContext<ReturnType<typeof useReactions> | null>(null);