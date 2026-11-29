/**
 * Publishers that put most of their articles behind a subscription or a hard
 * metered paywall. Stories from these sites are left out of every feed, search,
 * topic and Ask Pulse source list, so a tap never lands on a "subscribe to read" wall.
 * Match is on the registrable domain, so subdomains (cooking.nytimes.com) are covered too.
 */
const PAYWALLED_DOMAINS = [
  // National & business papers
  "nytimes.com",
  "wsj.com",
  "washingtonpost.com",
  "ft.com",
  "bloomberg.com",
  "economist.com",
  "barrons.com",
  "marketwatch.com",
  "investors.com",
  "businessinsider.com",
  "insider.com",
  "fortune.com",
  "forbes.com",
  "theinformation.com",
  "seekingalpha.com",
  "hbr.org",
  "theathletic.com",
  "latimes.com",
  "bostonglobe.com",
  "chicagotribune.com",
  "sfchronicle.com",
  "seattletimes.com",
  "inquirer.com",
  "startribune.com",
  "denverpost.com",
  "miamiherald.com",
  "sun-sentinel.com",
  "palmbeachpost.com",
  "tampabay.com",
  "orlandosentinel.com",
  "newsday.com",
  "dallasnews.com",
  "houstonchronicle.com",
  // Magazines
  "theatlantic.com",
  "newyorker.com",
  "wired.com",
  "technologyreview.com",
  "vanityfair.com",
  "vogue.com",
  "gq.com",
  "cntraveler.com",
  "bonappetit.com",
  "epicurious.com",
  "foreignpolicy.com",
  "foreignaffairs.com",
  "harpers.org",
  "newrepublic.com",
  "nationalreview.com",
  "thetimes.com",
  "thetimes.co.uk",
  "telegraph.co.uk",
  "spectator.co.uk",
  "theverge.com",
  "skift.com",
  "puck.news",
  "statnews.com",
  "science.org",
  "nature.com",
  "scmp.com",
  "nikkei.com",
  "japantimes.co.jp",
  "haaretz.com",
  "lemonde.fr",
  "theglobeandmail.com",
  "afr.com",
  "smh.com.au",
  "theaustralian.com.au",
];

const PAYWALL_RE = new RegExp(
  `(^|\\.)(${PAYWALLED_DOMAINS.map((d) => d.replace(/[.\-]/g, "\\$&")).join("|")})$`,
  "i",
);

/** True when the host belongs to a publisher on the paywall list. */
export function isPaywalledHost(host: string): boolean {
  return PAYWALL_RE.test(host.toLowerCase().replace(/\.$/, ""));
}

/** True when the URL points at a publisher on the paywall list (false for unparseable URLs). */
export function isPaywalledUrl(url: string): boolean {
  try {
    return isPaywalledHost(new URL(url).hostname);
  } catch {
    return false;
  }
}
