const DAY = 86_400_000;
export const MIN_DATE = "1900-01-01";
export const MAX_DATE = "2100-12-31";

export function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function validDate(date: unknown): date is string {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    date >= MIN_DATE && date <= MAX_DATE && Number.isFinite(Date.parse(date)) &&
    shiftDate(date, 0) === date;
}

export function daysBetween(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / DAY;
}

export function monthGrid(month: string) {
  const first = `${month}-01`;
  const offset = new Date(first).getUTCDay();
  const next = `${shiftMonth(month, 1)}-01`;
  const count = daysBetween(first, next);
  return Array.from({ length: Math.ceil((offset + count) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = week * 7 + column - offset;
      return day >= 0 && day < count ? shiftDate(first, day) : null;
    }),
  );
}

export function shiftMonth(month: string, amount: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + amount)).toISOString().slice(0, 7);
}

export function ethiopiaToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Addis_Ababa", calendar: "gregory", numberingSystem: "latn",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}

