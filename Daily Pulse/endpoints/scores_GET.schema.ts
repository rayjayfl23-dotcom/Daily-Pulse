import superjson from "superjson";

export type ScoreTeam = { name: string; score: number | null };

export type ScoreGame = {
  id: string;
  /** Short league label: NFL, NBA, MLB, NHL, EPL, MLS. */
  league: string;
  home: ScoreTeam;
  away: ScoreTeam;
  state: "pre" | "live" | "final";
  /** "Q3 · 5:12", "Half", "Final", "Postponed"; empty before the start (show startsAt). */
  status: string;
  startsAt: string | null;
};

export type OutputType = {
  /** False until a scores key is connected: the app hides the scores strip. */
  configured: boolean;
  games: ScoreGame[];
  updatedAt: string;
};

export const getScores = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/scores`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};