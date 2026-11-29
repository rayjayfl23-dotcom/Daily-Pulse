import { useEffect, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, Compass, Layers, MonitorPlay, User } from "lucide-react";
import { useRememberedTheme } from "../helpers/useRememberedTheme";
import { useCloudBackup } from "../helpers/useCloudBackup";
import { listenToPush } from "../helpers/pushClient";
import { PulseBriefHost } from "./PulseBriefHost";
import { NowPlayingBar } from "./NowPlayingBar";
import styles from "./AppShell.module.css";

const TABS = [
  { to: "/", label: "Home", Icon: Home, end: true },
  { to: "/explore", label: "Explore", Icon: Compass, end: false },
  { to: "/swipe", label: "Swipe", Icon: Layers, end: false },
  { to: "/watch", label: "Watch", Icon: MonitorPlay, end: false },
  { to: "/me", label: "Me", Icon: User, end: false },
];

/**
 * The app frame: page content plus the bottom tab bar (Home, Explore, Swipe, Watch, Me).
 * Also keeps a signed-in reader's cloud backup current.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const isDark = useRememberedTheme();
  const { pathname } = useLocation();
  // The full-screen feeds (Swipe, Watch) always sit on black, so the bar goes dark with them.
  const onFeed = pathname.startsWith("/swipe") || pathname.startsWith("/watch");

  useCloudBackup();
  // Registers the notification-tap handlers (taps also route themselves via each push's url).
  useEffect(() => listenToPush(), []);

  return (
    <PulseBriefHost>
    <div className={styles.shell}>
      <meta name="theme-color" content={isDark || onFeed ? "#07080f" : "#f4f4f9"} />
      <div className={styles.content}>{children}</div>
      <NowPlayingBar />
      <nav className={`${styles.tabBar} ${onFeed ? styles.onFeed : ""}`} aria-label="Main">
        {TABS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.active : ""} ${to === "/swipe" ? styles.swipeTab : ""}`}
          >
            <span className={styles.iconWrap}>
              <Icon size={to === "/swipe" ? 24 : 22} strokeWidth={2} aria-hidden />
            </span>
            <span className={styles.label}>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
    </PulseBriefHost>
  );
}