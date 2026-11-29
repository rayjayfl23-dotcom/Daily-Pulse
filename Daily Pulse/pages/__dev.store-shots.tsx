import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Signal, Wifi, BatteryFull } from "lucide-react";
import AppShell from "../components/AppShell";
import HomePage from "./_index";
import SwipePage from "./swipe";
import MePage from "./me";
import { PortalContainerContext } from "../helpers/PortalContainerContext";
import { newsDay } from "../helpers/newsDay";
import styles from "./__dev.store-shots.module.css";
import shellStyles from "../components/AppShell.module.css";

const ICON = "/_cdn/static/730ae45d-2ba1-4781-a476-62b1ea348914.png";

type Screen = "home" | "swipe" | "me";

const SHOTS: Record<string, { title: string; sub: string; screen: Screen }> = {
  "1": { title: "Your AI news desk.", sub: "Every story read and distilled by AI, from free newsrooms.", screen: "home" },
  "2": { title: "Every story, fully briefed.", sub: "Key facts, why it matters and how outlets cover it.", screen: "home" },
  "3": { title: "Swipe the news like a feed.", sub: "Full-screen AI story cards, one swipe per story.", screen: "swipe" },
  "4": { title: "Ask anything. Get sourced answers.", sub: "Pulse answers from today’s reporting, with links.", screen: "home" },
  "5": { title: "Listen to every brief.", sub: "Pulse reads the news aloud while you get on with your day.", screen: "home" },
  "6": { title: "Build your news streak.", sub: "Earn XP, level up and unlock badges as you read.", screen: "me" },
};

const PATHS: Record<Screen, string> = { home: "/", swipe: "/swipe", me: "/me" };

/** A believable reader a couple of weeks in, so streaks, levels and badges show (demo data, this device only). */
function demoProgress() {
  const day = (n: number) => newsDay(new Date(Date.now() - n * 864e5));
  const today = day(0);
  return {
    xp: 640,
    streak: 6,
    bestStreak: 9,
    lastActiveDay: today,
    activeDays: 14,
    stats: { reads: 58, explains: 23, swipes: 210, reactions: 31, quizzes: 9, perfectQuizzes: 2, polls: 8, saves: 12, asks: 7, stories: 19 },
    sections: ["top", "ai", "tech", "sports", "economy", "politics", "travel", "food"],
    nightOwl: true,
    earlyBird: false,
    storiesSeen: { day: today, sections: [] },
    swipeXpToday: { day: today, xp: 0 },
    quizHistory: [
      { day: day(1), score: 4, total: 5 },
      { day: day(2), score: 5, total: 5 },
      { day: day(3), score: 3, total: 5 },
      { day: day(4), score: 4, total: 5 },
      { day: day(5), score: 2, total: 5 },
      { day: day(6), score: 5, total: 5 },
    ],
    pollDays: [day(1), day(2), day(3)],
  };
}

/** Runs before the app mounts so it opens on the right view, in the right theme, with demo progress. */
function prepareStorage(shot: string) {
  try {
    const ls = window.localStorage;
    ls.setItem("dailypulse.theme", "dark");
    ls.setItem("dailypulse.progress", JSON.stringify(demoProgress()));
    ls.removeItem(`dailypulse.quiz.${newsDay()}`);
    // The "Swipe up" hint would cover the headline in the screenshot.
    ls.setItem("dailypulse.swipeHint", "1");
    ls.removeItem("dailypulse.interests");
  } catch {
    // storage unavailable
  }
  void shot;
}

function hasImage(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasImage);
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (k === "imageUrl" && v) return true;
      if (typeof v === "object" && hasImage(v)) return true;
    }
  }
  return false;
}

function stripImages<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripImages) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = k === "imageUrl" ? null : stripImages(v);
    return out as T;
  }
  return value;
}

/** Publishers' photos stay out of App Store screenshots: strip every imageUrl as data arrives. */
function stripImagesFromQueries(client: QueryClient) {
  return client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const data = event.query.state.data;
    if (hasImage(data)) client.setQueryData(event.query.queryKey, stripImages(data));
  });
}

/** Dev-only: App Store marketing screenshots (1206 x 2622) of the real app inside a phone frame. */
export default function StoreShotsPage() {
  const [params] = useSearchParams();
  const shot = SHOTS[params.get("shot") ?? "1"] ? (params.get("shot") ?? "1") : "1";
  const client = useQueryClient();
  useState(() => {
    prepareStorage(shot);
    stripImagesFromQueries(client);
    return true;
  });
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const copy = SHOTS[shot];

  const page: Record<Screen, ReactNode> = {
    home: <HomePage />,
    swipe: <SwipePage />,
    me: <MePage />,
  };

  // This page lives on its own route, so light the tab of the screen it shows.
  useEffect(() => {
    const path = PATHS[copy.screen];
    const id = window.setInterval(() => {
      document.querySelectorAll<HTMLAnchorElement>("nav[aria-label='Main'] a").forEach((a) => {
        a.classList.toggle(shellStyles.active, new URL(a.href).pathname === path);
      });
    }, 150);
    return () => window.clearInterval(id);
  }, [copy.screen]);

  return (
    <div className={styles.frame}>
      <div className={styles.aurora} aria-hidden />
      <header className={styles.caption}>
        <p className={styles.eyebrow}>
          <img src={ICON} alt="" className={styles.eyebrowIcon} /> Daily Pulse
        </p>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className={styles.sub}>{copy.sub}</p>
      </header>
      <div className={styles.device}>
        <div className={styles.screen} ref={setContainer}>
          <div className={styles.statusBar}>
            <span className={styles.time}>9:41</span>
            <span className={styles.island} />
            <span className={styles.statusIcons}>
              <Signal size={15} strokeWidth={2.6} />
              <Wifi size={15} strokeWidth={2.6} />
              <BatteryFull size={20} strokeWidth={2} />
            </span>
          </div>
          <div
            className={styles.scroller}
            data-shot-scroller
            data-fixed-root={copy.screen === "swipe" ? "true" : undefined}
          >
            <PortalContainerContext.Provider value={container}>
              <AppShell>{page[copy.screen]}</AppShell>
            </PortalContainerContext.Provider>
          </div>
          <span className={styles.homeBar} aria-hidden />
        </div>
      </div>
    </div>
  );
}
