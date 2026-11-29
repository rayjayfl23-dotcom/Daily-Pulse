import { Link } from "react-router-dom";
import { Mail, ShieldCheck, Sparkles } from "lucide-react";
import styles from "./support.module.css";

const SUPPORT_EMAIL = "rayjayfl23@gmail.com";

const FAQ: { q: string; a: string }[] = [
  {
    q: "Where do the stories come from?",
    a: "Daily Pulse reads the public news feeds of more than 30 free newsrooms, including NPR, BBC, PBS NewsHour, ABC News, CBS News, Axios, ESPN, CNBC, TechCrunch and Ars Technica. Publishers that put most stories behind a subscription are left out, and every brief links to the original story.",
  },
  {
    q: "What does the AI do?",
    a: "AI writes the Pulse Briefing, the “3 things to know” summaries, the Pulse Brief you see when you tap a story, and the answers in Ask Pulse. A Pulse Brief reads the story plus other free outlets’ reports on it and explains it in its own words, with every source a tap away.",
  },
  {
    q: "Why don’t I see the whole article in the app?",
    a: "Articles belong to the newsrooms that report them, so Daily Pulse doesn’t copy them. Instead, the Pulse Brief gives you the key facts, why it matters and how different outlets cover it. Tap Original story to read the publisher’s full article in the app’s built-in browser.",
  },
  {
    q: "Can the AI be wrong?",
    a: "Yes. AI summaries can miss details or make mistakes, so tap the source links to read the original reporting before relying on anything important. If you spot an error, email us and include the story.",
  },
  {
    q: "How do I follow topics?",
    a: "Open the For You tab, type a topic (a team, company, city or anything else) and tap Follow. You can follow up to six topics and remove one any time with the × next to it.",
  },
  {
    q: "How do I save a story for later?",
    a: "Tap the bookmark icon on any story. Saved stories appear in the Saved tab at the end of the section bar and stay on your device.",
  },
  {
    q: "How do I change the weather city?",
    a: "Tap Change on the weather card, then search for a city or tap Use my location. Your choice is saved on your device.",
  },
  {
    q: "Do I need an account?",
    a: "No. An account is optional and there are no ads. Without one, your topics, saved stories and progress stay only on your device. Signing in (Me › Account) backs them up so you can restore them on a new phone, and you can delete your account there any time.",
  },
];

export default function SupportPage() {
  return (
    <div className={styles.page}>
      <title>Support | Daily Pulse</title>
      <meta name="description" content="Help and contact information for Daily Pulse, the AI-curated news app." />

      <Link to="/" className={styles.back}>
        ← Daily Pulse
      </Link>
      <h1 className={styles.title}>Support</h1>
      <p className={styles.lead}>Questions, feedback or a problem with the app? We’re happy to help.</p>

      <a href={`mailto:${SUPPORT_EMAIL}?subject=Daily%20Pulse%20support`} className={styles.contact}>
        <span className={styles.contactIcon} aria-hidden>
          <Mail size={20} />
        </span>
        <span className={styles.contactText}>
          <span className={styles.contactLabel}>Email support</span>
          <span className={styles.contactEmail}>{SUPPORT_EMAIL}</span>
        </span>
      </a>
      <p className={styles.small}>
        We’ll get back to you as soon as we can. If something isn’t working, please include your device model and what
        you were doing when it happened.
      </p>

      <h2 className={styles.h2}>
        <Sparkles size={18} aria-hidden /> Frequently asked questions
      </h2>
      <dl className={styles.faq}>
        {FAQ.map((item) => (
          <div key={item.q} className={styles.faqItem}>
            <dt>{item.q}</dt>
            <dd>{item.a}</dd>
          </div>
        ))}
      </dl>

      <h2 className={styles.h2}>
        <ShieldCheck size={18} aria-hidden /> Privacy
      </h2>
      <p>
        Read how Daily Pulse handles your information in the{" "}
        <Link to="/privacy" className={styles.link}>
          privacy policy
        </Link>
        .
      </p>
    </div>
  );
}