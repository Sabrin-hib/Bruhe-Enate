import { CalendarShield } from "@/components/privacy/calendar-shield";
import { browserIsLocked } from "@/lib/privacy/session-lock";
import { CycleTracker } from "@/components/cycle/cycle-tracker";
import { ethiopiaToday, validDate } from "@/lib/cycle/dates";
import { getLanguage } from "@/lib/i18n/server";

export default async function Calendar({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const [{ locale, t }, { month }] = await Promise.all([getLanguage(), searchParams]);
  const today = ethiopiaToday();
  const tracker = <CycleTracker locale={locale} today={today}
    initialMonth={typeof month === "string" && validDate(`${month}-01`) ? month : today.slice(0, 7)}
    navigation={{ previous: t.previous, next: t.next, today: t.today, weekdays: t.weekdays }} />;
  return await browserIsLocked() ? <CalendarShield title={t.calendar}>{tracker}</CalendarShield> : tracker;
}

