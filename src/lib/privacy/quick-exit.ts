import { privateExitSignal, privateLockCookie, privateLockSeconds } from "./constants";
import { releasePrivateResources } from "./resources";

let exiting = false;

export function obscurePrivatePage() {
  document.documentElement.classList.add("tilla-private-obscured");
  document.body.inert = true;
  document.body.hidden = true;
  document.body.style.setProperty("display", "none", "important");
  document.body.style.setProperty("visibility", "hidden", "important");
  document.body.style.setProperty("opacity", "0", "important");
  for (const dialog of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) dialog.close();
}

export function browserLockPresent() {
  return document.cookie.split(";").some(part => part.trim() === `${privateLockCookie}=1`);
}

export function quickExit() {
  if (exiting) return;
  exiting = true;
  obscurePrivatePage();
  document.title = "Tilla";
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${privateLockCookie}=1; Path=/; Max-Age=${privateLockSeconds}; SameSite=Lax${secure}`;
  try {
    localStorage.setItem(privateExitSignal, String(Date.now()));
  } catch {
    // The cookie and server lock still apply when browser storage is unavailable.
  }
  try {
    releasePrivateResources();
  } finally {
    document.body.replaceChildren();
    const endpoint = "/auth/quick-exit?signal=1";
    try {
      let queued = false;
      try { queued = navigator.sendBeacon?.(endpoint) ?? false; } catch { /* Try keepalive fetch below. */ }
      if (!queued) {
        void fetch(endpoint, { method: "POST", keepalive: true, credentials: "same-origin" }).catch(() => {});
      }
    } finally {
      location.replace("/calendar");
    }
  }
}



