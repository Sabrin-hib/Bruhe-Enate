"use client";

import { useEffect, useRef, useState } from "react";
import { Accessibility, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceControls } from "./voice-controls";
import { QuickExitButton } from "@/components/privacy/quick-exit-button";
import { PrivateLifecycle } from "@/components/privacy/private-lifecycle";
import { accessibilityPreferenceKey, applyPreferences, defaults, validPreferences, type Preferences } from "@/lib/accessibility-preferences";

export function AccessibilityPanel() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(defaults);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    function load() {
      try {
        const values = validPreferences(JSON.parse(localStorage.getItem(accessibilityPreferenceKey) ?? "null"));
        setSettings(values);
        applyPreferences(values);
      } catch {
        applyPreferences(defaults);
      }
    }
    load();
    const onStorage = (event: StorageEvent) => {
      if (event.key === accessibilityPreferenceKey) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function adjust(values: Preferences) {
    setSettings(values);
    applyPreferences(values);
    try {
      localStorage.setItem(accessibilityPreferenceKey, JSON.stringify(values));
      setFeedback("Accessibility settings updated.");
    } catch {
      setFeedback("Settings changed for this page. Browser storage is unavailable.");
    }
  }

  return <>
    <PrivateLifecycle shortcut={settings.shortcut} />
    <Button type="button" variant="outline" className="accessibility-trigger" aria-haspopup="dialog"
      aria-expanded={open} aria-controls="tilla-accessibility" onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}>
      <Accessibility size={18} aria-hidden /> Accessibility
    </Button>
    <dialog ref={dialog} id="tilla-accessibility" lang="en" aria-labelledby="accessibility-heading" onClose={() => setOpen(false)}>
      <div className="accessibility-dialog-inner">
        <div className="accessibility-heading">
          <h2 id="accessibility-heading">Accessibility settings</h2>
          <button className="accessibility-close" type="button" autoFocus onClick={() => dialog.current?.close()} aria-label="Close accessibility settings"><X size={21} aria-hidden /></button>
        </div>
        <p>Use Tab and Shift+Tab to move between controls. Press Escape to close this panel. Forms and navigation include labels and status announcements for screen readers.</p>
        <div className="accessibility-fields">
          <label htmlFor="a11y-brightness">Brightness</label>
          <select id="a11y-brightness" value={settings.brightness} onChange={event => adjust({ ...settings, brightness: event.target.value as Preferences["brightness"] })}>
            <option value="soft">Soft</option><option value="standard">Standard</option><option value="bright">Bright</option>
          </select>
          <label htmlFor="a11y-theme">Appearance</label>
          <select id="a11y-theme" value={settings.theme} onChange={event => adjust({ ...settings, theme: event.target.value as Preferences["theme"] })}>
            <option value="light">Light</option><option value="dark">Dark</option>
          </select>
          <label htmlFor="a11y-font">Text size</label>
          <select id="a11y-font" value={settings.fontSize} onChange={event => adjust({ ...settings, fontSize: event.target.value as Preferences["fontSize"] })}>
            <option value="100">100%</option><option value="115">115%</option><option value="130">130%</option><option value="150">150%</option><option value="200">200%</option>
          </select>
          <label className="accessibility-check"><input type="checkbox" checked={settings.contrast} onChange={event => adjust({ ...settings, contrast: event.target.checked })} /> High contrast</label>
          <label className="accessibility-check"><input type="checkbox" checked={settings.reducedMotion} onChange={event => adjust({ ...settings, reducedMotion: event.target.checked })} /> Reduce motion</label>
          <label className="accessibility-check"><input type="checkbox" checked={settings.shortcut} onChange={event => adjust({ ...settings, shortcut: event.target.checked })} /> Enable the double-Escape Quick Exit shortcut</label>
        </div>
        <p role="status" className="sr-only">{feedback}</p>
        {open && <VoiceControls close={() => dialog.current?.close()} />}
        <div className="cycle-inline-actions">
          <Button variant="outline" type="button" onClick={() => adjust(defaults)}>Reset settings</Button>
          <QuickExitButton label="Quick Exit" />
        </div>
      </div>
    </dialog>
  </>;
}

