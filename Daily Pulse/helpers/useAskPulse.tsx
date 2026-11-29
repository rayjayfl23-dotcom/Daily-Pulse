import { useMutation } from "@tanstack/react-query";
import { postAsk } from "../endpoints/ask_POST.schema";

/** One question to Pulse AI. Answers aren't cached data, so nothing to invalidate. */
export function useAskPulse() {
  return useMutation({
    mutationFn: (question: string) => postAsk({ question }),
  });
}