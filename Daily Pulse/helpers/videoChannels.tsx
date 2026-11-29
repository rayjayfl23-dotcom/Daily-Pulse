import type { CategoryId } from "../endpoints/news_GET.schema";

export type VideoChannel = { name: string; id: string };

type VideoSection = {
  /** Only videos newer than this make the section: news stays fresh, evergreen sections reach back further. */
  maxAgeDays: number;
  channels: VideoChannel[];
};

/**
 * The publisher YouTube channels behind the Watch tab, per section. Each channel's public
 * feeds are free to read with no API key and no quota: Shorts at playlist UUSH + id without
 * "UC", full-length videos at UULF + id without "UC". Every channel here was checked on
 * Nov 27, 2026 to have both feeds live. Videos always play in YouTube's own embedded player.
 * Politics mixes outlets from across the spectrum on purpose; keep that balance when editing.
 */
export const videoChannels: Record<CategoryId, VideoSection> = {
  top: {
    maxAgeDays: 3,
    channels: [
      { name: "ABC News", id: "UCBi2mrWuNuyYy4gbM6fU18Q" },
      { name: "CBS News", id: "UC8p1vwvWtl6T73JiExfWs1g" },
      { name: "NBC News", id: "UCeY0bbntWzzVIaj2z3QigXg" },
      { name: "BBC News", id: "UC16niRr50-MSBwiO3YDb3RA" },
      { name: "PBS NewsHour", id: "UC6ZFN9Tx6xh-skXCuRHCDpQ" },
      { name: "Associated Press", id: "UC52X5wxOL_s5yw0dQk7NtgA" },
      { name: "Reuters", id: "UChqUTb7kYRX8-EiaN3XFrSQ" },
    ],
  },
  ai: {
    maxAgeDays: 21,
    channels: [
      { name: "OpenAI", id: "UCXZCJLdBC09xxGZ6gcdrc6A" },
      { name: "NVIDIA", id: "UCHuiy8bXnmK5nisYHUd1J5g" },
      { name: "Bloomberg Tech", id: "UCrM7B7SL_g1edFOnmj-SDKg" },
      { name: "Google DeepMind", id: "UCP7jMXSY2xbc3KCAE0MHQ-A" },
      { name: "The AI Daily Brief", id: "UCKelCK4ZaO6HeEI1KQjqzWA" },
      { name: "Matthew Berman", id: "UCawZsQWqfGSbCI5yjkdVkTA" },
      { name: "Matt Wolfe", id: "UChpleBmo18P08aKCIgti38g" },
      { name: "Two Minute Papers", id: "UCbfYPyITQ-7l4upoX8nvctg" },
    ],
  },
  tech: {
    maxAgeDays: 14,
    channels: [
      { name: "The Verge", id: "UCddiUEpeqJcYeBxX1IVBKvQ" },
      { name: "Marques Brownlee", id: "UCBJycsmduvYEL83R_U4JriQ" },
      { name: "Linus Tech Tips", id: "UCXuqSBlHAE6Xw-yeJA0Tunw" },
      { name: "Unbox Therapy", id: "UCsTcErHg8oDvUnTzoqsYeNw" },
      { name: "9to5Mac", id: "UChjRM_qQAaOAiLNbOGbYcRA" },
      { name: "MacRumors", id: "UCaFGDBmGK_jw66u3av2Ysjw" },
      { name: "AppleInsider", id: "UCUUNkL6Wke6i0P6funa7wdQ" },
      { name: "Engadget", id: "UC-6OW5aJYBFM33zXQlBKPNA" },
      { name: "iJustine", id: "UCey_c7U86mJGz1VJWH5CYPA" },
    ],
  },
  sports: {
    maxAgeDays: 3,
    channels: [
      { name: "ESPN", id: "UCiWLfSweyRNmLpgEHekhoAg" },
      { name: "NFL", id: "UCDVYQ4Zhbm3S2dlz7P1GBDg" },
      { name: "NBA", id: "UCWJ2lWNubArHWmf3FIHbfcQ" },
      { name: "House of Highlights", id: "UCqQo7ewe87aYAe7ub5UqXMw" },
      { name: "Bleacher Report", id: "UC9-OpMMVoNP5o10_Iyq7Ndw" },
      { name: "CBS Sports", id: "UCja8sZ2T4ylIqjggA1Zuukg" },
    ],
  },
  economy: {
    maxAgeDays: 5,
    channels: [
      { name: "CNBC", id: "UCvJJ_dzjViJCoLf5uKUTwoA" },
      { name: "Bloomberg Television", id: "UCIALMKvObZNtJ6AmdCLP7Lg" },
      { name: "Yahoo Finance", id: "UCEAZeUIeJs0IjQiqTCdVSIg" },
      { name: "WSJ News", id: "UCMliswJ7oukCeW35GSayhRA" },
      { name: "Business Insider", id: "UCcyq283he07B7_KUX07mmtA" },
    ],
  },
  markets: {
    maxAgeDays: 3,
    channels: [
      { name: "CNBC Television", id: "UCrp_UI8XtuYfpiqluWLD7Lw" },
      { name: "Yahoo Finance", id: "UCEAZeUIeJs0IjQiqTCdVSIg" },
      { name: "Fox Business", id: "UCCXoCcu9Rp7NPbTzIvogpZg" },
      { name: "Bloomberg Television", id: "UCIALMKvObZNtJ6AmdCLP7Lg" },
    ],
  },
  politics: {
    maxAgeDays: 3,
    channels: [
      { name: "PBS NewsHour", id: "UC6ZFN9Tx6xh-skXCuRHCDpQ" },
      { name: "C-SPAN", id: "UCb--64Gl51jIEVE-GLDAVTg" },
      { name: "NBC News", id: "UCeY0bbntWzzVIaj2z3QigXg" },
      { name: "Fox News", id: "UCXIJgqnII2ZOINSWNOGFThA" },
      { name: "The Hill", id: "UCPWXiRWZ29zrxPFIQT7eHSA" },
      { name: "POLITICO", id: "UCgjtvMmHXbutALaw9XzRkAg" },
    ],
  },
  travel: {
    maxAgeDays: 45,
    channels: [
      { name: "National Geographic", id: "UCpVm7bg6pXKo1Pr6k5kxG9A" },
      { name: "Lonely Planet", id: "UCPsil91i8gN0XLIbwl3vqsw" },
      { name: "Wolters World", id: "UCFr3sz2t3bDp6Cux08B93KQ" },
      { name: "Drew Binsky", id: "UC0Ize0RLIbGdH5x4wI45G-A" },
      { name: "Mark Wiens", id: "UCyEd6QBSgat5kkC6svyjudA" },
      { name: "Kara and Nate", id: "UC4ijq8Cg-8zQKx8OH12dUSw" },
    ],
  },
  food: {
    maxAgeDays: 30,
    channels: [
      { name: "Food Network", id: "UC8Y-jrV8oR3s2Ix4viDkZtA" },
      { name: "Tasty", id: "UCJFp8uSYCjXOMnkUyb3CQ3Q" },
      { name: "Bon Appétit", id: "UCbpMy0Fg74eXXkvxJrtEn3w" },
      { name: "NYT Cooking", id: "UC1rIOwTqDuWkFj87HZYRFOg" },
      { name: "Gordon Ramsay", id: "UCIEv3lZ_tNXHzL3ox-_uUGQ" },
      { name: "Joshua Weissman", id: "UChBEbMKI1eCcejTtmI32UEw" },
      { name: "Chef Jean-Pierre", id: "UCLGNeElk4sNgzUrZr0c9krA" },
      { name: "Food Wishes", id: "UCRIZtPl9nb9RiXc9btSTQNw" },
    ],
  },
};
