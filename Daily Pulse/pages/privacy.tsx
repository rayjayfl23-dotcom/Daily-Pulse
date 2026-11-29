import { Link } from "react-router-dom";
import styles from "./privacy.module.css";

const UPDATED = "November 28, 2026";

export default function PrivacyPage() {
  return (
    <div className={styles.page}>
      <title>Privacy Policy | Daily Pulse</title>
      <meta name="description" content="How Daily Pulse handles your information." />

      <Link to="/" className={styles.back}>
        ← Daily Pulse
      </Link>
      <h1 className={styles.title}>Privacy Policy</h1>
      <p className={styles.updated}>Last updated {UPDATED}</p>

      <p>
        Daily Pulse is a news and weather app. You can use it without an account; creating one is optional and only
        backs up your progress. It does not show ads or track you across other apps and websites. This policy explains
        the little information the app does handle and why.
      </p>

      <h2>Information saved on your device</h2>
      <p>
        The topics you follow, the stories you save, your streak, XP, level and badges, the city you choose for
        weather and your light or dark mode setting are saved on your device. Unless you sign in (see below), they are
        not stored anywhere else. You can remove topics or saved stories and change your city at any time, and deleting
        the app or clearing its data removes them from the device.
      </p>

      <h2>Optional account and backup</h2>
      <p>
        If you create an account, the app’s server stores your email address, the display name you choose and your
        password in hashed form (never the password itself), plus a session so you stay signed in. While you are signed
        in, a backup of your streak, XP, level and badges, your saved stories, followed sections and followed topics is
        stored with your account so you can restore them on another device. Password reset codes are sent to your email
        address. Your account is not used for advertising or shared with anyone. You can sign out at any time (your
        progress stays on the device) or delete your account in the Me tab, which permanently removes your account and
        its backup from the server.
      </p>

      <h2>Location</h2>
      <p>
        Daily Pulse asks for your location only when you tap “Use my location.” Your position is rounded to about 1
        kilometer (0.6 miles) and used only to get your local weather forecast from Apple Weather (WeatherKit). It is
        not used for anything else. If you type a city name instead, that name is sent to Apple Maps to find the city.
        The city shown in the weather card is also used to find local headlines: its name is sent to the app’s server
        and a web search service, and when you use your location, the rounded position is sent to Apple Maps to name
        the city.
        Older versions of the iPhone app get their forecast from Open-Meteo, a free weather service, until they are
        updated. You can decline location access and still use every feature.
      </p>

      <h2>Searches and followed topics</h2>
      <p>
        When you search the news or view a topic you follow, the words you entered are sent to the app’s server and to
        a web search service (TinyFish, Exa or Firecrawl) to find matching stories. For followed topics, the topic name
        and the matching
        headlines are also sent to an AI service (provided through Floot) to write a short summary. These searches are
        not connected to your name or your account.
      </p>

      <h2>Ask Pulse (AI questions)</h2>
      <p>
        When you ask Pulse a question, the text of your question is sent to the app’s server, to TinyFish to find
        recent news about it, and to an AI service (provided through Floot) that writes the answer from those news
        results. Questions are not linked to your name or any account and are not used to build a profile of you.
        Please don’t type personal or sensitive information into questions.
      </p>

      <h2>Reactions (and polls and quizzes in older versions)</h2>
      <p>
        To count reactions, poll votes and quiz scores once per device, the app creates a random anonymous ID the first
        time you open it and stores it on your device. When you react to a story, vote in the daily poll or finish the
        daily quiz, that ID is sent to the app’s server together with the story, your reaction, your vote or your score,
        so everyone can see combined totals (for example “128 🔥” or “you beat 72% of players”). The ID is not linked to
        your name, email, Apple ID or any account, and other people only ever see totals, never your individual
        choices. Your streak, XP, level and badges are calculated and stored on your device (see Notifications below
        for the one exception).
      </p>

      <h2>Notifications</h2>
      <p>
        Notifications are off until you turn them on. When you do, the app’s server stores your device’s push address
        (the token your phone or browser gives the app so notifications can reach it), the anonymous ID above, your
        time zone, which alerts you chose (morning brief, streak saver, breaking news), your current streak length,
        the last day you read and how many breaking news alerts you got that day. These are used only to send your
        alerts at the right local time, to skip the streak saver when you have already read that day and to send no
        more than two breaking news alerts a day. Turning notifications off deletes them from the server.
      </p>

      <h2>Shared links</h2>
      <p>
        When you share a story, the link points to the story’s page on the Daily Pulse website. To make that page and
        its preview image, the app’s server saves the public story (headline, source, link and preview) from the
        publisher’s feed. Nothing about you or who you shared it with is saved.
      </p>

      <h2>News, images and AI summaries</h2>
      <p>
        Headlines and short summaries come from publishers’ public news feeds. Story images load from the publishers’
        own servers, which can see your device’s internet address as any website would. When you open an original
        story, it loads from the publisher’s website, and its own privacy policy applies there. The Pulse Briefing, the
        “3 things to know” digests and the Pulse Brief for each story are written by an AI service from public headlines
        and, for a Pulse Brief, the publisher’s public article page plus other outlets’ public reports on the same story,
        which the app’s server finds with web search services (Exa and TinyFish) and reads on your behalf, sometimes
        through a page-reading service (Firecrawl). None of your personal information is sent to the AI, search or
        reading services for these. Sports scores come from TheSportsDB and are fetched by the app’s server, not your
        device. The Listen buttons use your device’s built-in text-to-speech, so briefings are read aloud on your
        device.
      </p>

      <h2>Videos (YouTube)</h2>
      <p>
        The Watch tab uses YouTube API Services. The list of videos comes from publishers’ public YouTube channel
        feeds, which the app’s server reads; no personal information is sent for that. Videos play in YouTube’s own
        embedded player (in its privacy-enhanced mode), which loads from YouTube, a Google service. When a video plays,
        YouTube can receive your device’s internet address and device details, can store or read cookies or similar
        data on your device, and may show its own ads, as described in the{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">
          Google Privacy Policy
        </a>
        . Daily Pulse does not receive or store what you watch. By watching videos in Daily Pulse you agree to the{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
          YouTube Terms of Service
        </a>
        .
      </p>

      <h2>Server logs</h2>
      <p>
        Daily Pulse is hosted by Floot. Like most online services, the hosting keeps technical logs of requests, which
        can include your internet (IP) address, device and browser type, the time, and the requested address (which may
        contain your search words or rounded location). These logs are used only to keep the app secure and working,
        and are deleted automatically within 90 days. The website may count visits using Floot’s built-in visitor
        statistics, which use no cookies. The iPhone app does not include them.
      </p>

      <h2>What we don’t do</h2>
      <ul>
        <li>We don’t sell or rent your information.</li>
        <li>We don’t share it for advertising or use it to track you.</li>
        <li>We don’t create profiles about you.</li>
      </ul>

      <h2>Children</h2>
      <p>
        Daily Pulse is a general news app and is not directed at children under 13. We do not knowingly collect
        information from children.
      </p>

      <h2>Your choices</h2>
      <p>
        You can remove your saved settings at any time by unfollowing topics, changing your city, or deleting the app.
        If you created an account, you can delete it and its backup at any time in the Me tab. Server logs are removed
        automatically within 90 days.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If this policy changes, the new version will be posted on this page with a new date. For questions about
        privacy, email <a href="mailto:rayjayfl23@gmail.com">rayjayfl23@gmail.com</a> or visit the{" "}
        <Link to="/support">support page</Link>.
      </p>
    </div>
  );
}