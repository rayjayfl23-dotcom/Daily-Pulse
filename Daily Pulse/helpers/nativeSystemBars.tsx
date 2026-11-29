import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

/**
 * Matches the iPhone status bar strip to the app's theme (inset mode). No-op on the web.
 * iconStyle is the color of the bar ICONS: "light" = white icons for a dark strip.
 */
export async function nativeSystemBars(color: string, iconStyle: "light" | "dark") {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (Capacitor.getPlatform() === "ios") {
      await StatusBar.setBackgroundColor({ color });
    }
    // Capacitor's Style names the BAR: Style.Dark = light icons.
    await StatusBar.setStyle({ style: iconStyle === "light" ? Style.Dark : Style.Light });
  } catch (e) {
    // Builds made before this plugin was added keep their build-time colors.
    console.warn("nativeSystemBars failed", e);
  }
}