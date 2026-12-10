import { useState } from 'react';
import { colorVar } from './colors';
import { Delta } from './Delta';
import {
  HOUR, addDays, bucketSize, buckets, formatDuration, fromInputs, presetRange,
  previousRange, toCsv, toDateInput, totalsByProject, type BucketSize, type Range, type RangeKey,
} from './time';
import type { Data, Project } from './types';

const RANGES: [RangeKey, string][] = [
  ['week', 'This week'], ['month', 'This month'], ['6months', '6 months'],
  ['12months', '12 months'], ['custom', 'Custom'],
];

export function Reports({ data, now }: { data: Data; now: number }) {
  const [key, setKey] = useState<RangeKey>('week');
  const [from, setFrom] = useState(toDateInput(presetRange('month', now).from));
  const [to, setTo] = useState(toDateInput(now));

  const custom = {
    from: fromInputs(from, '00:00'),
    to: addDays(fromInputs(to, '00:00'), 1),
  };
  const valid = key !== 'custom' || custom.from < custom.to;
  const range: Range = key !== 'custom' ? presetRange(key, now) : valid ? custom : { from: 0, to: 0 };

  const totals = totalsByProject(data.entries, range, now);
  const total = [...totals.values()].reduce((a, b) => a + b, 0);
  const rows = data.projects
    .filter((p) => totals.has(p.id))
    .sort((a, b) => totals.get(b.id)! - totals.get(a.id)!);
  const max = Math.max(1, ...totals.values());
  const before = totalsByProject(data.entries, valid ? previousRange(key, range, now) : range, now);
  const beforeTotal = [...before.values()].reduce((a, b) => a + b, 0);
  const days = Math.round((range.to - range.from) / (24 * HOUR));
  const compareLabel = {
    week: 'last week', month: 'the same days last month', '6months': 'the 6 months before',
    '12months': 'the 12 months before', custom: `the ${days} days before`,
  }[key];

  const download = () => {
    // The byte order mark makes Excel read the file as UTF-8.
    const blob = new Blob(['﻿' + toCsv(data.entries, data.projects, range)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `time-${toDateInput(range.from)}-to-${toDateInput(range.to - 1)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="row filters" role="group" aria-label="Report period">
        {RANGES.map(([k, label]) => (
          <button key={k} aria-pressed={key === k} onClick={() => setKey(k)}>{label}</button>
        ))}
        {key === 'custom' && (
          <>
            <input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        )}
        <button className="push" onClick={download} disabled={total === 0}>Export CSV</button>
      </div>
      {!valid && <p className="error" role="alert">Choose a start date on or before the end date.</p>}

      <div className="report-top">
      <section className="card total">
        <div className="muted small">Total time</div>
        <div className="hero">{formatDuration(total)}</div>
        {valid && (total > 0 || beforeTotal > 0) && (
          <div className="small">
            <Delta current={total} previous={beforeTotal} label={compareLabel} /> <span className="muted">({formatDuration(beforeTotal)})</span>
          </div>
        )}
      </section>

      {total > 0 && (
          <section className="card">
            <h2>Hours per project</h2>
            <table className="bars">
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td className="track">
                      <div className="bar" style={{ width: `${(totals.get(p.id)! / max) * 100}%`, background: colorVar(p.color) }} />
                    </td>
                    <td className="num">{formatDuration(totals.get(p.id)!)}</td>
                    <td className="num muted">{Math.round((totals.get(p.id)! / total) * 100)}%</td>
                    <td className="num small" title={`Compared with ${compareLabel}`}>
                      <Delta current={totals.get(p.id)!} previous={before.get(p.id) ?? 0} label="before" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
      )}
      </div>
      {total === 0
        ? <p className="muted">No time recorded in this period.</p>
        : <TimeChart data={data} projects={rows} range={range} now={now} />}
    </>
  );
}

function label(t: number, size: BucketSize): string {
  return new Date(t).toLocaleDateString(undefined, size === 'month'
    ? { month: 'short', year: '2-digit' }
    : { day: 'numeric', month: 'short' });
}

function TimeChart({ data, projects, range, now }: { data: Data; projects: Project[]; range: Range; now: number }) {
  const [active, setActive] = useState<number | null>(null);
  const size = bucketSize(range);
  // Stack in colour order so neighbouring colours stay distinguishable.
  const stack = [...projects].sort((a, b) => a.color - b.color);
  const columns = buckets(range, size).map((b) => {
    const totals = totalsByProject(data.entries, b, now);
    const sum = stack.reduce((s, p) => s + (totals.get(p.id) ?? 0), 0);
    return { ...b, totals, sum };
  });
  const peak = Math.max(...columns.map((c) => c.sum)) / HOUR;
  const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((s) => s * 4 >= peak) ?? 500;
  const top = step * 4;
  const every = Math.ceil(columns.length / 6);
  const picked = active === null ? null : columns[active];
  const title = { day: 'Hours per day', week: 'Hours per week', month: 'Hours per month' }[size];

  return (
    <section className="card">
      <h2>{title}</h2>
      <div className="legend">
        {stack.map((p) => (
          <span key={p.id}><span className="dot" style={{ background: colorVar(p.color) }} />{p.name}</span>
        ))}
      </div>
      <div className="readout" aria-live="polite">
        {picked ? (
          <>
            <strong>{label(picked.from, size)}: {formatDuration(picked.sum)}</strong>
            {stack.filter((p) => picked.totals.has(p.id)).map((p) => (
              <span key={p.id}>{p.name} {formatDuration(picked.totals.get(p.id)!)}</span>
            ))}
          </>
        ) : <span className="muted">Point at or tap a bar for details.</span>}
      </div>
      <div className="chart">
        <div className="axis">
          {[4, 3, 2, 1, 0].map((i) => <span key={i}>{i * step}h</span>)}
        </div>
        <div className="plot" onMouseLeave={() => setActive(null)}>
          {columns.map((c, i) => (
            <button
              key={c.from}
              className="column"
              aria-label={`${label(c.from, size)}: ${formatDuration(c.sum)}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <span className="stack">
                {stack.filter((p) => c.totals.has(p.id)).map((p) => (
                  <span key={p.id} style={{ height: `${(c.totals.get(p.id)! / HOUR / top) * 100}%`, background: colorVar(p.color) }} />
                ))}
              </span>
              {i % every === 0 && <span className="tick">{label(c.from, size)}</span>}
            </button>
          ))}
        </div>
      </div>
      <details>
        <summary>Show as table</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>From</th>{stack.map((p) => <th key={p.id}>{p.name}</th>)}<th>Total</th></tr>
            </thead>
            <tbody>
              {columns.filter((c) => c.sum > 0).map((c) => (
                <tr key={c.from}>
                  <th scope="row">{label(c.from, size)}</th>
                  {stack.map((p) => <td key={p.id} className="num">{formatDuration(c.totals.get(p.id) ?? 0)}</td>)}
                  <td className="num">{formatDuration(c.sum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
