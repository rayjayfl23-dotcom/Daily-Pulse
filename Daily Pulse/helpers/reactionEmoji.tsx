import type { ReactionType } from "./schema";

/** The five reactions, in display order, with their emoji and label. */
export const reactionEmoji: { type: ReactionType; emoji: string; label: string }[] = [
  { type: "fire", emoji: "🔥", label: "Hot" },
  { type: "wow", emoji: "😮", label: "Wow" },
  { type: "insightful", emoji: "💡", label: "Insightful" },
  { type: "sad", emoji: "😢", label: "Sad" },
  { type: "angry", emoji: "😡", label: "Angry" },
];