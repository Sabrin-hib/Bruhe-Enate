import { daysBetween, shiftDate, validDate } from "./dates.ts";

export const symptoms = ["Cramps", "Headache", "Bloating", "Fatigue", "Breast tenderness", "Acne"] as const;
export const moods = ["Calm", "Happy", "Low", "Anxious", "Irritable"] as const;
export type Period = { id: string; start: string; end: string };
export type DailyLog = { symptoms: (typeof symptoms)[number][]; mood: (typeof moods)[number] | "" };
export type CycleData = { cycleLength: number; periods: Period[]; logs: Record<string, DailyLog> };

export const emptyCycle: CycleData = { cycleLength: 28, periods: [], logs: {} };
export const storageKey = "tilla.cycle.v1";

export function validCycleLength(length: number) {
  return Number.isInteger(length) && length >= 15 && length <= 90;
}

export function periodError(period: Period, periods: Period[], today: string) {
  if (!validDate(period.start) || (period.end !== "" && !validDate(period.end))) return "Enter valid period dates.";
  if (period.start > today || period.end > today) return "Period dates cannot be in the future.";
  if (period.end && period.end < period.start) return "End date must be on or after the start date.";
  if (periods.some(other => other.id !== period.id &&
      (!other.end || period.start <= other.end) && (!period.end || other.start <= period.end))) {
    return "These dates overlap another period. Edit that period or record its end date first.";
  }
  return "";
}

export function cycleSummary(data: CycleData) {
  const sorted = [...data.periods].sort((a, b) => a.start.localeCompare(b.start));
  const intervals = sorted.slice(1).map((period, index) => daysBetween(sorted[index].start, period.start));
  const average = intervals.length ? intervals.reduce((sum, days) => sum + days, 0) / intervals.length : null;
  const latest = sorted.at(-1);
  if (!latest) return { average, prediction: null };
  // The configured length is the user's estimate. Report the observed average separately.
  const next = shiftDate(latest.start, data.cycleLength);
  const ovulation = shiftDate(next, -14);
  const fertileStart = shiftDate(ovulation, -5);
  return { average, prediction: { next, ovulation, fertileStart } };
}

export function readCycle(storage: Pick<Storage, "getItem">): CycleData {
  const raw = storage.getItem(storageKey);
  if (!raw) return emptyCycle;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== "object" || !("cycleLength" in value) || typeof value.cycleLength !== "number" ||
    !validCycleLength(value.cycleLength) || !("periods" in value) || !Array.isArray(value.periods) ||
    !("logs" in value) || !value.logs || typeof value.logs !== "object" || Array.isArray(value.logs)) {
    throw new Error("Invalid tracker data");
  }
  const periods: Period[] = [];
  for (const period of value.periods) {
    if (!period || typeof period.id !== "string" || !period.id || !validDate(period.start) ||
      (period.end !== "" && (!validDate(period.end) || period.end < period.start)) ||
      periods.some(other => other.id === period.id)) throw new Error("Invalid saved period");
    periods.push({ id: period.id, start: period.start, end: period.end });
  }
  const logs: CycleData["logs"] = {};
  for (const [date, log] of Object.entries(value.logs)) {
    if (!validDate(date) || !log || !Array.isArray(log.symptoms) ||
      !log.symptoms.every((symptom: never) => symptoms.includes(symptom)) ||
      (log.mood !== "" && !moods.includes(log.mood))) throw new Error("Invalid saved check-in");
    logs[date] = { symptoms: log.symptoms, mood: log.mood };
  }
  return { cycleLength: value.cycleLength, periods, logs };
}

