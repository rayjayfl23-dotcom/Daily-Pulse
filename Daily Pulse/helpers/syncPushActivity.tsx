import { postPushSync } from "../endpoints/pushSync_POST.schema";
import { pushDeviceState } from "./pushDeviceState";

/** Fire-and-forget: tells the server this device's latest streak and alert choices, when notifications are on. */
export function syncPushActivity(): void {
  try {
    if (window.localStorage.getItem("floot-push-opt-in") !== "1") return;
  } catch {
    return;
  }
  postPushSync(pushDeviceState()).catch(() => {});
}