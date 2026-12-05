import assert from "node:assert/strict";
import test from "node:test";
import { daysBetween, ethiopiaToday, monthGrid, shiftDate, shiftMonth, validDate } from "../src/lib/cycle/dates.ts";
import { cycleSummary, emptyCycle, periodError, readCycle, storageKey, validCycleLength } from "../src/lib/cycle/records.ts";

test("Gregorian arithmetic handles leap years, month boundaries and Addis Ababa midnight", () => {
  assert.equal(shiftDate("2024-02-28", 1), "2024-02-29");
  assert.equal(shiftDate("2023-02-28", 1), "2023-03-01");
  assert.equal(shiftMonth("2024-12", 1), "2025-01");
  assert.equal(shiftMonth("2025-01", -1), "2024-12");
  assert.equal(monthGrid("2024-02").flat().filter(Boolean).length, 29);
  assert.equal(monthGrid("2024-02")[0][4], "2024-02-01");
  assert.equal(daysBetween("2024-03-09", "2024-03-11"), 2);
  assert.equal(ethiopiaToday(new Date("2024-02-28T22:00:00Z")), "2024-02-29");
});

test("invalid dates, future records, reversed dates and overlaps are rejected", () => {
  for (const date of ["2023-02-29", "2024-02-30", "2024-04-31", "2024-2-09", "2024-00-12", "1899-12-31", "2101-01-01", ""]) {
    assert.equal(validDate(date), false, date);
  }
  const existing = { id: "a", start: "2024-02-27", end: "2024-03-02" };
  const today = "2024-08-01";
  assert.match(periodError({ id: "b", start: "2024-03-01", end: "" }, [existing], today), /overlap/);
  assert.match(periodError({ id: "b", start: "2024-08-02", end: "" }, [], today), /future/);
  assert.match(periodError({ id: "b", start: "2024-03-01", end: "2024-02-29" }, [], today), /on or after/);
  assert.equal(periodError({ ...existing, end: "2024-03-03" }, [existing], today), "");
  assert.equal(periodError({ id: "b", start: "2024-03-03", end: "" }, [existing], today), "");
});

test("cycle average and estimates respond to history, configured length and deletion", () => {
  const first = { id: "a", start: "2024-01-30", end: "2024-02-02" };
  const second = { id: "b", start: "2024-02-29", end: "2024-03-04" };
  const third = { id: "c", start: "2024-03-28", end: "" };
  const data = { ...emptyCycle, cycleLength: 31, periods: [third, first, second] };
  assert.equal(cycleSummary(data).average, 29);
  assert.deepEqual(cycleSummary(data).prediction, { next: "2024-04-28", ovulation: "2024-04-14", fertileStart: "2024-04-09" });
  assert.deepEqual(cycleSummary({ ...data, periods: [first] }), {
    average: null, prediction: { next: "2024-03-01", ovulation: "2024-02-16", fertileStart: "2024-02-11" },
  });
  assert.deepEqual(cycleSummary(emptyCycle), { average: null, prediction: null });
  for (const length of [14, 91, 28.5, NaN]) assert.equal(validCycleLength(length), false);
});

test("storage distinguishes cleared data from corrupt data", () => {
  const data = { ...emptyCycle, logs: { "2024-02-29": { mood: "Calm", symptoms: ["Cramps"] } } };
  const items = new Map([[storageKey, JSON.stringify(data)]]);
  const storage = { getItem: key => items.get(key) ?? null };
  assert.deepEqual(readCycle(storage), data);
  items.set(storageKey, JSON.stringify({ ...data, logs: { "2024-02-30": data.logs["2024-02-29"] } }));
  assert.throws(() => readCycle(storage));
  items.delete(storageKey);
  assert.deepEqual(readCycle(storage), emptyCycle);
});

