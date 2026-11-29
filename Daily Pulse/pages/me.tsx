import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  ChevronRight,
  LifeBuoy,
  ShieldCheck,
  Palette,
  Grid3x3,
  Activity,
  Share2,
  Lock,
  Zap,
  Bell,
  Sun,
  Flame,
  Send,
  FlaskConical,
  Cloud,
  LogOut,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { Button } from "../components/Button";
import { Dialog, DialogContent, DialogHeader, DialogFooter, DialogTitle, DialogDescription } from "../components/Dialog";
import { Progress } from "../components/Progress";
import { Switch } from "../components/Switch";
import { ThemeModeSwitch } from "../components/ThemeModeSwitch";
import { usePulseProgress } from "../helpers/usePulseProgress";
import { usePushSettings } from "../helpers/usePushSettings";
import { pulseLevels } from "../helpers/pulseLevels";
import { useSavedStories } from "../helpers/useSavedStories";
import { useFollowedSections } from "../helpers/useFollowedSections";
import { usePulseBrief } from "../helpers/BriefContext";
import { sectionMeta } from "../helpers/sectionMeta";
import { toast } from "../helpers/toast";
import { timeAgo } from "../helpers/timeAgo";
import { useAuth } from "../helpers/useAuth";
import { useCloudBackup } from "../helpers/useCloudBackup";
import { postDeleteAccount } from "../endpoints/account/delete_POST.schema";
import styles from "./me.module.css";

const XP_RULES = [
  ["Open a story", "+5"],
  ["Tap AI Brief", "+8"],
  ["Ask Pulse", "+6"],
  ["Watch a story reel", "+2"],
  ["React or save", "+2"],
  ["Swipe a story", "+1 (up to 40 a day)"],
  ["First visit of the day", "+10"],
];

function compact(n: number): string {
  if (n < 1000) return n.toLocaleString();
  return `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, "")}k`;
}

export default function MePage() {
  const { state, level } = usePulseProgress();
  const { saved } = useSavedStories();
  const { followed } = useFollowedSections();
  const brief = usePulseBrief();
  const push = usePushSettings();
  // The Search lab is an owner tool that only works in Floot's preview.
  const isPreview = typeof window !== "undefined" && window.location.hostname.endsWith(".sandbox.floot.app");
  const [tab, setTab] = useState<"saved" | "activity">("saved");
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const earned = pulseLevels.badges.filter((b) => b.earned(state));
  // Unlocked highlights first, like pinned ones.
  const highlights = [...earned, ...pulseLevels.badges.filter((b) => !b.earned(state))];
  const selected = pulseLevels.badges.find((b) => b.id === badgeId) ?? null;
  const toNext = level.next ? level.next.minXp - state.xp : 0;
  const { authState, logout } = useAuth();
  const backup = useCloudBackup();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const user = authState.type === "authenticated" ? authState.user : null;
  const backupLabel =
    backup.state === "syncing"
      ? "Backing up…"
      : backup.state === "error"
        ? "Backup paused, tap to retry"
        : backup.lastBackupAt
          ? `Backed up ${timeAgo(backup.lastBackupAt, Date.now()).toLowerCase()}`
          : "Backup on";

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await postDeleteAccount({ confirm: "DELETE" });
      setDeleteOpen(false);
      await logout().catch(() => {});
      toast("Account deleted", { description: "Your cloud backup is gone. Your progress on this phone stays." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete your account");
    } finally {
      setDeleting(false);
    }
  };

  const counts: [string, string][] = [
    [compact(state.streak), "Day streak"],
    [compact(state.stats.reads), "Read"],
    [compact(state.xp), "XP"],
  ];

  const stats: [string, number][] = [
    ["Stories read", state.stats.reads],
    ["AI briefs", state.stats.explains],
    ["Swiped", state.stats.swipes],
    ["Reactions", state.stats.reactions],
    ["Saved", state.stats.saves],
  ];

  const following = followed.map((c) => sectionMeta[c].short);

  const shareProfile = async () => {
    const text = `I’m a Level ${level.level} ${level.name} on Daily Pulse: ${state.streak}-day streak 🔥, ${earned.length} badges, ${state.stats.reads} stories read.`;
    try {
      if (typeof navigator.share === "function") await navigator.share({ title: "My Daily Pulse", text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success("Copied, ready to paste");
      }
    } catch {
      // closed or blocked
    }
  };

  return (
    <div className={styles.page}>
      <title>Me | Daily Pulse</title>
      <meta name="description" content="Your Daily Pulse streak, level, badges and saved stories." />
      <div className={styles.aurora} aria-hidden />

      <section className={styles.profile}>
        <div className={styles.headRow}>
          <div className={styles.avatar}>
            <span className={styles.avatarLevel}>{level.level}</span>
            <span className={styles.avatarTag}>LV</span>
          </div>
          <div className={styles.counts}>
            {counts.map(([value, label]) => (
              <div key={label} className={styles.countItem}>
                <span className={styles.countValue}>{value}</span>
                <span className={styles.countLabel}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <h1 className={styles.levelName}>{level.name}</h1>
        <p className={styles.bio}>
          {state.activeDays} {state.activeDays === 1 ? "day" : "days"} on the Pulse · best streak {state.bestStreak} 🏆
          {following.length > 0 && (
            <>
              <br />
              Following {following.join(", ")}
            </>
          )}
        </p>

        <div className={styles.xpRow}>
          <span>Level {level.level}</span>
          <span>{level.next ? `${toNext.toLocaleString()} XP to ${level.next.name}` : "Max level"}</span>
        </div>
        <Progress value={Math.round(level.progress * 100)} className={styles.xpBar} />

        <div className={styles.buttons}>
          <button type="button" className={styles.primaryButton} onClick={shareProfile}>
            <Share2 size={15} /> Share my Pulse
          </button>
          <Link to="/explore" className={styles.secondaryButton}>
            Find sections
          </Link>
        </div>
      </section>

      <section className={styles.highlights} aria-label={`Badges, ${earned.length} of ${pulseLevels.badges.length} unlocked`}>
        <div className={styles.highlightRow}>
          {highlights.map((b) => {
            const has = b.earned(state);
            return (
              <button
                key={b.id}
                type="button"
                className={`${styles.highlight} ${has ? styles.highlightOn : ""} ${badgeId === b.id ? styles.highlightPicked : ""}`}
                onClick={() => setBadgeId((id) => (id === b.id ? null : b.id))}
                aria-pressed={badgeId === b.id}
                aria-label={`${b.name}: ${has ? "unlocked" : b.description}`}
              >
                <span className={styles.highlightRing}>
                  <span className={styles.highlightInner}>
                    <span className={styles.highlightEmoji} aria-hidden>
                      {b.emoji}
                    </span>
                    {!has && (
                      <span className={styles.lock} aria-hidden>
                        <Lock size={10} />
                      </span>
                    )}
                  </span>
                </span>
                <span className={styles.highlightName}>{b.name}</span>
              </button>
            );
          })}
        </div>
        <p className={styles.highlightCaption} aria-live="polite">
          {selected ? (
            <>
              <strong>
                {selected.emoji} {selected.name}
              </strong>{" "}
              · {selected.earned(state) ? "Unlocked" : selected.description}
            </>
          ) : (
            <>
              {earned.length} of {pulseLevels.badges.length} badges unlocked · tap one to see how
            </>
          )}
        </p>
      </section>

      <div className={styles.tabs} role="tablist" aria-label="Profile">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "saved"}
          className={`${styles.tab} ${tab === "saved" ? styles.tabOn : ""}`}
          onClick={() => setTab("saved")}
        >
          <Grid3x3 size={17} /> Saved <span className={styles.tabCount}>{saved.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "activity"}
          className={`${styles.tab} ${tab === "activity" ? styles.tabOn : ""}`}
          onClick={() => setTab("activity")}
        >
          <Activity size={17} /> Activity
        </button>
      </div>

      {tab === "saved" ? (
        saved.length === 0 ? (
          <div className={styles.emptySaved}>
            <span className={styles.emptyIcon} aria-hidden>
              <Bookmark size={26} />
            </span>
            <p className={styles.emptyTitle}>Nothing saved yet</p>
            <p className={styles.emptyText}>Tap 🔖 Save on any story in the feed and it lands here.</p>
            <Link to="/swipe" className={styles.primaryButton}>
              Open the feed
            </Link>
          </div>
        ) : (
          <div className={styles.savedGrid}>
            {saved.map((s) => (
              <button
                key={s.link}
                type="button"
                className={styles.savedTile}
                onClick={() =>
                  brief.open(
                    {
                      url: s.link,
                      title: s.title,
                      source: s.source,
                      snippet: s.snippet,
                      imageUrl: s.imageUrl,
                      publishedAt: s.publishedAt,
                    },
                    "read",
                  )
                }
                aria-label={`${s.title}. ${s.source}`}
              >
                {s.imageUrl && (
                  <img
                    src={s.imageUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className={styles.savedImg}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <span className={styles.savedShade} aria-hidden />
                <span className={styles.savedTitle} aria-hidden>
                  {s.title}
                </span>
                <span className={styles.savedSource} aria-hidden>
                  {s.source}
                </span>
              </button>
            ))}
          </div>
        )
      ) : (
        <div className={styles.activity}>
          <div className={styles.stats}>
            {stats.map(([label, value]) => (
              <div key={label} className={styles.stat}>
                <span className={styles.statValue}>{value.toLocaleString()}</span>
                <span className={styles.statLabel}>{label}</span>
              </div>
            ))}
          </div>
          <h2 className={styles.h2}>How XP works</h2>
          <dl className={styles.rules}>
            {XP_RULES.map(([what, xp]) => (
              <div key={what} className={styles.rule}>
                <dt>{what}</dt>
                <dd>{xp}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <section className={styles.section}>
        <h2 className={styles.h2}>Account</h2>
        <div className={styles.list}>
          {user ? (
            <>
              <button
                type="button"
                className={`${styles.listItem} ${styles.listButton}`}
                onClick={() => void backup.backupNow()}
                disabled={backup.state === "syncing"}
                aria-label="Back up now"
              >
                <Cloud size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  {user.displayName}
                  <span className={styles.listSub}>
                    {user.email} · {backupLabel}
                  </span>
                </span>
                <RefreshCw size={16} />
              </button>
              <button type="button" className={`${styles.listItem} ${styles.listButton}`} onClick={() => void logout()}>
                <LogOut size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  Sign out
                  <span className={styles.listSub}>Your progress stays on this phone</span>
                </span>
                <ChevronRight size={16} />
              </button>
              <button type="button" className={`${styles.listItem} ${styles.listButton}`} onClick={() => setDeleteOpen(true)}>
                <Trash2 size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  Delete account
                  <span className={styles.listSub}>Removes your account and its cloud backup</span>
                </span>
                <ChevronRight size={16} />
              </button>
            </>
          ) : (
            <Link to="/login" className={styles.listItem}>
              <Cloud size={18} className={styles.listIcon} />
              <span className={styles.listText}>
                {authState.type === "loading" ? "Checking your account…" : "Sign in or create an account"}
                <span className={styles.listSub}>Optional: back up your streak, badges and saved stories</span>
              </span>
              <ChevronRight size={16} />
            </Link>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>Notifications</h2>
        <div className={styles.list}>
          <div className={styles.listItem}>
            <Bell size={18} className={styles.listIcon} />
            <span className={styles.listText}>
              Push notifications
              <span className={styles.listSub}>{push.enabled ? "On for this device" : "Your brief and streak, on time"}</span>
            </span>
            <Switch
              checked={push.enabled}
              disabled={push.busy}
              onCheckedChange={(on) => void (on ? push.turnOn() : push.turnOff())}
              aria-label="Push notifications"
            />
          </div>
          {push.enabled && (
            <>
              <div className={styles.listItem}>
                <Sun size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  Morning brief
                  <span className={styles.listSub}>8 AM, with the top story</span>
                </span>
                <Switch checked={push.morning} onCheckedChange={push.setMorning} aria-label="Morning brief" />
              </div>
              <div className={styles.listItem}>
                <Flame size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  Streak saver
                  <span className={styles.listSub}>8 PM, only if you haven’t read yet</span>
                </span>
                <Switch checked={push.streakAlerts} onCheckedChange={push.setStreakAlerts} aria-label="Streak saver" />
              </div>
              <div className={styles.listItem}>
                <Zap size={18} className={styles.listIcon} />
                <span className={styles.listText}>
                  Breaking news
                  <span className={styles.listSub}>Only the biggest stories, at most 2 a day, never overnight</span>
                </span>
                <Switch checked={push.breaking} onCheckedChange={push.setBreaking} aria-label="Breaking news" />
              </div>
              <button type="button" className={`${styles.listItem} ${styles.listButton}`} onClick={() => void push.sendTest()}>
                <Send size={18} className={styles.listIcon} />
                <span className={styles.listText}>Send a test notification</span>
                <ChevronRight size={16} />
              </button>
            </>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.h2}>Settings</h2>
        <div className={styles.list}>
          <div className={styles.listItem}>
            <Palette size={18} className={styles.listIcon} />
            <span className={styles.listText}>Appearance</span>
            <ThemeModeSwitch />
          </div>
          <Link to="/support" className={styles.listItem}>
            <LifeBuoy size={18} className={styles.listIcon} />
            <span className={styles.listText}>Help &amp; support</span>
            <ChevronRight size={16} />
          </Link>
          <Link to="/privacy" className={styles.listItem}>
            <ShieldCheck size={18} className={styles.listIcon} />
            <span className={styles.listText}>Privacy policy</span>
            <ChevronRight size={16} />
          </Link>
          {isPreview && (
            <Link to="/lab" className={styles.listItem}>
              <FlaskConical size={18} className={styles.listIcon} />
              <span className={styles.listText}>
                Search lab
                <span className={styles.listSub}>Owner tool, preview only</span>
              </span>
              <ChevronRight size={16} />
            </Link>
          )}
        </div>
        <p className={styles.note}>
          Your progress, saves and follows stay on this device. An account is optional: signed in, they are also backed
          up to your account. With notifications on, your streak and time zone are shared with the app’s server so
          alerts arrive on time.
        </p>
      </section>

      <Dialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This permanently deletes your Daily Pulse account{user ? ` (${user.email})` : ""} and its cloud backup. Your
              streak and saved stories on this phone stay. This can’t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button
              onClick={() => void deleteAccount()}
              disabled={deleting}
              style={{ background: "var(--error)", color: "var(--error-foreground)", borderColor: "transparent" }}
            >
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
