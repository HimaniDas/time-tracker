import { describe, expect, it } from 'vitest';
import {
  HOUR, bucketSize, buckets, expiredEntries, formatDuration, manualSpan,
  presetRange, toCsv, totalsByProject,
} from './time';
import type { Entry } from './types';

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();
const entry = (start: number, end: number | null, projectId = 'a', note = ''): Entry =>
  ({ id: String(start), projectId, start, end, note });

describe('totalsByProject', () => {
  it('adds up hours per project and clips to the range', () => {
    const range = { from: at(2026, 3, 2), to: at(2026, 3, 3) };
    const totals = totalsByProject(
      [
        entry(at(2026, 3, 1, 23), at(2026, 3, 2, 2)),
        entry(at(2026, 3, 2, 9), at(2026, 3, 2, 10)),
        entry(at(2026, 3, 2, 10), at(2026, 3, 2, 14), 'b'),
      ],
      range,
      at(2026, 3, 5),
    );
    expect(totals.get('a')).toBe(3 * HOUR);
    expect(totals.get('b')).toBe(4 * HOUR);
  });

  it('counts a running timer up to now', () => {
    const range = { from: at(2026, 3, 2), to: at(2026, 3, 3) };
    const totals = totalsByProject([entry(at(2026, 3, 2, 9), null)], range, at(2026, 3, 2, 11));
    expect(totals.get('a')).toBe(2 * HOUR);
  });
});

describe('ranges', () => {
  it('starts the week on Monday', () => {
    // 2026-03-08 is a Sunday.
    expect(presetRange('week', at(2026, 3, 8, 12)).from).toBe(at(2026, 3, 2));
  });

  it('covers six calendar months', () => {
    const r = presetRange('6months', at(2026, 3, 15));
    expect(r.from).toBe(at(2025, 10, 1));
    expect(bucketSize(r)).toBe('month');
    expect(buckets(r, 'month')).toHaveLength(6);
  });
});

describe('retention', () => {
  it('expires only finished entries older than 12 months', () => {
    const old = entry(at(2025, 1, 1, 9), at(2025, 1, 1, 10));
    const recent = entry(at(2025, 6, 1, 9), at(2025, 6, 1, 10));
    const running = entry(at(2024, 1, 1), null);
    expect(expiredEntries([old, recent, running], at(2026, 3, 1))).toEqual([old]);
  });
});

describe('manualSpan', () => {
  it('treats an earlier end time as the next day', () => {
    const span = manualSpan('2026-03-02', '23:00', '01:00')!;
    expect(span.end - span.start).toBe(2 * HOUR);
  });

  it('rejects empty and zero-length input', () => {
    expect(manualSpan('', '09:00', '10:00')).toBeNull();
    expect(manualSpan('2026-03-02', '09:00', '09:00')).toBeNull();
  });
});

describe('export', () => {
  it('formats durations', () => {
    expect(formatDuration(3 * HOUR + 5 * 60_000)).toBe('3h 05m');
  });

  it('escapes quotes and neutralises formulas in CSV', () => {
    const csv = toCsv(
      [entry(at(2026, 3, 2, 9), at(2026, 3, 2, 10), 'a', '=SUM("x")')],
      [{ id: 'a', name: 'Site, v2', color: 0, archived: false }],
      { from: at(2026, 3, 1), to: at(2026, 4, 1) },
    );
    expect(csv.split('\r\n')[1]).toBe('"Site, v2",2026-03-02,09:00,10:00,1.00,"\'=SUM(""x"")"');
  });
});
