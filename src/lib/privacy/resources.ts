const releaseEvent = "tilla:release-private-resources";

export function subscribePrivateRelease(cleanup: () => void) {
  const release = () => {
    try { cleanup(); } catch { /* Keep the privacy transition moving if one UI state fails to clear. */ }
  };
  window.addEventListener(releaseEvent, release, { once: true });
  return () => window.removeEventListener(releaseEvent, release);
}

export function registerPrivateCleanup(cleanup: () => void) {
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    window.removeEventListener(releaseEvent, release);
    try {
      cleanup();
    } catch {
      // Release the remaining resources even if one device or feature fails.
    }
  };
  window.addEventListener(releaseEvent, release, { once: true });
  return release;
}

export function disownPrivateCleanup(release: () => void) {
  window.removeEventListener(releaseEvent, release);
}

export function ownPrivateMedia(stream: MediaStream, recorder?: MediaRecorder, discard?: () => void) {
  return registerPrivateCleanup(() => {
    try {
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        if (recorder.state !== "inactive") recorder.stop();
      }
    } finally {
      for (const track of stream.getTracks()) track.stop();
      discard?.();
    }
  });
}

export function ownPrivateLocation(watch: number, cancel?: () => void) {
  return registerPrivateCleanup(() => {
    navigator.geolocation.clearWatch(watch);
    cancel?.();
  });
}

export function privateEvidencePreview(blob: Blob) {
  const url = URL.createObjectURL(blob);
  return { url, revoke: registerPrivateCleanup(() => URL.revokeObjectURL(url)) };
}

export function releasePrivateResources() {
  window.dispatchEvent(new Event(releaseEvent));
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();

  const surface = document.getElementById("main");
  if (!surface) return;
  for (const form of surface.querySelectorAll("form")) form.reset();
  for (const input of surface.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'textarea, input[type="password"], input[type="file"], input[name="code"]',
  )) input.value = "";
  for (const preview of surface.querySelectorAll<HTMLElement>("[data-private-preview]")) {
    preview.removeAttribute("src");
    preview.removeAttribute("href");
  }
}

