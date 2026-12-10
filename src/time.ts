import type { Entry, Project } from './types';

export const HOUR = 3_600_000;

export type RangeKey = 'week' | 'month' | '6months' | '12months' | 'custom';
export interface Range { from: number; to: number }
export type BucketSize = 'day' | 'week' | 'month';

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Calendar arithmetic, so daylight saving changes do not shift the boundary. */
export function addDays(t: number, days: number): number {
  const d = new Date(t);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Weeks start on Monday. */
export function startOfWeek(t: number): number {
  const day = startOfDay(t);
  return addDays(day, -((new Date(day).getDay() + 6) % 7));
}

export function startOfMonth(t: number, offset = 0): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime();
}

/** Same day of the month, months later or earlier; clamped to the month's last day. */
export function addMonths(t: number, months: number): number {
  const d = new Date(t);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d.getTime();
}

export function presetRange(key: Exclude<RangeKey, 'custom'>, now: number): Range {
  const to = addDays(startOfDay(now), 1);
  if (key === 'week') return { from: startOfWeek(now), to };
  if (key === 'month') return { from: startOfMonth(now), to };
  return { from: startOfMonth(now, key === '6months' ? -5 : -11), to };
}

/**
 * The period just before a range, for comparisons. A period still in progress is
 * compared with the same stretch of the previous one: this week so far against
 * last week up to the same moment.
 */
export function previousRange(key: RangeKey, r: Range, now: number): Range {
  const end = Math.min(r.to, now);
  if (key === 'week') return { from: addDays(r.from, -7), to: addDays(end, -7) };
  const months = { month: 1, '6months': 6, '12months': 12, custom: 0 }[key];
  if (months) return { from: addMonths(r.from, -months), to: Math.min(addMonths(end, -months), r.from) };
  const days = Math.round((r.to - r.from) / (24 * HOUR));
  return { from: addDays(r.from, -days), to: r.from };
}

/** Milliseconds of an entry that fall inside the range. */
export function overlap(e: Entry, r: Range, now: number): number {
  return Math.max(0, Math.min(e.end ?? now, r.to) - Math.max(e.start, r.from));
}

export function totalsByProject(entries: Entry[], r: Range, now: number): Map<string, number> {
  const totals = new Map<string, number>();
  for (const e of entries) {
    const ms = overlap(e, r, now);
    if (ms > 0) totals.set(e.projectId, (totals.get(e.projectId) ?? 0) + ms);
  }
  return totals;
}

export function bucketSize(r: Range): BucketSize {
  const days = (r.to - r.from) / (24 * HOUR);
  if (days <= 32) return 'day';
  return days <= 100 ? 'week' : 'month';
}

/** Splits a range into consecutive day, week or month slices. */
export function buckets(r: Range, size: BucketSize): Range[] {
  const out: Range[] = [];
  let from = r.from;
  while (from < r.to) {
    const next =
      size === 'day' ? addDays(startOfDay(from), 1)
      : size === 'week' ? addDays(startOfWeek(from), 7)
      : startOfMonth(from, 1);
    out.push({ from, to: Math.min(next, r.to) });
    from = next;
  }
  return out;
}

/** "3h 05m" */
export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/** "01:02:03" for the running timer. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateInput(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toTimeInput(t: number): string {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value for an <input type="datetime-local">. */
export function toDatetimeInput(t: number): string {
  return `${toDateInput(t)}T${toTimeInput(t)}`;
}

export function fromInputs(date: string, time: string): number {
  return new Date(`${date}T${time}`).getTime();
}

/** An end time at or before the start time means the session ran past midnight. */
export function manualSpan(date: string, startTime: string, endTime: string): { start: number; end: number } | null {
  const start = fromInputs(date, startTime);
  let end = fromInputs(date, endTime);
  if (Number.isNaN(start) || Number.isNaN(end) || start === end) return null;
  if (end < start) end = addDays(end, 1);
  return { start, end };
}

function csvCell(value: string): string {
  // Stop spreadsheet apps from treating text as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(entries: Entry[], projects: Project[], r: Range): string {
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const rows = entries
    .filter((e) => e.end !== null && overlap(e, r, e.end) > 0)
    .sort((a, b) => a.start - b.start)
    .map((e) => {
      // Entries that cross the range edge are trimmed so the CSV matches the report.
      const start = Math.max(e.start, r.from);
      const end = Math.min(e.end!, r.to);
      return [
        csvCell(names.get(e.projectId) ?? 'Deleted project'),
        toDateInput(start),
        toTimeInput(start),
        toTimeInput(end),
        ((end - start) / HOUR).toFixed(2),
        csvCell(e.note),
      ].join(',');
    });
  return ['Project,Date,Start,End,Hours,Note', ...rows].join('\r\n');
}
