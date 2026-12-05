export type Preferences = {
  brightness: "soft" | "standard" | "bright";
  theme: "light" | "dark";
  fontSize: "100" | "115" | "130" | "150" | "200";
  contrast: boolean;
  reducedMotion: boolean;
  shortcut: boolean;
};

export const accessibilityPreferenceKey = "tilla.accessibility.v1";
export const defaults: Preferences = {
  brightness: "standard", theme: "light", fontSize: "100", contrast: false, reducedMotion: false, shortcut: false,
};

export function validPreferences(value: unknown): Preferences {
  if (!value || typeof value !== "object") return defaults;
  const input = value as Partial<Preferences>;
  return {
    brightness: input.brightness === "soft" || input.brightness === "bright" ? input.brightness : "standard",
    theme: input.theme === "dark" ? "dark" : "light",
    fontSize: input.fontSize === "115" || input.fontSize === "130" || input.fontSize === "150" || input.fontSize === "200" ? input.fontSize : "100",
    contrast: input.contrast === true,
    reducedMotion: input.reducedMotion === true,
    shortcut: input.shortcut === true,
  };
}

export function applyPreferences(settings: Preferences) {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.brightness = settings.brightness;
  root.dataset.contrast = String(settings.contrast);
  root.dataset.reducedMotion = String(settings.reducedMotion);
  root.style.fontSize = `${settings.fontSize}%`;
}
