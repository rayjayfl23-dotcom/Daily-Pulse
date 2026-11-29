import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { enablePush, disablePush, onPushEnabledChange } from "./pushClient";
import { postPushTest } from "../endpoints/pushTest_POST.schema";
import { deviceId } from "./deviceId";
import { syncPushActivity } from "./syncPushActivity";
import { toast } from "./toast";

type Prefs = { morning: boolean; streakAlerts: boolean; breaking: boolean };
const PREFS_KEY = "dailypulse.pushPrefs";
const DEFAULT: Prefs = { morning: true, streakAlerts: true, breaking: true };
const listeners = new Set<() => void>();
let cache: Prefs | null = null;

function readPrefs(): Prefs {
  if (cache) return cache;
  try {
    const raw = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>;
    cache = {
      morning: typeof raw.morning === "boolean" ? raw.morning : true,
      streakAlerts: typeof raw.streakAlerts === "boolean" ? raw.streakAlerts : true,
      breaking: typeof raw.breaking === "boolean" ? raw.breaking : true,
    };
  } catch {
    cache = DEFAULT;
  }
  return cache;
}

function writePrefs(next: Prefs) {
  cache = next;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function readOptIn(): boolean {
  try {
    return window.localStorage.getItem("floot-push-opt-in") === "1";
  } catch {
    return false;
  }
}

function canPush(): boolean {
  const native = (globalThis as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (native?.isNativePlatform?.()) return true;
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
}

/** Push notification on/off plus the alert choices (morning brief, streak saver, breaking news), and a test send. */
export function usePushSettings() {
  const [enabled, setEnabled] = useState(readOptIn);
  const [busy, setBusy] = useState(false);
  const prefs = useSyncExternalStore(subscribe, readPrefs, () => DEFAULT);

  useEffect(() => onPushEnabledChange(setEnabled), []);

  const turnOn = useCallback(async () => {
    if (!canPush()) {
      toast("Notifications aren't available here", {
        description: "On iPhone, use the Daily Pulse app or add this site to your Home Screen, then turn them on.",
      });
      return;
    }
    setBusy(true);
    try {
      await enablePush();
      if (readOptIn()) {
        // Sends this device's alert choices (incl. breaking news) to the server.
        syncPushActivity();
        toast.success("Notifications on", {
          description: "Morning brief at 8 AM, streak saver at 8 PM, and only the biggest breaking news.",
        });
      } else {
        toast("Notifications are blocked", {
          description: "Allow notifications for Daily Pulse in your device settings, then try again.",
        });
      }
    } catch {
      toast.error("Couldn't turn on notifications");
    } finally {
      setBusy(false);
    }
  }, []);

  const turnOff = useCallback(async () => {
    setBusy(true);
    try {
      await disablePush();
      toast("Notifications off");
    } catch {
      toast.error("Couldn't turn off notifications");
    } finally {
      setBusy(false);
    }
  }, []);

  const setPref = useCallback((patch: Partial<Prefs>) => {
    writePrefs({ ...readPrefs(), ...patch });
    syncPushActivity();
  }, []);

  const sendTest = useCallback(async () => {
    try {
      const { sent } = await postPushTest({ deviceId: deviceId() });
      if (sent > 0) toast.success("Test sent", { description: "It should arrive in a few seconds." });
      else toast.error("The test didn't go through", { description: "Try turning notifications off and on again." });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send a test");
    }
  }, []);

  return {
    enabled,
    busy,
    morning: prefs.morning,
    streakAlerts: prefs.streakAlerts,
    breaking: prefs.breaking,
    turnOn,
    turnOff,
    setMorning: (v: boolean) => setPref({ morning: v }),
    setStreakAlerts: (v: boolean) => setPref({ streakAlerts: v }),
    setBreaking: (v: boolean) => setPref({ breaking: v }),
    sendTest,
  };
}