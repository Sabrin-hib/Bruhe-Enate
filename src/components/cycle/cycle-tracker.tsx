"use client";

import Link from "next/link";
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Droplet, Heart, LockKeyhole, Siren, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import type { Locale, Messages } from "@/lib/i18n/dictionaries";
import { MAX_DATE, MIN_DATE, daysBetween, monthGrid, shiftMonth } from "@/lib/cycle/dates";
import { cycleSummary, emptyCycle, moods, periodError, readCycle, storageKey, symptoms, validCycleLength, type CycleData, type Period } from "@/lib/cycle/records";

const education = [
  { icon: Droplet, title: "Understand your cycle", body: "Cycle length is counted from the first day of one period to the first day of the next. Your cycle length can vary.", url: "https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/" },
  { icon: Sparkles, title: "What the estimates mean", body: "Ovulation timing varies, even in regular cycles. A calendar estimate alone cannot tell you whether you are fertile on a given day.", url: "https://www.nhs.uk/contraception/methods-of-contraception/natural-family-planning/" },
  { icon: Heart, title: "Know when to ask for advice", body: "If your usual pattern changes or you are worried about your periods, a healthcare professional can help you review what you recorded.", url: "https://www.nhs.uk/symptoms/irregular-periods/" },
];

export function CycleTracker({ locale, today, initialMonth, navigation }: {
  locale: Locale;
  today: string;
  initialMonth: string;
  navigation: Pick<Messages, "previous" | "next" | "today" | "weekdays">;
}) {
  const [month, setMonth] = useState(initialMonth);
  const [selected, setSelected] = useState(initialMonth === today.slice(0, 7) ? today : `${initialMonth}-01`);
  const [data, setData] = useState(emptyCycle);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [periodFeedback, setPeriodFeedback] = useState("");
  const [lengthError, setLengthError] = useState("");
  const [editingPeriod, setEditingPeriod] = useState<Period | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    function load() {
      try {
        setData(readCycle(window.localStorage));
        setStorageError("");
      } catch {
        setStorageError("The tracker could not read your browser storage. Check your storage settings or clear tracker data to start again.");
      } finally {
        setLoaded(true);
      }
    }
    load();
    function sync(event: StorageEvent) {
      if (event.key === null || event.key === storageKey) {
        load();
        setEditingPeriod(null);
        setPeriodFeedback("");
        setConfirmClear(false);
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const { average, prediction } = cycleSummary(data);
  // If fewer than five days precede the estimated ovulation in this cycle,
  // show only dates on or after the most recent logged start.
  const latestStart = data.periods.reduce((latest, period) => period.start > latest ? period.start : latest, "");
  const fertileStart = prediction && (prediction.fertileStart < latestStart ? latestStart : prediction.fertileStart);
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC", calendar: "gregory" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC", calendar: "gregory" });
  const displayDate = (date: string) => dateLabel.format(new Date(date));
  const week = navigation.weekdays.split(",");
  const log = data.logs[selected];
  const history = [...data.periods].sort((a, b) => b.start.localeCompare(a.start));
  const logHistory = Object.keys(data.logs).sort().reverse();

  function save(change: (current: CycleData) => CycleData) {
    try {
      const current = readCycle(window.localStorage);
      const next = change(current);
      if (next !== current) window.localStorage.setItem(storageKey, JSON.stringify(next));
      setData(next);
      setStorageError("");
      return true;
    } catch {
      setStorageError("The tracker could not save changes. Check your browser storage settings.");
      return false;
    }
  }

  function selectDate(date: string) {
    setSelected(date);
    setMonth(date.slice(0, 7));
    setEditingPeriod(null);
    setPeriodFeedback("");
    setFeedback("");
  }

  function savePeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const start = form.elements.namedItem("start") as HTMLInputElement;
    const end = form.elements.namedItem("end") as HTMLInputElement;
    if (start.validity.badInput || end.validity.badInput) {
      setPeriodFeedback("Enter valid period dates.");
      return;
    }
    const fields = new FormData(form);
    const period = {
      id: editingPeriod?.id ?? globalThis.crypto.randomUUID(),
      start: String(fields.get("start") ?? ""),
      end: String(fields.get("end") ?? ""),
    };
    let problem = "";
    const saved = save(current => {
      problem = periodError(period, current.periods, today);
      return problem ? current : { ...current, periods: [...current.periods.filter(item => item.id !== period.id), period] };
    });
    if (problem) {
      setPeriodFeedback(problem);
    } else if (saved) {
      selectDate(period.start);
      setPeriodFeedback("Period saved.");
    }
  }

  function saveLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected > today) return;
    const fields = new FormData(event.currentTarget);
    const chosen = symptoms.filter(symptom => fields.has(symptom));
    const mood = moods.find(option => option === fields.get("mood")) ?? "";
    if (!mood && !chosen.length) {
      setFeedback("Choose a symptom or mood. To remove a saved check-in, use Delete check-in.");
      return;
    }
    if (save(current => ({ ...current, logs: { ...current.logs, [selected]: { symptoms: chosen, mood } } }))) {
      setFeedback("Check-in saved.");
    }
  }

  function deleteLog(date: string) {
    if (!window.confirm(`Delete the check-in for ${displayDate(date)}?`)) return;
    if (save(current => {
      const logs = { ...current.logs };
      delete logs[date];
      return { ...current, logs };
    })) setFeedback("Check-in deleted.");
  }

  function deletePeriod(period: Period) {
    if (!window.confirm(`Delete the period starting ${displayDate(period.start)}?`)) return;
    if (save(current => ({ ...current, periods: current.periods.filter(item => item.id !== period.id) }))) {
      if (editingPeriod?.id === period.id) setEditingPeriod(null);
      setFeedback("Period deleted.");
    }
  }

  function clearAll() {
    try {
      window.localStorage.removeItem(storageKey);
      setData(emptyCycle);
      setEditingPeriod(null);
      setLengthError("");
      setPeriodFeedback("");
      setStorageError("");
      setConfirmClear(false);
      setFeedback("Tracker data deleted from this browser.");
    } catch {
      setStorageError("The tracker could not delete data. Check your browser storage settings.");
    }
  }

  return <section className="shell cycle-page" lang="en">
    <div className="cycle-heading">
      <div><p className="cycle-eyebrow"><CalendarDays size={17} aria-hidden /> Cycle calendar</p>
        <h1>Menstrual cycle tracker</h1><p>Track your periods, symptoms, and mood in one place.</p></div>
      <div className="cycle-heading-actions">
        <Button asChild variant="outline"><Link href="/login">Personal Wellness &amp; Support</Link></Button>
        <Button asChild className="cycle-help"><a href="/help"><Siren size={18} aria-hidden /> Help</a></Button>
      </div>
    </div>

    <section className="cycle-stats" aria-label="Cycle overview">
      <article className="panel"><p>Average cycle</p><strong>{average === null ? "—" : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(average)} days`}</strong>
        <small>{average === null ? "Log two period starts to see an average." : "Days between recorded period starts."}</small></article>
      <article className="panel"><p>Estimated next period</p><strong>{prediction ? displayDate(prediction.next) : "—"}</strong>
        <small>{prediction && prediction.next < today ? "Estimate has passed. Log your next start when it occurs." : `Based on your ${data.cycleLength}-day setting.`}</small></article>
      <article className="panel"><p>Estimated ovulation</p><strong>{prediction ? displayDate(prediction.ovulation) : "—"}</strong>
        <small>{prediction && fertileStart ? `Estimated fertile window: ${displayDate(fertileStart)} – ${displayDate(prediction.ovulation)}` : "Log a period start to see an estimate."}</small></article>
    </section>
    <p className="cycle-notice"><strong>Predictions are estimates.</strong> Do not use them as reliable contraception or for medical diagnosis. Missing period entries can skew the average.</p>
    {storageError && <p className="cycle-notice" role="alert">{storageError}</p>}
    <p role="status" className={feedback ? "cycle-feedback" : "sr-only"}>{feedback}</p>

    <div className="cycle-grid">
        <section className="panel cycle-calendar" aria-label="Monthly cycle calendar">
          <div className="cycle-calendar-header">
            <h2>{monthLabel.format(new Date(`${month}-01`))}</h2>
            <div className="cycle-month-controls" lang={locale}>
              <button type="button" aria-label={navigation.previous} disabled={month === "1900-01"} onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft aria-hidden size={20} /></button>
              <button type="button" onClick={() => selectDate(today)}>{navigation.today}</button>
              <button type="button" aria-label={navigation.next} disabled={month === "2100-12"} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight aria-hidden size={20} /></button>
            </div>
          </div>
          <table className="cycle-table">
            <caption className="sr-only">{monthLabel.format(new Date(`${month}-01`))}</caption>
            <thead lang={locale}><tr>{week.map((day, index) => <th key={index} scope="col">{day}</th>)}</tr></thead>
            <tbody>{monthGrid(month).map((row, index) => <tr key={index}>
              {row.map((date, column) => {
                if (!date) return <td key={column} />;
                const period = data.periods.some(item => date >= item.start && date <= (item.end || item.start));
                const next = prediction?.next === date;
                const ovulation = prediction?.ovulation === date;
                const fertile = Boolean(fertileStart && prediction && date >= fertileStart && date <= prediction.ovulation);
                const logged = Boolean(data.logs[date]);
                const status = [period && "Recorded period", next && "Estimated next period", ovulation && "Estimated ovulation",
                  fertile && "Estimated fertile window", logged && "Check-in saved"].filter(Boolean).join(", ");
                return <td key={date}><button type="button" data-date={date} aria-current={date === today ? "date" : undefined}
                  aria-pressed={date === selected} aria-label={status ? `${displayDate(date)}, ${status}` : displayDate(date)}
                  className={`cycle-day ${period ? "cycle-period" : next ? "cycle-predicted" : fertile ? "cycle-fertile" : ""}`}
                  onClick={() => selectDate(date)}>
                  <span>{Number(date.slice(-2))}</span>
                  <span className="cycle-day-mark" aria-hidden>{ovulation ? "◇" : logged ? "•" : ""}</span>
                </button></td>;
              })}
            </tr>)}</tbody>
          </table>
          <ul className="cycle-legend" aria-label="Calendar key">
            <li><i className="cycle-period" /> Recorded period</li><li><i className="cycle-predicted" /> Estimated period start</li>
            <li><i className="cycle-fertile" /> Estimated fertile window</li><li><b aria-hidden>◇</b> Estimated ovulation</li><li><b aria-hidden>•</b> Check-in</li>
          </ul>
        </section>

      <div className="cycle-editor">
        <section className="panel" id="period-editor">
          <h2>{editingPeriod ? "Edit period" : "Record a period"}</h2>
          <p>You can leave the end date blank and add it later.</p>
          {loaded && <form noValidate onSubmit={savePeriod} key={`${selected}-${editingPeriod?.id ?? ""}`}>
            <label htmlFor="period-start">Start date</label>
            <input id="period-start" name="start" type="date" min={MIN_DATE} max={today} required defaultValue={editingPeriod?.start ?? (selected <= today ? selected : "")} />
            <label htmlFor="period-end">End date <small>(optional)</small></label>
            <input id="period-end" name="end" type="date" min={MIN_DATE} max={today} defaultValue={editingPeriod?.end ?? ""} />
            {periodFeedback && <p role="status">{periodFeedback}</p>}
            <div className="cycle-inline-actions"><Button type="submit">Save period</Button>
              {editingPeriod && <Button type="button" variant="outline" onClick={() => { setEditingPeriod(null); setPeriodFeedback(""); }}>Cancel</Button>}
            </div>
          </form>}
        </section>
        <section className="panel" id="check-in">
          <h2>Daily check-in</h2>
          <p>{displayDate(selected)}</p>
          {selected > today ? <p>Choose today or an earlier date to log symptoms and mood.</p> : loaded && <form onSubmit={saveLog} key={`${selected}-${JSON.stringify(log)}`}>
            <fieldset><legend>Symptoms</legend><div className="cycle-symptoms">
              {symptoms.map(symptom => <label key={symptom}><input type="checkbox" name={symptom} defaultChecked={log?.symptoms.includes(symptom)} />{symptom}</label>)}
            </div></fieldset>
            <label htmlFor="mood">Mood</label>
            <select id="mood" name="mood" defaultValue={log?.mood ?? ""}>
              <option value="">Choose a mood</option>{moods.map(mood => <option key={mood}>{mood}</option>)}
            </select>
            <div className="cycle-inline-actions"><Button type="submit">Save check-in</Button>
              {log && <button type="button" onClick={() => deleteLog(selected)}>Delete check-in</button>}
            </div>
          </form>}
        </section>
        <section className="panel">
          <h2>Cycle settings</h2>
          <p>Set the cycle length used for future estimates.</p>
          {loaded && <form noValidate key={data.cycleLength} onSubmit={event => {
            event.preventDefault();
            const value = Number(new FormData(event.currentTarget).get("length"));
            if (!validCycleLength(value)) { setLengthError("Enter a whole number from 15 to 90."); return; }
            if (save(current => ({ ...current, cycleLength: value }))) { setLengthError(""); setFeedback("Cycle settings saved."); }
          }}>
            <label htmlFor="cycle-length">Cycle length (days)</label>
            <input type="number" name="length" id="cycle-length" min={15} max={90} step={1} required defaultValue={data.cycleLength}
              aria-invalid={lengthError ? true : undefined} aria-describedby={lengthError ? "length-error" : undefined} />
            {lengthError && <p id="length-error" role="alert">{lengthError}</p>}
            <Button type="submit" variant="outline">Save settings</Button>
          </form>}
        </section>
      </div>
      <div className="cycle-history-group">
        <section className="panel cycle-history">
          <h2>Menstrual history</h2>
          {!history.length && <p>No periods recorded yet.</p>}
          {history.length > 0 && <ul>{history.map(period => <li key={period.id}>
            <div><strong>{displayDate(period.start)}{period.end ? ` – ${displayDate(period.end)}` : ""}</strong>
              <p>{period.end ? `${daysBetween(period.start, period.end) + 1} days recorded` : "End date not recorded"}</p></div>
            <div className="cycle-inline-actions">
              <button type="button" onClick={() => {
                selectDate(period.start);
                setEditingPeriod(period);
                document.getElementById("period-editor")?.scrollIntoView({ block: "nearest" });
                requestAnimationFrame(() => document.getElementById("period-start")?.focus({ preventScroll: true }));
              }} aria-label={`Edit period starting ${displayDate(period.start)}`}>Edit</button>
              <button type="button" onClick={() => deletePeriod(period)} aria-label={`Delete period starting ${displayDate(period.start)}`}>Delete</button>
            </div>
          </li>)}</ul>}

        </section>

        {logHistory.length > 0 && <section className="panel cycle-history">
          <h2>Check-in history</h2>
          <ul>{logHistory.map(date => <li key={date}>
            <div><strong>{displayDate(date)}</strong><p>{[data.logs[date].mood, ...data.logs[date].symptoms].filter(Boolean).join(" · ")}</p></div>
            <div className="cycle-inline-actions">
              <button type="button" onClick={() => {
                selectDate(date);
                document.getElementById("check-in")?.scrollIntoView({ block: "nearest" });
                requestAnimationFrame(() => document.getElementById("mood")?.focus({ preventScroll: true }));
              }} aria-label={`Edit check-in for ${displayDate(date)}`}>Edit</button>
              <button type="button" onClick={() => deleteLog(date)} aria-label={`Delete check-in for ${displayDate(date)}`}>Delete</button>
            </div>
          </li>)}</ul>
        </section>}
      </div>

    </div>

    <section className="cycle-education">
      <h2><BookOpen size={23} aria-hidden /> Menstrual health</h2>
      <div>{education.map(({ icon: Icon, title, body, url }) => <article className="panel" key={title}>
        <Icon size={21} aria-hidden /><h3>{title}</h3><p>{body}</p>
        <a href={url} rel="noreferrer" aria-label={`Read more from NHS: ${title}`}>Read more from NHS</a>
      </article>)}</div>
    </section>
    <section className="panel cycle-privacy">
      <div><h2><LockKeyhole size={19} aria-hidden /> Data on this browser</h2>
        <p>Tracker entries stay in this browser. Tilla does not send them to a server or link them to an account. Anyone using this browser profile may be able to see them.</p></div>
      {loaded && (confirmClear ? <div className="cycle-clear">
        <p>Delete all periods, check-ins, and cycle settings from this browser?</p>
        <div className="cycle-inline-actions"><Button type="button" onClick={clearAll}>Delete all data</Button>
          <Button variant="outline" type="button" onClick={() => setConfirmClear(false)}>Cancel</Button></div>
      </div> : <Button variant="outline" type="button" onClick={() => setConfirmClear(true)}>Clear tracker data</Button>)}
    </section>
  </section>;
}



