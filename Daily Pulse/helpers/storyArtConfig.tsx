/**
 * AI story art (original pictures for story cards, made with Floot's image model).
 * OFF until the paid launch: while off, nothing is generated and cards keep their publisher photos.
 * To switch on: set enabled to true and publish. New cards then get art in the background
 * (about 1–2¢ each in Floot credits), capped per day; a card shows its photo until its art is ready.
 */
export const storyArtConfig = {
  enabled: false,
  /** Most pictures made per day (UTC), across all sections. */
  dailyCap: 200,
  model: "gpt-image-2.5-flare" as const,
  quality: "medium" as const,
};