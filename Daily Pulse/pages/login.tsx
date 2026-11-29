import { useState } from "react";
import { Link } from "react-router-dom";
import { Cloud, Flame, Bookmark } from "lucide-react";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { PasswordRegisterForm } from "../components/PasswordRegisterForm";
import { useAuth } from "../helpers/useAuth";
import styles from "./login.module.css";

const APP_ICON = "/_cdn/static/730ae45d-2ba1-4781-a476-62b1ea348914.png";

/** Optional sign-in: create an account or sign in to back up progress, saves and follows. */
export default function LoginPage() {
  const { authState } = useAuth();
  const [mode, setMode] = useState<"create" | "signin">("create");

  return (
    <div className={styles.page}>
      <title>Sign in | Daily Pulse</title>
      <meta name="description" content="Sign in to back up your Daily Pulse streak, badges and saved stories." />
      <div className={styles.aurora} aria-hidden />

      <header className={styles.head}>
        <img src={APP_ICON} alt="" className={styles.logo} width={56} height={56} />
        <h1 className={styles.title}>Back up your Pulse</h1>
        <p className={styles.sub}>
          Optional. Daily Pulse works without an account. Signing in saves your progress to the cloud, so it follows you
          to a new phone.
        </p>
      </header>

      <ul className={styles.perks}>
        <li>
          <Flame size={16} aria-hidden /> Streak, XP, level and badges
        </li>
        <li>
          <Bookmark size={16} aria-hidden /> Saved stories
        </li>
        <li>
          <Cloud size={16} aria-hidden /> Followed sections and topics
        </li>
      </ul>

      {authState.type === "authenticated" ? (
        <div className={styles.card}>
          <p className={styles.signedIn}>
            You’re signed in as <strong>{authState.user.displayName}</strong> ({authState.user.email}).
          </p>
          <Link to="/me" className={styles.link}>
            Go to Me
          </Link>
        </div>
      ) : (
        <div className={styles.card}>
          <div className={styles.switcher} role="tablist" aria-label="Account">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "create"}
              className={`${styles.switch} ${mode === "create" ? styles.switchOn : ""}`}
              onClick={() => setMode("create")}
            >
              Create account
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              className={`${styles.switch} ${mode === "signin" ? styles.switchOn : ""}`}
              onClick={() => setMode("signin")}
            >
              Sign in
            </button>
          </div>
          {mode === "create" ? <PasswordRegisterForm /> : <PasswordLoginForm />}
        </div>
      )}

      <p className={styles.fine}>
        Your email, name and backup are used only for your account, as the <Link to="/privacy">Privacy policy</Link>{" "}
        explains. You can delete your account any time in Me.
      </p>
    </div>
  );
}