import { useEffect, useState } from "react";
import { useThemeMode } from "./themeMode";
import { nativeSystemBars } from "./nativeSystemBars";

const THEME_KEY = "dailypulse.theme";

function readSavedTheme(): "light" | "dark" | "auto" | null {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" || v === "auto" ? v : null;
  } catch {
    return null;
  }
}

/** Dark "night console" by default; the reader's choice is remembered on the device and mirrored to the iPhone status bar. */
export function useRememberedTheme() {
  const { mode, switchToDarkMode, switchToLightMode, switchToAutoMode } = useThemeMode();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = readSavedTheme() ?? "dark";
    if (saved === "light") switchToLightMode();
    else if (saved === "auto") switchToAutoMode();
    else switchToDarkMode();
    // The head script painted <html> dark before the app loaded; <body> carries the theme from here on.
    document.documentElement.classList.remove("dark");
    document.documentElement.style.backgroundColor = "";
    setHydrated(true);
    // Runs once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // storage unavailable
    }
    const dark = document.body.classList.contains("dark");
    nativeSystemBars(dark ? "#07080f" : "#f4f4f9", dark ? "light" : "dark");
  }, [mode, hydrated]);

  return typeof document !== "undefined" && document.body.classList.contains("dark");
}