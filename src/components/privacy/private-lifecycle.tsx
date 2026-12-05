"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { hasPrivateSurface, privateExitSignal } from "@/lib/privacy/constants";
import { browserLockPresent, obscurePrivatePage, quickExit } from "@/lib/privacy/quick-exit";
import { releasePrivateResources } from "@/lib/privacy/resources";

export function PrivateLifecycle({ shortcut }: { shortcut: boolean }) {
  const path = usePathname();
  const lastEscape = useRef(0);

  useLayoutEffect(() => {
    const sensitive = hasPrivateSurface(path);
    // The public destination can be loaded while the browser is locked.
    const gated = sensitive && path !== "/calendar" && path !== "/help";
    function checkLock() {
      if (gated && browserLockPresent()) {
        obscurePrivatePage();
        releasePrivateResources();
        location.replace("/calendar");
      }
    }
    function hide() {
      if (!sensitive) return;
      obscurePrivatePage();
      releasePrivateResources();
    }
    function restore(event: PageTransitionEvent) {
      if (!sensitive || !event.persisted) return;
      hide();
      if (gated && browserLockPresent()) location.replace("/calendar");
      else location.reload();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === privateExitSignal && sensitive) {
        hide();
        location.replace("/calendar");
      }
    }
    function onKey(event: KeyboardEvent) {
      if (!shortcut || !sensitive || event.key !== "Escape" || event.repeat ||
          event.isComposing || event.defaultPrevented) {
        lastEscape.current = 0;
        return;
      }
      const now = performance.now();
      if (lastEscape.current && now - lastEscape.current <= 1200) {
        event.preventDefault();
        quickExit();
      }
      lastEscape.current = now;
    }

    checkLock();
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", checkLock);
    window.addEventListener("popstate", checkLock);
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", checkLock);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", checkLock);
      window.removeEventListener("popstate", checkLock);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", checkLock);
    };
  }, [path, shortcut]);

  return null;
}

