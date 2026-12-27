"use client";
import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, dateKey, todayKey, weekSpans, type CalendarTask } from "@/lib/task-dates";

const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const heading = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });

export function TaskCalendar({ tasks, initialToday }: { tasks: CalendarTask[]; initialToday: string }) {
  const [month, setMonth] = useState(initialToday.slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const from = addDays(first, -((first.getUTCDay() + 6) % 7));
  const through = addDays(last, (7 - last.getUTCDay()) % 7);
  const weeks: string[][] = [];
  for (let d = from; d <= through; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => dateKey(addDays(d, i))));
  const undated = tasks.filter(t => !t.start && !t.end).length;
  function move(delta: number) {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + delta);
    if (next.getUTCFullYear() >= 1000 && next.getUTCFullYear() <= 9999) setMonth(dateKey(next).slice(0, 7));
  }
  return <section className="card task-calendar" aria-label="Görev takvimi">
    <div className="calendar-toolbar"><div className="calendar-heading"><CalendarDays size={22}/><h2>{heading.format(first)}</h2></div><div className="calendar-controls">
      <button type="button" className="button secondary" aria-label="Önceki ay" onClick={() => move(-1)}><ChevronLeft size={19}/></button>
      <button type="button" className="button secondary" onClick={() => setMonth(todayKey().slice(0, 7))}>Bugün</button>
      <button type="button" className="button secondary" aria-label="Sonraki ay" onClick={() => move(1)}><ChevronRight size={19}/></button>
    </div></div>
    <div className="calendar-scroll">
      <div className="calendar-grid">
        <div className="calendar-weekdays">{WEEKDAYS.map(w => <div key={w}>{w}</div>)}</div>
        {weeks.map(week => {
          const spans = weekSpans(week, tasks);
          const rowCount = Math.max(1, ...spans.map(s => s.lane + 1));
          return <div key={week[0]} className="calendar-week" style={{ gridTemplateRows: `32px repeat(${rowCount}, 29px) minmax(14px, 1fr)` }}>
            {week.map((day, i) => <div key={day} className={`calendar-background ${day.slice(0, 7) !== month ? "outside" : ""} ${day === initialToday ? "current" : ""}`} style={{ gridColumn: i + 1, gridRow: "1 / -1" }}/>)}
            {week.map((day, i) => <div key={day} className={`calendar-day ${day.slice(0, 7) !== month ? "outside" : ""} ${day === initialToday ? "current" : ""}`} style={{ gridColumn: i + 1, gridRow: 1 }}><time dateTime={day}>{Number(day.slice(8))}</time></div>)}
            {spans.map(({ task, first: start, last: end, lane, continuesBefore, continuesAfter }) => <a
              key={task.id} href={`#task-${task.id}`} className={`calendar-event ${task.status === "DONE" ? "done" : "todo"} ${continuesBefore ? "from-before" : ""} ${continuesAfter ? "to-after" : ""}`}
              style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 2 }}
              title={`${task.title} · ${task.assignee || "Atamasız"}`} aria-label={`${task.title}, ${task.assignee || "Atamasız"}, ${task.status === "DONE" ? "Yapıldı" : "Yapılmadı"}`}>
              <span>{task.title}</span>{end - start >= 1 && task.assignee && <small>· {task.assignee}</small>}
            </a>)}
          </div>;
        })}
      </div>
    </div>
    <div className="calendar-legend"><span><i className="calendar-dot todo"/> Yapılmadı</span><span><i className="calendar-dot done"/> Yapıldı</span>{undated > 0 && <span className="muted">{undated} tarihsiz görev takvimde gösterilmiyor.</span>}</div>
  </section>;
}
