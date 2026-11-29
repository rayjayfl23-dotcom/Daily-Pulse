import { z } from "zod";

const flag = z.enum(["0", "1"]).default("0");

/**
 * The query of /_api/watchPlayer, a tiny HTML page that holds YouTube's embedded player.
 * The iPhone app opens it in an iframe (helpers/youtubeEmbed builds the URL); it is not
 * fetched as JSON, so there is no fetch helper here.
 */
export const schema = z.object({
  v: z.string().regex(/^[\w-]{11}$/),
  autoplay: flag,
  mute: flag,
  loop: flag,
});

export type InputType = z.infer<typeof schema>;

/** The endpoint answers with an HTML document, never JSON. */
export type OutputType = string;
