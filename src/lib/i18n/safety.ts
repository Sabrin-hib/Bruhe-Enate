import type { Locale } from "./dictionaries";

const english = {
  emergency: "If you are in immediate danger, contact local emergency services when you can do so safely.",
  prevention: "Explore resources on recognizing abuse, preventing violence, and strengthening the rights of women and girls.",
  quickExit: "Quick Exit hides the current page, locks private access, and opens the calendar. Your browser or device may still keep a record of activity. If someone monitors your device, use a device you trust whenever possible.",
  reportPrivacy: "Reports are visible to your account and any authorized action taker assigned to your report. Share only the details you choose.",
  reportHelp: "Share only what you choose. This form does not dispatch emergency services.",
  signOutError: "Sign-out could not be confirmed. Close this browser session if you are on a shared device.",
  staffOnly: "This workspace requires an authorized staff account.",
  funding: "Funding can help sustain prevention education, survivor referrals, and empowerment programs.",
  mapPrivacy: "Loading the map connects your browser to OpenStreetMap. The map starts at a country-wide view and uses no device location.",
} satisfies Record<string, string>;

type SafetyCopy = Record<keyof typeof english, string>;

// Add a locale only after native-speaker and survivor-safeguarding review.
const reviewed: Partial<Record<Locale, SafetyCopy>> = { en: english };

export function safetyCopy(locale: Locale) {
  const copy = reviewed[locale];
  return copy ? { lang: locale, copy } : { lang: "en", copy: english };
}

