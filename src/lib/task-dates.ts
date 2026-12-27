export type TaskRange = { startDate: Date | null; endDate: Date | null };

export function parseDate(value: string): Date | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1000-01-01" || value > "9999-12-31") throw new Error("Geçerli bir tarih seçiniz.");
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error("Geçerli bir tarih seçiniz.");
  return date;
}
export function parseTaskRange(start: string, end: string): TaskRange {
  const s = parseDate(start);
  const e = parseDate(end);
  if (s && e && s > e) throw new Error("Bitiş tarihi başlangıç tarihinden önce olamaz.");
  return { startDate: s, endDate: e };
}
export const dateKey = (value: Date | null | undefined): string => value ? value.toISOString().slice(0, 10) : "";
export const todayKey = (date = new Date()): string => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
export function dateLabel(value: Date | null): string {
  return value ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" }).format(value) : "";
}
export function rangeLabel(start: Date | null, end: Date | null) {
  if (start && end && dateKey(start) !== dateKey(end)) return dateLabel(start) + " – " + dateLabel(end);
  if (start || end) return dateLabel(start ?? end);
  return "Tarih belirlenmedi";
}
export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
export type CalendarTask = { id: string; title: string; start: string; end: string; status: "TODO" | "DONE"; assignee: string | null };
export type CalendarSpan = { task: CalendarTask; first: number; last: number; lane: number; continuesBefore: boolean; continuesAfter: boolean };
export function weekSpans(week: string[], tasks: CalendarTask[]): CalendarSpan[] {
  const spans: CalendarSpan[] = [];
  const lanes: number[] = [];
  const normalized = tasks.flatMap(task => {
    const start = task.start || task.end;
    const end = task.end || task.start;
    if (!start || !end || start > week[6] || end < week[0]) return [];
    const first = start < week[0] ? 0 : week.indexOf(start);
    const last = end > week[6] ? 6 : week.indexOf(end);
    return first < 0 || last < first ? [] : [{ task, first, last, continuesBefore: start < week[0], continuesAfter: end > week[6] }];
  }).sort((a, b) => a.first - b.first || b.last - a.last || a.task.title.localeCompare(b.task.title, "tr"));
  for (const span of normalized) {
    let lane = lanes.findIndex(last => last < span.first);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = span.last;
    spans.push({ ...span, lane });
  }
  return spans;
}
