import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPoll } from "../endpoints/poll_GET.schema";
import { postPollVote } from "../endpoints/pollVote_POST.schema";
import { deviceId } from "./deviceId";
import { newsDay } from "./newsDay";

/** Today's poll with live results, and a vote mutation. */
export function useDailyPoll() {
  const queryClient = useQueryClient();
  const date = newsDay();
  const poll = useQuery({
    queryKey: ["poll", date],
    queryFn: () => getPoll({ date, deviceId: deviceId() }),
    staleTime: 60 * 1000,
    retry: 1,
  });
  const vote = useMutation({
    mutationFn: (optionIndex: number) => postPollVote({ date, deviceId: deviceId(), optionIndex }),
    onSuccess: (data) => {
      queryClient.setQueryData(["poll", date], data);
      queryClient.invalidateQueries({ queryKey: ["poll", date] });
    },
  });
  return { date, poll, vote };
}