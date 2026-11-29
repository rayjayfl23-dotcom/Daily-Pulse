import type { CategoryId } from "../endpoints/news_GET.schema";

type FeedSource = { name: string; url: string };

type NewsCategory = {
  id: CategoryId;
  label: string;
  feeds: FeedSource[];
};

/**
 * The sections of the app and the free publisher RSS feeds behind each one.
 * Every feed here is free to read: no subscription or hard paywall. Before
 * adding a feed, check it isn't on the paywall list in helpers/paywallDomains.
 * The backend fetches every feed in a section in parallel.
 */
export const newsCategories: NewsCategory[] = [
  {
    id: "top",
    label: "Top Stories",
    feeds: [
      { name: "NPR", url: "https://feeds.npr.org/1001/rss.xml" },
      { name: "BBC News", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
      { name: "PBS NewsHour", url: "https://www.pbs.org/newshour/feeds/rss/headlines" },
      { name: "ABC News", url: "https://abcnews.go.com/abcnews/topstories" },
      { name: "CBS News", url: "https://www.cbsnews.com/latest/rss/main" },
      { name: "Axios", url: "https://api.axios.com/feed/" },
    ],
  },
  {
    id: "ai",
    label: "AI",
    feeds: [
      { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
      { name: "Ars Technica AI", url: "https://arstechnica.com/ai/feed/" },
      { name: "The Decoder", url: "https://the-decoder.com/feed/" },
      { name: "ZDNET AI", url: "https://www.zdnet.com/topic/artificial-intelligence/rss.xml" },
      { name: "SiliconANGLE AI", url: "https://siliconangle.com/category/ai/feed/" },
      { name: "MIT News AI", url: "https://news.mit.edu/topic/mitartificial-intelligence2-rss.xml" },
    ],
  },
  {
    id: "tech",
    label: "Technology",
    feeds: [
      { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index" },
      { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
      { name: "Engadget", url: "https://www.engadget.com/rss.xml" },
      { name: "9to5Mac", url: "https://9to5mac.com/feed/" },
      { name: "9to5Google", url: "https://9to5google.com/feed/" },
      { name: "NPR Tech", url: "https://feeds.npr.org/1019/rss.xml" },
    ],
  },
  {
    id: "sports",
    label: "Sports",
    feeds: [
      { name: "ESPN", url: "https://www.espn.com/espn/rss/news" },
      { name: "CBS Sports", url: "https://www.cbssports.com/rss/headlines/" },
      { name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
      { name: "Yahoo Sports", url: "https://sports.yahoo.com/rss/" },
      { name: "NPR Sports", url: "https://feeds.npr.org/1055/rss.xml" },
    ],
  },
  {
    id: "economy",
    label: "Economy",
    feeds: [
      { name: "CNBC", url: "https://www.cnbc.com/id/20910258/device/rss/rss.html" },
      { name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
      { name: "PBS Economy", url: "https://www.pbs.org/newshour/feeds/rss/economy" },
      { name: "NPR Business", url: "https://feeds.npr.org/1006/rss.xml" },
      { name: "CBS MoneyWatch", url: "https://www.cbsnews.com/latest/rss/moneywatch" },
      { name: "ABC News Business", url: "https://abcnews.go.com/abcnews/moneyheadlines" },
    ],
  },
  {
    id: "markets",
    label: "Markets",
    feeds: [
      // Stocks
      { name: "CNBC Markets", url: "https://www.cnbc.com/id/15839069/device/rss/rss.html" },
      { name: "CNBC Investing", url: "https://www.cnbc.com/id/15839135/device/rss/rss.html" },
      { name: "Investing.com", url: "https://www.investing.com/rss/news_25.rss" },
      { name: "Benzinga", url: "https://www.benzinga.com/feed" },
      { name: "Fox Business", url: "https://moxie.foxbusiness.com/google-publisher/markets.xml" },
      // Real estate and mortgages
      { name: "CNBC Real Estate", url: "https://www.cnbc.com/id/10000115/device/rss/rss.html" },
      { name: "HousingWire", url: "https://www.housingwire.com/feed/" },
      { name: "Realtor.com", url: "https://www.realtor.com/news/feed/" },
      { name: "Redfin", url: "https://www.redfin.com/news/feed/" },
      { name: "Mortgage News Daily", url: "https://www.mortgagenewsdaily.com/rss/news" },
      // Interest rates
      { name: "Federal Reserve", url: "https://www.federalreserve.gov/feeds/press_monetary.xml" },
    ],
  },
  {
    id: "politics",
    label: "Politics",
    feeds: [
      { name: "NPR Politics", url: "https://feeds.npr.org/1014/rss.xml" },
      { name: "PBS Politics", url: "https://www.pbs.org/newshour/feeds/rss/politics" },
      { name: "Politico", url: "https://rss.politico.com/politics-news.xml" },
      { name: "Fox News", url: "https://moxie.foxnews.com/google-publisher/politics.xml" },
      { name: "The Hill", url: "https://thehill.com/news/feed/" },
      { name: "CBS Politics", url: "https://www.cbsnews.com/latest/rss/politics" },
    ],
  },
  {
    id: "travel",
    label: "Travel",
    feeds: [
      { name: "The Points Guy", url: "https://thepointsguy.com/feed/" },
      { name: "One Mile at a Time", url: "https://onemileatatime.com/feed/" },
      { name: "View from the Wing", url: "https://viewfromthewing.com/feed/" },
      { name: "Simple Flying", url: "https://simpleflying.com/feed/" },
      { name: "Travel Off Path", url: "https://www.traveloffpath.com/feed/" },
      { name: "Matador Network", url: "https://matadornetwork.com/feed/" },
    ],
  },
  {
    id: "food",
    label: "Food",
    feeds: [
      { name: "Eater", url: "https://www.eater.com/rss/index.xml" },
      { name: "The Kitchn", url: "https://www.thekitchn.com/main.rss" },
      { name: "NPR Food", url: "https://feeds.npr.org/1053/rss.xml" },
      { name: "Budget Bytes", url: "https://www.budgetbytes.com/feed/" },
    ],
  },
];
