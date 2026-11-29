import { Capacitor } from "@capacitor/core";
import { Browser } from "@capacitor/browser";

/** True inside the iPhone app when its build includes the in-app browser plugin. */
export function hasInAppBrowser(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Browser");
  } catch {
    return false;
  }
}

/**
 * Opens a publisher's page. In the iPhone app it slides up an in-app browser
 * (Safari View Controller, which has Reader mode) so the reader never leaves Daily Pulse;
 * on the web, and in app builds made before the plugin was added, it opens a new tab.
 */
export async function openExternal(url: string): Promise<void> {
  if (hasInAppBrowser()) {
    try {
      const dark = document.documentElement.classList.contains("dark");
      await Browser.open({ url, toolbarColor: dark ? "#07080f" : "#f4f4f9" });
      return;
    } catch (error) {
      console.warn("In-app browser failed, opening a new tab", error);
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** onClick for an <a target="_blank">: routes the tap through the in-app browser when there is one. */
export function onExternalLinkClick(event: React.MouseEvent<HTMLAnchorElement>) {
  if (!hasInAppBrowser()) return; // the browser follows the link as usual
  event.preventDefault();
  void openExternal(event.currentTarget.href);
}
